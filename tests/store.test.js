import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { store, seedState, ValidationError } from "../src/store.js";
import { canAccessCase } from "../src/domain.js";

const key = "cctns-case-operations:v1";
let data, failWrites, failReads;
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
  getItem(k) { if (failReads) throw new Error("Storage blocked"); return data.get(k) ?? null; },
  setItem(k, v) { if (failWrites) throw new Error("Quota exceeded"); data.set(k, String(v)); },
} });
const seed = seedState();
const [admin, inspector, officer] = seed.users;
const complaint = { complainantName: "Test Citizen", phone: "+92 300 1234567", category: "Fraud", incidentAt: "2026-09-01T10:00", station: "Central Police Station", description: "A detailed fictional complaint for repository testing." };
const section = { actName: "Test Act", sectionCode: "T-1", description: "Fictional test reference." };
const update = { status: "Evidence review", note: "A valid investigation update.", dueDate: "" };
const court = { court: "Test Court", hearingDate: "2026-09-05", outcome: "A valid court outcome." };
beforeEach(() => { data = new Map([[key, JSON.stringify(seedState())]]); failWrites = false; failReads = false; store.reload(); });

test("1. complaint creation validates, persists, generates unique IDs and audits", () => {
  const a = store.createComplaint(complaint, officer);
  const b = store.createComplaint(complaint, officer);
  assert.notEqual(a.id, b.id);
  assert.notEqual(a.acknowledgementId, b.acknowledgementId);
  assert.equal(a.phone, "923001234567");
  assert.equal(JSON.parse(data.get(key)).cases.at(-1).id, b.id);
  assert.equal(store.getState().auditEvents.at(-1).entityId, b.id);
});

test("2. invalid direct complaint writes do not modify data", () => {
  const before = data.get(key);
  assert.throws(() => store.createComplaint({ ...complaint, phone: "123" }, officer), ValidationError);
  assert.equal(data.get(key), before);
});

test("3. successful intake remains accessible to its creator at another station", () => {
  const record = store.createComplaint({ ...complaint, station: "South Police Station" }, officer);
  assert.ok(canAccessCase(officer, record));
  assert.equal(record.assigneeId, null);
});

test("4. permission checks reject court and investigation writes to restricted cases", () => {
  const before = data.get(key);
  assert.throws(() => store.updateInvestigation("CCTNS-2026-1045", update, officer), /do not have access/);
  assert.throws(() => store.createCourtInteraction("CCTNS-2026-1045", court, officer), /do not have access/);
  assert.equal(data.get(key), before);
});

test("5. caller-supplied role cannot grant administrator privileges", () => {
  const forged = { ...officer, role: "Administrator" };
  assert.throws(() => store.saveActSection(section, forged), /Administrator access/);
  assert.throws(() => store.softDeleteActSection("act-1", forged), /Administrator access/);
  assert.throws(() => store.reset(forged), /Administrator access/);
  assert.throws(() => store.createComplaint(complaint, { id: "unknown" }), /staff profile/);
});

test("6. invalid workflow stages and court dates fail at repository boundary", () => {
  assert.throws(() => store.updateInvestigation("CCTNS-2026-1042", { ...update, status: "Closed" }, officer), ValidationError);
  assert.throws(() => store.createCourtInteraction("CCTNS-2026-1042", { ...court, nextHearingDate: court.hearingDate }, officer), ValidationError);
});

test("7. workflow persists note, clears follow-up and publishes only public response", () => {
  const record = store.updateInvestigation("CCTNS-2026-1042", { ...update, policeResponse: "We are reviewing your report." }, officer);
  assert.equal(record.status, "Evidence review");
  assert.equal(record.dueDate, "");
  assert.equal(record.notes.at(-1).authorId, officer.id);
  const lookup = store.lookupAcknowledgement(record.acknowledgementId, "1042");
  assert.equal(lookup.policeResponse, "We are reviewing your report.");
  assert.deepEqual(Object.keys(lookup).sort(), ["id", "acknowledgementId", "status", "policeResponse", "station", "createdAt"].sort());
});

test("8. case and court reads are audited once per distinct record in a request", () => {
  const count = store.getState().auditEvents.length;
  store.logReads(["CCTNS-2026-1044", "CCTNS-2026-1044"], inspector, "Court interactions", true);
  const events = store.getState().auditEvents.slice(count);
  assert.deepEqual(events.map(e => e.entityType), ["Case", "CourtInteraction"]);
  assert.ok(events.every(e => e.action === "READ" && e.actorId === inspector.id && e.timestamp));
});

test("9. configuration read auditing is administrator-only", () => {
  assert.throws(() => store.logConfigurationReads(officer), /Administrator access/);
  store.logConfigurationReads(admin);
  assert.equal(store.getState().auditEvents.at(-1).action, "READ");
});

test("10. configuration create/edit/delete is durable and preserves inactive records", () => {
  const record = store.saveActSection(section, admin);
  store.saveActSection({ ...section, description: "Updated description" }, admin, record.id);
  assert.throws(() => store.saveActSection({ ...section, actName: " test act " }, admin), ValidationError);
  store.softDeleteActSection(record.id, admin);
  const saved = store.getState().actSections.find(a => a.id === record.id);
  assert.equal(saved.active, false);
  assert.equal(saved.description, "Updated description");
  assert.throws(() => store.softDeleteActSection(record.id, admin), /already inactive/);
  assert.throws(() => store.saveActSection(section, admin, record.id), /no longer active/);
  assert.deepEqual(store.getState().auditEvents.slice(-3).map(e => e.action), ["CREATE", "UPDATE", "DELETE"]);
});

test("11. quota failure rolls back both business data and audit in memory and storage", () => {
  const before = store.getState();
  failWrites = true;
  assert.throws(() => store.createComplaint(complaint, officer), /save|storage/i);
  assert.deepEqual(store.getState(), before);
  assert.deepEqual(JSON.parse(data.get(key)), before);
  failWrites = false;
  assert.equal(store.createComplaint(complaint, officer).id, "CCTNS-2026-1046");
});

test("12. unreadable saved JSON and unsupported schema are preserved", () => {
  for (const raw of ["{bad json", JSON.stringify({ ...seed, schemaVersion: 99 }), JSON.stringify({ ...seed, sequences: {} })]) {
    data.set(key, raw);
    assert.throws(() => store.reload(), /left unchanged/);
    assert.equal(data.get(key), raw);
  }
});

test("13. blocked storage produces a recovery message without mutation", () => {
  const before = data.get(key);
  failReads = true;
  assert.throws(() => store.reload(), /Allow site storage/);
  assert.equal(data.get(key), before);
});

test("14. newer tab data is not overwritten; explicit reload enables the next save", () => {
  const newer = seedState(); newer.updatedAt = "2026-09-09T10:00:00Z";
  data.set(key, JSON.stringify(newer));
  assert.throws(() => store.createComplaint(complaint, officer), /another tab/);
  assert.equal(JSON.parse(data.get(key)).updatedAt, newer.updatedAt);
  store.reload();
  assert.ok(store.createComplaint(complaint, officer));
});

test("15. demo reset retains audit history and never reuses generated identifiers", () => {
  const first = store.createComplaint(complaint, admin);
  const before = store.getState().auditEvents;
  store.reset(admin);
  assert.deepEqual(store.getState().auditEvents.slice(0, before.length), before);
  assert.equal(store.getState().auditEvents.at(-1).action, "RESET");
  assert.equal(store.getState().cases.length, seed.cases.length);
  assert.notEqual(store.createComplaint(complaint, admin).id, first.id);
});

test("16. citizen mismatch returns no record and successful verification audits a citizen read", () => {
  assert.equal(store.lookupAcknowledgement("ACK-260901-1042", "1042evil"), null);
  assert.ok(store.lookupAcknowledgement("ACK-260901-1042", "1042"));
  assert.equal(store.getState().auditEvents.at(-1).actorId, "citizen");
});

test("17. callers cannot mutate repository state through a returned snapshot", () => {
  const snapshot = store.getState(); snapshot.users[0].name = "Changed";
  assert.equal(store.getState().users[0].name, "Mira Shah");
});

test("18. denied-access events are appended without changing the target case", () => {
  const before = store.getState().cases;
  store.logDeniedAccess("CCTNS-2026-1045", officer);
  assert.equal(store.getState().auditEvents.at(-1).action, "DENIED");
  assert.deepEqual(store.getState().cases, before);
});
