import test from "node:test";
import assert from "node:assert/strict";
import {
  allowedNextStages,
  canAccessCase,
  citizenLookup,
  searchCases,
  validateActSection,
  validateComplaint,
  validateCourtInteraction,
  validateInvestigationUpdate,
  visibleCasesForUser,
  localDate,
  dashboardMetrics,
} from "../src/domain.js";

const admin = { id: "admin", role: "Administrator", group: "admin", permittedCaseIds: [] };
const officer = { id: "officer", role: "Officer", group: "central", permittedCaseIds: ["CASE-2"] };
const outsider = { id: "outsider", role: "Officer", group: "south", permittedCaseIds: [] };

const cases = [
  {
    id: "CASE-1",
    acknowledgementId: "ACK-1",
    complainantName: "Neha Verma",
    phone: "9810001042",
    category: "Cybercrime",
    incidentAt: "2026-09-01T10:00:00.000Z",
    station: "Central Police Station",
    description: "False payment page captured account credentials.",
    status: "Registered",
    assigneeId: "officer",
    accessGroups: ["central"],
    accused: ["Unknown holder"],
    property: "Mobile phone",
    createdAt: "2026-09-01T11:00:00.000Z",
    deleted: false,
  },
  {
    id: "CASE-2",
    acknowledgementId: "ACK-2",
    complainantName: "Kabir Khan",
    phone: "9822002043",
    category: "Property offence",
    incidentAt: "2026-09-02T10:00:00.000Z",
    station: "North Police Station",
    description: "Warehouse shutter damage and missing crates.",
    status: "Evidence review",
    assigneeId: "someone-else",
    accessGroups: ["north"],
    accused: ["Rohan S."],
    property: "Warehouse shutter",
    createdAt: "2026-09-02T11:00:00.000Z",
    deleted: false,
  },
  {
    id: "CASE-3",
    acknowledgementId: "ACK-3",
    complainantName: "Farah Ali",
    phone: "9840041045",
    category: "Theft",
    incidentAt: "2026-09-03T10:00:00.000Z",
    station: "South Police Station",
    description: "A bicycle was reported missing near a community centre.",
    status: "Under investigation",
    assigneeId: "outsider",
    accessGroups: ["south"],
    accused: [],
    property: "Blue bicycle",
    createdAt: "2026-09-03T11:00:00.000Z",
    deleted: false,
  },
];

const validComplaint = {
  complainantName: "Test Citizen",
  phone: "03001234567",
  category: "Fraud",
  incidentAt: "2026-09-01T10:00",
  station: "Central Police Station",
  description: "A sufficiently detailed fictional incident description.",
};

test("1. valid complaint passes validation", () => {
  assert.deepEqual(validateComplaint(validComplaint, new Date("2026-09-08T10:00:00Z")), {});
});

test("2. phone-number boundaries of 10 and 15 digits are accepted", () => {
  const now = new Date("2026-09-08T10:00:00Z");
  assert.equal(validateComplaint({ ...validComplaint, phone: "1234567890" }, now).phone, undefined);
  assert.equal(validateComplaint({ ...validComplaint, phone: "123456789012345" }, now).phone, undefined);
});

test("3. phone values outside the 10–15 digit boundary are rejected", () => {
  const now = new Date("2026-09-08T10:00:00Z");
  assert.match(validateComplaint({ ...validComplaint, phone: "123456789" }, now).phone, /10 and 15/);
  assert.match(validateComplaint({ ...validComplaint, phone: "1234567890123456" }, now).phone, /10 and 15/);
});

test("4. future incident time is rejected with corrective guidance", () => {
  const errors = validateComplaint(
    { ...validComplaint, incidentAt: "2026-09-09T10:00" },
    new Date("2026-09-08T10:00:00Z"),
  );
  assert.match(errors.incidentAt, /cannot be in the future/);
});

test("5. a 19-character incident description is rejected", () => {
  const errors = validateComplaint(
    { ...validComplaint, description: "1234567890123456789" },
    new Date("2026-09-08T10:00:00Z"),
  );
  assert.match(errors.description, /at least 20/);
});

test("6. case access accepts administrator, assignee, group, and explicit permission", () => {
  assert.equal(canAccessCase(admin, cases[0]), true);
  assert.equal(canAccessCase(officer, cases[0]), true);
  assert.equal(canAccessCase({ ...officer, id: "different", permittedCaseIds: [] }, cases[0]), true);
  assert.equal(canAccessCase(officer, cases[1]), true);
});

test("7. visible case collection excludes unauthorized records", () => {
  assert.deepEqual(visibleCasesForUser(cases, officer).map((record) => record.id), ["CASE-1", "CASE-2"]);
  assert.deepEqual(visibleCasesForUser(cases, outsider).map((record) => record.id), ["CASE-3"]);
});

test("8. workflow allows one adjacent forward stage and reopening from Closed", () => {
  assert.deepEqual(allowedNextStages("Registered"), ["Under investigation"]);
  assert.deepEqual(allowedNextStages("Closed"), ["Under investigation"]);
});

test("9. investigation update rejects a skipped workflow stage", () => {
  const errors = validateInvestigationUpdate(
    cases[0],
    { status: "Evidence review", note: "A valid explanatory note.", dueDate: "2026-09-02" },
    officer,
  );
  assert.match(errors.status, /Skipping workflow stages/);
});

test("10. investigation follow-up cannot predate the incident", () => {
  const errors = validateInvestigationUpdate(
    cases[0],
    { status: "Under investigation", note: "A valid explanatory note.", dueDate: "2026-08-31" },
    officer,
  );
  assert.match(errors.dueDate, /cannot be earlier/);
});

test("11. court next hearing must be later than the current hearing", () => {
  const errors = validateCourtInteraction(cases[0], {
    court: "District Court",
    hearingDate: "2026-09-05",
    nextHearingDate: "2026-09-05",
    outcome: "A valid hearing outcome.",
  });
  assert.match(errors.nextHearingDate, /must be later/);
});

test("12. search applies access filtering before matching text", () => {
  const results = searchCases(cases, officer, { query: "bicycle" });
  assert.deepEqual(results, []);
});

test("13. advanced search combines category, person, and property criteria", () => {
  const results = searchCases(cases, admin, {
    category: "Property offence",
    person: "Rohan",
    property: "shutter",
  });
  assert.deepEqual(results.map((record) => record.id), ["CASE-2"]);
});

test("14. citizen lookup requires a matching acknowledgement and phone suffix", () => {
  assert.equal(citizenLookup(cases, "ACK-1", "1042")?.id, "CASE-1");
  assert.equal(citizenLookup(cases, "ACK-1", "9999"), null);
  assert.equal(citizenLookup(cases, "ACK-1", "042"), null);
});

test("15. duplicate active act and section pair is rejected case-insensitively", () => {
  const existing = [
    { id: "act-1", actName: "Demo Act", sectionCode: "420", description: "Existing", active: true },
  ];
  const errors = validateActSection(
    { actName: "demo act", sectionCode: "420", description: "Duplicate" },
    existing,
  );
  assert.match(errors.sectionCode, /already exists/);
});

test("16. phone formatting is allowed but letters are rejected", () => {
  assert.equal(validateComplaint({ ...validComplaint, phone: "+92 (300) 123-4567" }).phone, undefined);
  assert.match(validateComplaint({ ...validComplaint, phone: "03001234567evil" }).phone, /Remove letters/);
});

test("17. acknowledgement suffix never strips letters or excess digits", () => {
  for (const suffix of ["1042evil", "1-042", "01042", "abcd"]) assert.equal(citizenLookup(cases, "ACK-1", suffix), null);
  assert.equal(citizenLookup(cases, " ack-1 ", "1042")?.id, "CASE-1");
});

test("18. same-day hearings and follow-ups allow afternoon incidents", () => {
  const record = { ...cases[0], incidentAt: "2026-09-01T23:30:00" };
  assert.deepEqual(validateCourtInteraction(record, { court: "Demo court", hearingDate: "2026-09-01", outcome: "Recorded outcome" }), {});
  assert.deepEqual(validateInvestigationUpdate(record, { status: "Under investigation", dueDate: "2026-09-01", note: "Review completed." }, officer), {});
});

test("19. impossible calendar dates are rejected", () => {
  assert.ok(validateComplaint({ ...validComplaint, incidentAt: "2026-02-30T10:00" }).incidentAt);
  assert.ok(validateCourtInteraction(cases[0], { court: "Demo", hearingDate: "2026-09-31", outcome: "Demo" }).hearingDate);
  assert.ok(validateCourtInteraction(cases[0], { court: "Demo", hearingDate: "2026-09-01", nextHearingDate: "2027-02-29", outcome: "Demo" }).nextHearingDate);
});

test("20. deleted records are inaccessible even to an administrator or citizen", () => {
  const removed = { ...cases[0], deleted: true };
  assert.equal(canAccessCase(admin, removed), false);
  assert.equal(citizenLookup([removed], "ACK-1", "1042"), null);
});

test("21. local-day metrics exclude closed and inaccessible case follow-ups", () => {
  const now = new Date(2026, 8, 8, 0, 5);
  const data = { cases: cases.map(c => ({ ...c, dueDate: localDate(now) })), courtInteractions: [{ caseId: "CASE-3" }, { caseId: "CASE-1" }], tasks: [{ userId: "officer", completed: false }, { userId: "outsider", completed: false }] };
  data.cases[1].status = "Closed";
  assert.deepEqual(dashboardMetrics(data, officer, now), { activeCases: 1, dueToday: 1, courtEntries: 1, pendingTasks: 1 });
  assert.equal(localDate(now), "2026-09-08");
});

test("22. station and category values must be in the configured lists", () => {
  assert.ok(validateComplaint({ ...validComplaint, station: "Invented station" }).station);
  assert.ok(validateComplaint({ ...validComplaint, category: "Invented category" }).category);
});

test("23. exact minimum description and note lengths are accepted", () => {
  assert.equal(validateComplaint({ ...validComplaint, description: "x".repeat(20) }).description, undefined);
  assert.equal(validateInvestigationUpdate(cases[0], { status: "Under investigation", note: "x".repeat(10), dueDate: "" }, officer).note, undefined);
});
