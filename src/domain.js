export const CASE_STAGES = [
  "Registered",
  "Under investigation",
  "Evidence review",
  "Charge sheet ready",
  "Closed",
];

export const CRIME_CATEGORIES = [
  "Cybercrime",
  "Fraud",
  "Property offence",
  "Public safety",
  "Theft",
];

export const STATIONS = ["Central Police Station", "North Police Station", "South Police Station"];

export function localDate(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function validCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? "")) return false;
  const date = new Date(`${value}T12:00:00`);
  return !Number.isNaN(date.getTime()) && localDate(date) === value;
}

const required = (value) => String(value ?? "").trim().length > 0;
const digitsOnly = (value) => String(value ?? "").replace(/\D/g, "");

export function validateComplaint(input, now = new Date()) {
  const errors = {};
  const incident = new Date(input.incidentAt);

  if (!required(input.complainantName)) {
    errors.complainantName = "Enter the complainant’s name so the complaint can be acknowledged.";
  }

  const phoneDigits = digitsOnly(input.phone);
  if (!phoneDigits) {
    errors.phone = "Enter a phone number for acknowledgement verification.";
  } else if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    errors.phone = "Phone number must contain between 10 and 15 digits. Remove letters or extra digits.";
  }
  if (phoneDigits && !/^\+?[\d\s()-]+$/.test(String(input.phone).trim())) {
    errors.phone = "Use digits with an optional leading plus, spaces, brackets or hyphens. Remove letters.";
  }

  if (!CRIME_CATEGORIES.includes(input.category)) {
    errors.category = "Choose a crime category to route the complaint.";
  }

  if (!required(input.incidentAt) || !validCalendarDate(input.incidentAt.slice(0, 10)) || Number.isNaN(incident.getTime())) {
    errors.incidentAt = "Enter a valid incident date and time.";
  } else if (incident.getTime() > now.getTime()) {
    errors.incidentAt = "Incident time cannot be in the future. Choose the actual time of the incident.";
  }

  if (!STATIONS.includes(input.station)) {
    errors.station = "Choose the police station responsible for intake.";
  }

  const description = String(input.description ?? "").trim();
  if (!description) {
    errors.description = "Describe what happened so an officer can review the complaint.";
  } else if (description.length < 20) {
    errors.description = "Description must contain at least 20 characters. Add the key incident details.";
  }

  return errors;
}

export function canAccessCase(user, caseRecord) {
  if (!user || !caseRecord || caseRecord.deleted) return false;
  if (user.role === "Administrator") return true;
  if (caseRecord.assigneeId === user.id) return true;
  if ((user.permittedCaseIds ?? []).includes(caseRecord.id)) return true;
  return (caseRecord.accessGroups ?? []).includes(user.group);
}

export function visibleCasesForUser(cases, user) {
  return cases.filter((caseRecord) => !caseRecord.deleted && canAccessCase(user, caseRecord));
}

export function allowedNextStages(currentStage) {
  const currentIndex = CASE_STAGES.indexOf(currentStage);
  if (currentIndex < 0) return [];
  if (currentStage === "Closed") return ["Under investigation"];
  return CASE_STAGES[currentIndex + 1] ? [CASE_STAGES[currentIndex + 1]] : [];
}

export function validateInvestigationUpdate(caseRecord, input, user) {
  const errors = {};

  if (!canAccessCase(user, caseRecord)) {
    errors.caseId = "You do not have access to this case. Select a case assigned to you or your group.";
    return errors;
  }

  if (!allowedNextStages(caseRecord.status).includes(input.status)) {
    const permitted = allowedNextStages(caseRecord.status);
    errors.status = permitted.length
      ? `Move the case to ${permitted.join(" or ")}. Skipping workflow stages is not allowed.`
      : "No further workflow stage is available for this case.";
  }

  const note = String(input.note ?? "").trim();
  if (!note) {
    errors.note = "Add an investigation note explaining this workflow change.";
  } else if (note.length < 10) {
    errors.note = "Investigation note must contain at least 10 characters. Add a useful explanation.";
  }

  if (input.dueDate) {
    if (!validCalendarDate(input.dueDate)) {
      errors.dueDate = "Enter a valid follow-up date.";
    } else if (input.dueDate < localDate(caseRecord.incidentAt)) {
      errors.dueDate = "Follow-up date cannot be earlier than the incident. Choose a later date.";
    }
  }

  return errors;
}

export function validateCourtInteraction(caseRecord, input) {
  const errors = {};

  if (!caseRecord) {
    errors.caseId = "Select an accessible case before recording a court interaction.";
    return errors;
  }

  if (!required(input.court)) {
    errors.court = "Enter the court name so personnel can identify the interaction.";
  }

  if (!validCalendarDate(input.hearingDate)) {
    errors.hearingDate = "Enter a valid hearing date.";
  } else if (input.hearingDate < localDate(caseRecord.incidentAt)) {
    errors.hearingDate = "Hearing date cannot be earlier than the incident. Check the selected date.";
  }

  if (!required(input.outcome)) {
    errors.outcome = "Record the court outcome or action taken.";
  }

  if (input.nextHearingDate) {
    if (!validCalendarDate(input.nextHearingDate)) {
      errors.nextHearingDate = "Enter a valid next hearing date or leave it blank.";
    } else if (validCalendarDate(input.hearingDate) && input.nextHearingDate <= input.hearingDate) {
      errors.nextHearingDate = "Next hearing must be later than this hearing. Choose a future court date.";
    }
  }

  return errors;
}

function normal(value) {
  return String(value ?? "").trim().toLocaleLowerCase();
}

export function searchCases(cases, user, filters = {}) {
  const query = normal(filters.query);
  const category = normal(filters.category);
  const person = normal(filters.person);
  const property = normal(filters.property);
  const status = normal(filters.status);

  return visibleCasesForUser(cases, user)
    .filter((caseRecord) => {
      const accused = (caseRecord.accused ?? []).join(" ");
      const searchable = [
        caseRecord.id,
        caseRecord.acknowledgementId,
        caseRecord.complainantName,
        caseRecord.category,
        caseRecord.description,
        caseRecord.station,
        caseRecord.property,
        accused,
      ]
        .map(normal)
        .join(" ");

      const people = normal(`${caseRecord.complainantName} ${accused}`);
      return (
        (!query || searchable.includes(query)) &&
        (!category || normal(caseRecord.category) === category) &&
        (!person || people.includes(person)) &&
        (!property || normal(caseRecord.property).includes(property)) &&
        (!status || normal(caseRecord.status) === status)
      );
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export function accusedResultsFromCases(cases) {
  const results = [];
  for (const caseRecord of cases) {
    for (const name of caseRecord.accused ?? []) {
      results.push({
        name,
        caseId: caseRecord.id,
        category: caseRecord.category,
        status: caseRecord.status,
        station: caseRecord.station,
      });
    }
  }
  return results.sort((a, b) => a.name.localeCompare(b.name));
}

export function citizenLookup(cases, acknowledgementId, phoneSuffix) {
  const acknowledgement = normal(acknowledgementId);
  const suffix = String(phoneSuffix ?? "").trim();
  if (!acknowledgement || !/^\d{4}$/.test(suffix)) return null;

  return (
    cases.find(
      (caseRecord) =>
        !caseRecord.deleted &&
        normal(caseRecord.acknowledgementId) === acknowledgement &&
        digitsOnly(caseRecord.phone).endsWith(suffix),
    ) ?? null
  );
}

export function validateActSection(input, existingRecords, editingId = null) {
  const errors = {};
  if (!required(input.actName)) {
    errors.actName = "Enter the act name used by the state configuration.";
  }
  if (!required(input.sectionCode)) {
    errors.sectionCode = "Enter a section code, for example 420.";
  }
  if (!required(input.description)) {
    errors.description = "Add a short description so officers can identify this section.";
  }

  const duplicate = existingRecords.some(
    (record) =>
      record.active &&
      record.id !== editingId &&
      normal(record.actName) === normal(input.actName) &&
      normal(record.sectionCode) === normal(input.sectionCode),
  );
  if (duplicate) {
    errors.sectionCode = "This active act and section pair already exists. Edit the existing record instead.";
  }
  return errors;
}

export function dashboardMetrics(state, user, now = new Date()) {
  const cases = visibleCasesForUser(state.cases, user);
  const today = localDate(now);
  return {
    activeCases: cases.filter((record) => record.status !== "Closed").length,
    dueToday: cases.filter((record) => record.dueDate === today && record.status !== "Closed").length,
    courtEntries: state.courtInteractions.filter((entry) => cases.some((record) => record.id === entry.caseId)).length,
    pendingTasks: state.tasks.filter((task) => task.userId === user.id && !task.completed).length,
  };
}

export function isEmptyErrors(errors) {
  return Object.keys(errors).length === 0;
}

export function phoneDigits(value) {
  return digitsOnly(value);
}
