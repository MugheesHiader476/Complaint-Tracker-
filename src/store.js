import {
  phoneDigits, canAccessCase, citizenLookup, validateComplaint, validateInvestigationUpdate,
  validateCourtInteraction, validateActSection,
} from "./domain.js";

const STORAGE_KEY = "cctns-case-operations:v1";
const SCHEMA_VERSION = 1;

const nowIso = () => new Date().toISOString();

const clone = (value) => {
  if (typeof structuredClone === "function") return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
};

function seedState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt: "2026-09-08T08:30:00.000Z",
    sequences: { case: 1045, court: 4, act: 5, audit: 7, note: 5 },
    users: [
      {
        id: "u-admin",
        name: "Mira Shah",
        role: "Administrator",
        station: "State Operations Centre",
        group: "state-admin",
        permittedCaseIds: [],
      },
      {
        id: "u-inspector",
        name: "Priya Rao",
        role: "Inspector",
        station: "Central Police Station",
        group: "central-investigation",
        permittedCaseIds: [],
      },
      {
        id: "u-officer",
        name: "Arjun Mehta",
        role: "Officer",
        station: "Central Police Station",
        group: "central-field",
        permittedCaseIds: ["CCTNS-2026-1042", "CCTNS-2026-1044"],
      },
    ],
    cases: [
      {
        id: "CCTNS-2026-1042",
        acknowledgementId: "ACK-260901-1042",
        complainantName: "Neha Verma",
        phone: "+91 98100 01042",
        category: "Cybercrime",
        incidentAt: "2026-09-01T14:35:00.000Z",
        station: "Central Police Station",
        description: "An unknown person used a false payment page to obtain account credentials.",
        status: "Under investigation",
        assigneeId: "u-officer",
        accessGroups: ["central-investigation", "central-field"],
        accused: ["Unknown account holder"],
        property: "Mobile phone and bank account",
        policeResponse: "Your complaint was assigned to the cyber desk. Initial account tracing is in progress.",
        dueDate: "2026-09-10",
        createdAt: "2026-09-01T15:04:00.000Z",
        deleted: false,
        notes: [
          {
            id: "note-1",
            text: "Requested transaction reference and payment-page address from the complainant.",
            authorId: "u-officer",
            createdAt: "2026-09-02T09:15:00.000Z",
          },
        ],
      },
      {
        id: "CCTNS-2026-1043",
        acknowledgementId: "ACK-260903-1043",
        complainantName: "Kabir Khan",
        phone: "+91 98220 22043",
        category: "Property offence",
        incidentAt: "2026-09-03T06:10:00.000Z",
        station: "North Police Station",
        description: "Damage was reported to the rear entrance and storage area of a small warehouse.",
        status: "Evidence review",
        assigneeId: "u-inspector",
        accessGroups: ["north-investigation"],
        accused: ["Rohan S."],
        property: "Warehouse shutter and inventory crates",
        policeResponse: "Scene documentation is being reviewed by the investigating team.",
        dueDate: "2026-09-08",
        createdAt: "2026-09-03T07:20:00.000Z",
        deleted: false,
        notes: [
          {
            id: "note-2",
            text: "Photographs and the warehouse access register were added to the evidence review.",
            authorId: "u-inspector",
            createdAt: "2026-09-04T11:20:00.000Z",
          },
        ],
      },
      {
        id: "CCTNS-2026-1044",
        acknowledgementId: "ACK-260905-1044",
        complainantName: "Isha Nair",
        phone: "+91 98300 31044",
        category: "Fraud",
        incidentAt: "2026-09-05T10:40:00.000Z",
        station: "Central Police Station",
        description: "A vendor allegedly supplied altered invoices for equipment that was not delivered.",
        status: "Charge sheet ready",
        assigneeId: "u-inspector",
        accessGroups: ["central-investigation"],
        accused: ["Dev Malhotra"],
        property: "Procurement invoices and computer equipment",
        policeResponse: "The investigation has reached charge-sheet preparation and the next update will follow court filing.",
        dueDate: "2026-09-12",
        createdAt: "2026-09-05T12:05:00.000Z",
        deleted: false,
        notes: [
          {
            id: "note-3",
            text: "Invoice totals were reconciled with purchase orders and delivery confirmations.",
            authorId: "u-inspector",
            createdAt: "2026-09-06T13:10:00.000Z",
          },
          {
            id: "note-4",
            text: "Prepared the evidence index for charge-sheet review.",
            authorId: "u-admin",
            createdAt: "2026-09-07T08:50:00.000Z",
          },
        ],
      },
      {
        id: "CCTNS-2026-1045",
        acknowledgementId: "ACK-260907-1045",
        complainantName: "Farah Ali",
        phone: "+91 98400 41045",
        category: "Theft",
        incidentAt: "2026-09-07T19:25:00.000Z",
        station: "South Police Station",
        description: "A bicycle secured near the community centre was reported missing after an evening event.",
        status: "Registered",
        assigneeId: null,
        accessGroups: ["south-investigation"],
        accused: [],
        property: "Blue commuter bicycle",
        policeResponse: "Your complaint has been registered and is awaiting assignment.",
        dueDate: "2026-09-09",
        createdAt: "2026-09-07T20:10:00.000Z",
        deleted: false,
        notes: [],
      },
    ],
    courtInteractions: [
      {
        id: "court-1",
        caseId: "CCTNS-2026-1044",
        court: "District Court 2",
        hearingDate: "2026-09-07",
        outcome: "Evidence index accepted for filing review.",
        nextHearingDate: "2026-09-16",
        createdBy: "u-inspector",
        createdAt: "2026-09-07T14:25:00.000Z",
      },
      {
        id: "court-2",
        caseId: "CCTNS-2026-1043",
        court: "Magistrate Court North",
        hearingDate: "2026-09-06",
        outcome: "Property inspection report requested.",
        nextHearingDate: "2026-09-18",
        createdBy: "u-admin",
        createdAt: "2026-09-06T12:00:00.000Z",
      },
    ],
    actSections: [
      {
        id: "act-1",
        actName: "Demonstration Penal Code",
        sectionCode: "420",
        description: "Cheating and dishonestly inducing delivery of property.",
        active: true,
        updatedAt: "2026-08-12T10:00:00.000Z",
      },
      {
        id: "act-2",
        actName: "Demonstration Technology Act",
        sectionCode: "66C",
        description: "Identity-related misuse of an electronic credential.",
        active: true,
        updatedAt: "2026-08-15T10:00:00.000Z",
      },
      {
        id: "act-3",
        actName: "Demonstration Property Act",
        sectionCode: "12",
        description: "Damage to listed property in this fictional dataset.",
        active: true,
        updatedAt: "2026-08-18T10:00:00.000Z",
      },
      {
        id: "act-4",
        actName: "Legacy Demonstration Act",
        sectionCode: "7",
        description: "Retired sample configuration retained for audit visibility.",
        active: false,
        updatedAt: "2026-07-20T10:00:00.000Z",
      },
    ],
    alerts: [
      { id: "alert-1", userId: "u-officer", severity: "warning", message: "CCTNS-2026-1042 follow-up is due in two days." },
      { id: "alert-2", userId: "u-inspector", severity: "info", message: "Court filing review recorded for CCTNS-2026-1044." },
      { id: "alert-3", userId: "u-admin", severity: "warning", message: "One registered case is awaiting an assignee." },
    ],
    tasks: [
      { id: "task-1", userId: "u-officer", label: "Collect payment-page address", dueDate: "2026-09-10", completed: false },
      { id: "task-2", userId: "u-officer", label: "Verify transaction reference", dueDate: "2026-09-11", completed: false },
      { id: "task-3", userId: "u-inspector", label: "Review evidence index", dueDate: "2026-09-09", completed: false },
      { id: "task-4", userId: "u-admin", label: "Assign south-station complaint", dueDate: "2026-09-08", completed: false },
    ],
    auditEvents: [
      { id: "audit-1", action: "CREATE", entityType: "Case", entityId: "CCTNS-2026-1042", actorId: "u-admin", timestamp: "2026-09-01T15:04:00.000Z", summary: "Complaint registered and acknowledgement issued." },
      { id: "audit-2", action: "UPDATE", entityType: "Case", entityId: "CCTNS-2026-1042", actorId: "u-officer", timestamp: "2026-09-02T09:15:00.000Z", summary: "Investigation moved to Under investigation." },
      { id: "audit-3", action: "CREATE", entityType: "CourtInteraction", entityId: "court-1", actorId: "u-inspector", timestamp: "2026-09-07T14:25:00.000Z", summary: "Court interaction recorded for CCTNS-2026-1044." },
      { id: "audit-4", action: "UPDATE", entityType: "Case", entityId: "CCTNS-2026-1044", actorId: "u-inspector", timestamp: "2026-09-07T08:50:00.000Z", summary: "Investigation moved to Charge sheet ready." },
      { id: "audit-5", action: "CREATE", entityType: "ActSection", entityId: "act-3", actorId: "u-admin", timestamp: "2026-08-18T10:00:00.000Z", summary: "Act and section configuration created." },
      { id: "audit-6", action: "DELETE", entityType: "ActSection", entityId: "act-4", actorId: "u-admin", timestamp: "2026-07-20T10:00:00.000Z", summary: "Act and section configuration soft-deleted." },
    ],
  };
}

function persist(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    throw new Error("Unable to save in this browser. Allow site storage or free up browser space, then try again. Your changes have not been saved.");
  }
}

function load() {
  let raw;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    throw new Error("Browser storage is unavailable. Allow site storage and reload to open your workspace.");
  }
  if (raw !== null) {
    try {
      const parsed = JSON.parse(raw);
      const arrays = ["users", "cases", "courtInteractions", "actSections", "auditEvents", "tasks", "alerts"];
      if (parsed?.schemaVersion !== SCHEMA_VERSION || !parsed.sequences ||
          !arrays.every((key) => Array.isArray(parsed[key])) || !parsed.users.length ||
          !parsed.cases.every((record) => record.id && Array.isArray(record.notes) && Array.isArray(record.accessGroups)) ||
          !["case", "court", "act", "audit", "note"].every((key) => Number.isSafeInteger(parsed.sequences[key]) && parsed.sequences[key] >= 0)) throw new Error("Invalid stored format");
      return parsed;
    } catch {
      throw new Error("Saved data could not be opened. It has been left unchanged. Restore a valid saved dataset or use a fresh browser profile, then reload.");
    }
  }
  const seeded = seedState();
  persist(seeded);
  return seeded;
}

let state;

export class ValidationError extends Error {
  constructor(errors) {
    super(Object.values(errors)[0]);
    this.name = "ValidationError";
    this.errors = errors;
  }
}

function assertValid(errors) {
  if (Object.keys(errors).length) throw new ValidationError(errors);
}

function resolveActor(draft, actor, adminOnly = false) {
  const user = draft.users.find((item) => item.id === actor?.id);
  if (!user || (adminOnly && user.role !== "Administrator")) {
    throw new Error(adminOnly ? "Administrator access required. Switch to the administrator profile to change configuration." : "Choose an available staff profile and try again.");
  }
  return user;
}

function accessibleRecord(draft, caseId, actor) {
  const user = resolveActor(draft, actor);
  const record = draft.cases.find((item) => item.id === caseId);
  if (!canAccessCase(user, record)) throw new Error("You do not have access to this case. Select an accessible case and try again.");
  return record;
}

function appendAudit(draft, { action, entityType, entityId, actorId, summary }) {
  draft.sequences.audit += 1;
  draft.auditEvents.push({
    id: `audit-${draft.sequences.audit}`,
    action,
    entityType,
    entityId,
    actorId,
    timestamp: nowIso(),
    summary,
  });
}

function commit(mutator) {
  const saved = load();
  if (state && JSON.stringify(saved) !== JSON.stringify(state)) {
    throw new Error("Saved data changed in another tab. Reload saved data before trying again; your current draft is still available.");
  }
  const draft = clone(saved);
  const result = mutator(draft);
  draft.updatedAt = nowIso();
  persist(draft);
  state = draft;
  return result;
}

export const store = {
  getState() {
    state ??= load();
    return clone(state);
  },

  reload() {
    state = load();
    return clone(state);
  },

  reset(actor) {
    return commit((draft) => {
      const user = resolveActor(draft, actor, true);
      const originalEvents = draft.auditEvents;
      const sequences = { ...draft.sequences };
      Object.assign(draft, seedState(), { auditEvents: originalEvents, sequences });
      appendAudit(draft, { action: "RESET", entityType: "DemoDataset", entityId: "demo", actorId: user.id, summary: "Demo records restored. Earlier audit events and identifier sequences retained." });
      return clone(draft);
    });
  },

  createComplaint(input, actor) {
    return commit((draft) => {
      actor = resolveActor(draft, actor);
      assertValid(validateComplaint(input));
      draft.sequences.case += 1;
      const sequence = draft.sequences.case;
      const date = new Date();
      const year = date.getFullYear();
      const stamp = `${String(year).slice(-2)}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
      const assignee = draft.users.find((user) => user.role === "Officer" && user.station === input.station) ?? null;
      const inspector = draft.users.find((user) => user.role === "Inspector" && user.station === input.station) ?? null;
      const record = {
        id: `CCTNS-${year}-${sequence}`,
        acknowledgementId: `ACK-${stamp}-${sequence}`,
        complainantName: input.complainantName.trim(),
        phone: phoneDigits(input.phone),
        category: input.category,
        incidentAt: new Date(input.incidentAt).toISOString(),
        station: input.station,
        description: input.description.trim(),
        status: "Registered",
        assigneeId: assignee?.id ?? null,
        accessGroups: [...new Set([actor.group, assignee?.group, inspector?.group].filter(Boolean))],
        accused: [],
        property: input.property?.trim() ?? "",
        policeResponse: assignee
          ? "Your complaint has been registered and assigned for initial investigation."
          : "Your complaint has been registered and is awaiting assignment.",
        dueDate: "",
        createdAt: nowIso(),
        deleted: false,
        notes: [],
      };
      draft.cases.push(record);
      appendAudit(draft, {
        action: "CREATE",
        entityType: "Case",
        entityId: record.id,
        actorId: actor.id,
        summary: `Complaint registered; acknowledgement ${record.acknowledgementId} issued.`,
      });
      return clone(record);
    });
  },

  updateInvestigation(caseId, input, actor) {
    return commit((draft) => {
      actor = resolveActor(draft, actor);
      const record = accessibleRecord(draft, caseId, actor);
      assertValid(validateInvestigationUpdate(record, input, actor));
      record.status = input.status;
      record.dueDate = input.dueDate ?? record.dueDate;
      draft.sequences.note += 1;
      record.notes.push({
        id: `note-${draft.sequences.note}`,
        text: input.note.trim(),
        authorId: actor.id,
        createdAt: nowIso(),
      });
      record.policeResponse = input.policeResponse?.trim() || `The case is now ${input.status.toLocaleLowerCase()}. The investigating team has recorded a new update.`;
      appendAudit(draft, {
        action: "UPDATE",
        entityType: "Case",
        entityId: record.id,
        actorId: actor.id,
        summary: `Investigation moved to ${record.status}; note added.`,
      });
      return clone(record);
    });
  },

  createCourtInteraction(caseId, input, actor) {
    return commit((draft) => {
      actor = resolveActor(draft, actor);
      const record = accessibleRecord(draft, caseId, actor);
      assertValid(validateCourtInteraction(record, input));
      draft.sequences.court += 1;
      const entry = {
        id: `court-${draft.sequences.court}`,
        caseId,
        court: input.court.trim(),
        hearingDate: input.hearingDate,
        outcome: input.outcome.trim(),
        nextHearingDate: input.nextHearingDate || "",
        createdBy: actor.id,
        createdAt: nowIso(),
      };
      draft.courtInteractions.push(entry);
      appendAudit(draft, {
        action: "CREATE",
        entityType: "CourtInteraction",
        entityId: entry.id,
        actorId: actor.id,
        summary: `Court interaction recorded for ${caseId}.`,
      });
      return clone(entry);
    });
  },

  saveActSection(input, actor, editingId = null) {
    return commit((draft) => {
      actor = resolveActor(draft, actor, true);
      assertValid(validateActSection(input, draft.actSections, editingId));
      let record;
      if (editingId) {
        record = draft.actSections.find((item) => item.id === editingId && item.active);
        if (!record) throw new Error("The configuration record is no longer active. Refresh and choose another record.");
        record.actName = input.actName.trim();
        record.sectionCode = input.sectionCode.trim();
        record.description = input.description.trim();
        record.updatedAt = nowIso();
      } else {
        draft.sequences.act += 1;
        record = {
          id: `act-${draft.sequences.act}`,
          actName: input.actName.trim(),
          sectionCode: input.sectionCode.trim(),
          description: input.description.trim(),
          active: true,
          updatedAt: nowIso(),
        };
        draft.actSections.push(record);
      }
      appendAudit(draft, {
        action: editingId ? "UPDATE" : "CREATE",
        entityType: "ActSection",
        entityId: record.id,
        actorId: actor.id,
        summary: `Act and section configuration ${editingId ? "updated" : "created"}.`,
      });
      return clone(record);
    });
  },

  softDeleteActSection(recordId, actor) {
    return commit((draft) => {
      actor = resolveActor(draft, actor, true);
      const record = draft.actSections.find((item) => item.id === recordId && item.active);
      if (!record) throw new Error("The configuration record is already inactive. Refresh the list.");
      record.active = false;
      record.updatedAt = nowIso();
      appendAudit(draft, {
        action: "DELETE",
        entityType: "ActSection",
        entityId: record.id,
        actorId: actor.id,
        summary: "Act and section configuration soft-deleted.",
      });
      return clone(record);
    });
  },

  logDeniedAccess(entityId, actor) {
    return commit((draft) => {
      actor = resolveActor(draft, actor);
      appendAudit(draft, {
        action: "DENIED",
        entityType: "Case",
        entityId,
        actorId: actor.id,
        summary: "Unauthorized case access attempt was rejected.",
      });
    });
  },

  logReads(caseIds, actor, context, includeCourt = false) {
    return commit((draft) => {
      actor = resolveActor(draft, actor);
      for (const id of new Set(caseIds)) {
        accessibleRecord(draft, id, actor);
        appendAudit(draft, { action: "READ", entityType: "Case", entityId: id, actorId: actor.id, summary: `Case viewed in ${context}.` });
        if (includeCourt) for (const entry of draft.courtInteractions.filter((item) => item.caseId === id)) {
          appendAudit(draft, { action: "READ", entityType: "CourtInteraction", entityId: entry.id, actorId: actor.id, summary: `Court interaction viewed for ${id}.` });
        }
      }
    });
  },

  logConfigurationReads(actor) {
    return commit((draft) => {
      actor = resolveActor(draft, actor, true);
      for (const record of draft.actSections) {
        appendAudit(draft, { action: "READ", entityType: "ActSection", entityId: record.id, actorId: actor.id, summary: "Act and section viewed in configuration." });
      }
    });
  },

  lookupAcknowledgement(acknowledgementId, suffix) {
    return commit((draft) => {
      const record = citizenLookup(draft.cases, acknowledgementId, suffix);
      if (!record) return null;
      appendAudit(draft, { action: "READ", entityType: "Case", entityId: record.id, actorId: "citizen", summary: "Citizen acknowledgement viewed after phone-suffix verification." });
      return { id: record.id, acknowledgementId: record.acknowledgementId, status: record.status, policeResponse: record.policeResponse, station: record.station, createdAt: record.createdAt };
    });
  },
};

export { seedState };
