import {
  accusedResultsFromCases,
  allowedNextStages,
  CASE_STAGES,
  CRIME_CATEGORIES,
  dashboardMetrics,
  searchCases,
  visibleCasesForUser,
} from "./domain.js";
import {
  caseOptions,
  emptyState,
  escapeHtml,
  fieldError,
  formatDate,
  formatDateTime,
  icon,
  invalidAttrs,
  pageHeader,
  statusClass,
  userName,
} from "./ui.js";

function categoryOptions(selected = "") {
  return `<option value="">All categories</option>${CRIME_CATEGORIES.map(
    (category) => `<option value="${category}" ${category === selected ? "selected" : ""}>${category}</option>`,
  ).join("")}`;
}

function stationOptions(state, selected = "") {
  const stations = [...new Set([
    "Central Police Station",
    "North Police Station",
    "South Police Station",
    ...state.cases.map((record) => record.station),
  ])].sort();
  return `<option value="">Choose a station</option>${stations
    .map((station) => `<option value="${escapeHtml(station)}" ${station === selected ? "selected" : ""}>${escapeHtml(station)}</option>`)
    .join("")}`;
}

function caseTable(cases, state, { showAction = true } = {}) {
  if (!cases.length) return emptyState("No accessible cases", "No cases match this profile and the current criteria.", "search");
  return `<div class="table-wrap">
    <table>
      <thead><tr><th>Case</th><th>Category</th><th>Complainant</th><th>Status</th><th>Assigned to</th>${showAction ? "<th>Action</th>" : ""}</tr></thead>
      <tbody>${cases
        .map(
          (record) => `<tr>
            <td><span class="table-primary">${escapeHtml(record.id)}</span><span class="table-secondary">${formatDate(record.createdAt)} · ${escapeHtml(record.station)}</span></td>
            <td>${escapeHtml(record.category)}</td>
            <td>${escapeHtml(record.complainantName)}</td>
            <td><span class="badge ${statusClass(record.status)}">${escapeHtml(record.status)}</span></td>
            <td>${escapeHtml(userName(state.users, record.assigneeId))}</td>
            ${showAction ? `<td><button class="btn small" type="button" data-open-case="${escapeHtml(record.id)}">Open case ${icon("chevron")}</button></td>` : ""}
          </tr>`,
        )
        .join("")}</tbody>
    </table>
  </div>`;
}

export function renderDashboard(state, user) {
  const cases = visibleCasesForUser(state.cases, user).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const metrics = dashboardMetrics(state, user);
  const alerts = state.alerts.filter((alert) => alert.userId === user.id);
  const tasks = state.tasks.filter((task) => task.userId === user.id && !task.completed);

  return `${pageHeader(
    "Your workspace, at a glance",
    `Good day, ${user.name.split(" ")[0]}`,
    "Here’s what’s happening across your cases. Pick up where you left off.",
    `<button class="btn primary" data-route="complaints" type="button">${icon("plus")} Register complaint</button>`,
  )}
  <div class="notice-strip">
    <span>${icon("shield")} <strong>${escapeHtml(user.station)}</strong><span class="notice-secondary">Access tailored to your profile</span></span>
    <span class="overview-date">${formatDate(new Date().toISOString())}</span>
  </div>
  <section class="grid four" aria-label="Case overview">
    <article class="card metric indigo"><span class="metric-label">Active cases</span><strong class="metric-value">${metrics.activeCases}</strong><span class="metric-detail">In your accessible workspace</span><span class="metric-icon">${icon("file")}</span></article>
    <article class="card metric violet"><span class="metric-label">Due today</span><strong class="metric-value">${metrics.dueToday}</strong><span class="metric-detail">Case follow-ups scheduled today</span><span class="metric-icon">${icon("clock")}</span></article>
    <article class="card metric cyan"><span class="metric-label">Court entries</span><strong class="metric-value">${metrics.courtEntries}</strong><span class="metric-detail">Across your accessible cases</span><span class="metric-icon">${icon("court")}</span></article>
    <article class="card metric emerald"><span class="metric-label">Pending tasks</span><strong class="metric-value">${metrics.pendingTasks}</strong><span class="metric-detail">Assigned to you</span><span class="metric-icon">${icon("check")}</span></article>
  </section>
  <section class="dashboard-sections">
    <article class="card">
      <div class="card-header"><div><h3>Recent cases <span class="count-pill">${cases.length}</span></h3><p>Your latest cases, with the details that matter.</p></div><button class="btn small" type="button" data-route="search">View all cases ${icon("arrow")}</button></div>
      ${caseTable(cases.slice(0, 4), state)}
    </article>
    <div class="grid two">
      <article class="card">
        <div class="card-header"><div><h3>Demo alerts</h3><p>Operational snapshot · 8 Sep 2026</p></div><span class="badge warning">${alerts.length}</span></div>
        ${alerts.length ? `<ul class="list">${alerts.map((alert) => `<li class="list-item"><div><strong>${escapeHtml(alert.message)}</strong><span>${alert.severity === "warning" ? "Needs attention" : "Informational update"}</span></div><span class="badge ${alert.severity}">${escapeHtml(alert.severity)}</span></li>`).join("")}</ul>` : emptyState("No active alerts", "This profile has no current operational alerts.", "check")}
      </article>
      <article class="card">
        <div class="card-header"><div><h3>Pending tasks</h3><p>Work that still needs action.</p></div><span class="badge info">${tasks.length}</span></div>
        ${tasks.length ? `<ul class="list">${tasks.map((task) => `<li class="list-item"><span class="task-mark">${icon("clock")}</span><div><strong>${escapeHtml(task.label)}</strong><span>Due ${formatDate(task.dueDate)}</span></div></li>`).join("")}</ul>` : emptyState("Nothing pending", "All tasks assigned to this profile are complete.", "check")}
      </article>
    </div>
  </section>`;
}

export function renderComplaints(state, user, ui) {
  const cases = visibleCasesForUser(state.cases, user).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const form = ui.forms.complaint;
  const errors = ui.errors.complaint;
  return `${pageHeader(
    "Complaint intake",
    "Register a complaint",
    "Capture the minimum information needed to issue an acknowledgement and begin police review.",
  )}
  <div class="grid form-layout">
    <article class="card">
      <div class="card-header"><div><h3>Complaint details</h3><p>Required fields are marked with an asterisk.</p></div><span class="badge info">New record</span></div>
      <form id="complaint-form" novalidate>
        <div class="form-grid">
          <div class="form-field"><label for="complainantName">Complainant name <span class="required">*</span></label><input id="complainantName" name="complainantName" value="${escapeHtml(form.complainantName)}" autocomplete="name" ${invalidAttrs(errors, "complainantName")} />${fieldError(errors, "complainantName")}</div>
          <div class="form-field"><label for="phone">Phone number <span class="required">*</span></label><input id="phone" name="phone" value="${escapeHtml(form.phone)}" inputmode="tel" autocomplete="tel" placeholder="10–15 digits" ${invalidAttrs(errors, "phone")} />${fieldError(errors, "phone")}</div>
          <div class="form-field"><label for="category">Crime category <span class="required">*</span></label><select id="category" name="category" ${invalidAttrs(errors, "category")}>${categoryOptions(form.category).replace("All categories", "Choose a category")}</select>${fieldError(errors, "category")}</div>
          <div class="form-field"><label for="station">Police station <span class="required">*</span></label><select id="station" name="station" ${invalidAttrs(errors, "station")}>${stationOptions(state, form.station)}</select>${fieldError(errors, "station")}</div>
          <div class="form-field"><label for="incidentAt">Incident date and time <span class="required">*</span></label><input id="incidentAt" name="incidentAt" type="datetime-local" value="${escapeHtml(form.incidentAt)}" ${invalidAttrs(errors, "incidentAt")} />${fieldError(errors, "incidentAt")}</div>
          <div class="form-field"><label for="property">Property involved</label><input id="property" name="property" value="${escapeHtml(form.property)}" placeholder="Optional item, document, or asset" /></div>
          <div class="form-field full"><label for="description">Incident description <span class="required">*</span></label><textarea id="description" name="description" minlength="20" ${invalidAttrs(errors, "description")} placeholder="Describe what happened, where, and any immediately known facts.">${escapeHtml(form.description)}</textarea>${fieldError(errors, "description")}<p class="field-help">Minimum 20 characters. Avoid entering unnecessary sensitive information in this demonstrator.</p></div>
        </div>
        <div class="button-row form-actions"><button class="btn primary" type="submit">${icon("plus")} Register and issue acknowledgement</button><button class="btn ghost" type="button" data-clear-form="complaint">Clear form</button></div>
      </form>
    </article>
    <article class="card">
      <div class="card-header"><div><h3>Every complaint, accounted for</h3><p>A clear starting point for the citizen and the case team.</p></div>${icon("shield")}</div>
      <div class="banner info"><span>${icon("info")}</span><div><strong>What happens next?</strong><span>The app generates a case ID and acknowledgement, assigns an available demo officer where possible, and writes an audit event.</span></div></div>
      ${ui.lastAcknowledgement ? `<div class="accent-card"><div class="card-header"><div><h3>Complaint registered</h3><p>Provide this acknowledgement to the citizen.</p></div>${icon("check")}</div><span class="ack-label">Acknowledgement ID</span><strong class="ack-id">${escapeHtml(ui.lastAcknowledgement)}</strong><button class="btn small" type="button" data-route="citizen">Open citizen lookup ${icon("arrow")}</button></div>` : emptyState("Ready when you are", "Complete the complaint details. We’ll generate an acknowledgement here after registration.", "complaint")}
    </article>
  </div>
  <article class="card section-gap">
    <div class="card-header"><div><h3>Recent accessible complaints</h3><p>${cases.length} case records are available to ${escapeHtml(user.name)}.</p></div><button class="btn small" type="button" data-route="search">Advanced search</button></div>
    ${caseTable(cases.slice(0, 6), state)}
  </article>`;
}

export function renderInvestigations(state, user, ui) {
  const cases = visibleCasesForUser(state.cases, user);
  const selected = cases.find((record) => record.id === ui.selectedCaseId) ?? cases[0];
  if (!selected) {
    return `${pageHeader("Case workflow", "Investigation workspace", "Update assigned case work through a controlled, observable workflow.")}
      <article class="card">${emptyState("No cases available", "This profile has no accessible cases to investigate. Switch profile or register a complaint.", "investigation")}</article>`;
  }
  const errors = ui.errors.investigation;
  const form = ui.forms.investigation;
  const nextStages = allowedNextStages(selected.status);
  const currentIndex = CASE_STAGES.indexOf(selected.status);
  return `${pageHeader(
    "Case workflow",
    "Investigation workspace",
    "Advance a case one stage at a time, set the next follow-up, and record the reason for the change.",
  )}
  <div class="case-selector"><div class="form-field"><label for="investigation-case">Accessible case</label><select id="investigation-case">${caseOptions(cases, selected.id)}</select></div><button class="btn" type="button" data-route="search">${icon("search")} Find another case</button></div>
  <div class="grid form-layout">
    <article class="card">
      <div class="card-header"><div><h3>${escapeHtml(selected.id)}</h3><p>${escapeHtml(selected.category)} · ${escapeHtml(selected.station)}</p></div><span class="badge ${statusClass(selected.status)}">${escapeHtml(selected.status)}</span></div>
      <div class="case-summary">
        <div class="summary-item"><span>Complainant</span><strong>${escapeHtml(selected.complainantName)}</strong></div>
        <div class="summary-item"><span>Assigned to</span><strong>${escapeHtml(userName(state.users, selected.assigneeId))}</strong></div>
        <div class="summary-item"><span>Incident</span><strong>${formatDateTime(selected.incidentAt)}</strong></div>
        <div class="summary-item"><span>Follow-up</span><strong>${formatDate(selected.dueDate)}</strong></div>
      </div>
      <details class="case-details"><summary>Complaint details</summary><p>${escapeHtml(selected.description)}</p><dl><dt>Property</dt><dd>${escapeHtml(selected.property || "None recorded")}</dd><dt>Accused / suspect</dt><dd>${escapeHtml(selected.accused.join(", ") || "None recorded")}</dd></dl></details>
      <div class="fieldset-label">Investigation stage</div>
      <div class="stage-track" aria-label="Investigation stages">${CASE_STAGES.map((stage, index) => `<div class="stage ${index < currentIndex ? "complete" : index === currentIndex ? "current" : ""}">${escapeHtml(stage)}</div>`).join("")}</div>
      <form id="investigation-form" novalidate>
        <input type="hidden" name="caseId" value="${escapeHtml(selected.id)}" />
        <div class="form-grid">
          <div class="form-field"><label for="status">Next stage <span class="required">*</span></label><select id="status" name="status" ${invalidAttrs(errors, "status")} ${nextStages.length ? "" : "disabled"}><option value="">Choose next stage</option>${nextStages.map((stage) => `<option value="${stage}" ${form.status === stage ? "selected" : ""}>${stage}</option>`).join("")}</select>${fieldError(errors, "status")}</div>
          <div class="form-field"><label for="dueDate">Next follow-up date</label><input id="dueDate" name="dueDate" type="date" value="${escapeHtml(form.dueDate ?? selected.dueDate)}" ${invalidAttrs(errors, "dueDate")} />${fieldError(errors, "dueDate")}</div>
          <div class="form-field full"><label for="note">Investigation note <span class="required">*</span></label><textarea id="note" name="note" minlength="10" ${invalidAttrs(errors, "note")} placeholder="Explain the work completed and why the case can move forward.">${escapeHtml(form.note)}</textarea>${fieldError(errors, "note")}</div>
          <div class="form-field full"><label for="policeResponse">Citizen-facing response <span class="optional">Optional</span></label><textarea id="policeResponse" name="policeResponse" placeholder="A short update suitable for the citizen. Do not include internal investigation details.">${escapeHtml(form.policeResponse)}</textarea><p class="field-help">Shown in acknowledgement tracking. Leave blank to publish a standard status update.</p></div>
        </div>
        <div class="button-row form-actions"><button class="btn primary" type="submit" ${nextStages.length ? "" : "disabled"}>${icon("arrow")} Save workflow update</button>${!nextStages.length ? '<span class="result-count">The case has no automatic next stage.</span>' : ""}</div>
      </form>
    </article>
    <article class="card">
      <div class="card-header"><div><h3>Investigation history</h3><p>Notes are chronological and identify their author.</p></div><span class="badge info">${selected.notes.length} notes</span></div>
      ${selected.notes.length ? `<ol class="timeline">${[...selected.notes].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map((note) => `<li><strong>${escapeHtml(note.text)}</strong><span>${escapeHtml(userName(state.users, note.authorId))} · ${formatDateTime(note.createdAt)}</span></li>`).join("")}</ol>` : emptyState("No investigation notes", "The first workflow update will create the initial note.", "investigation")}
    </article>
  </div>`;
}

export function renderProsecution(state, user, ui) {
  const cases = visibleCasesForUser(state.cases, user);
  const selected = cases.find((record) => record.id === ui.selectedCourtCaseId) ?? cases[0];
  if (!selected) return `${pageHeader("Court coordination", "Court interactions", "Record court-facing case activity.")}<article class="card">${emptyState("No cases available", "This profile has no accessible case for a court entry.", "court")}</article>`;
  const entries = state.courtInteractions
    .filter((entry) => entry.caseId === selected.id)
    .sort((a, b) => new Date(b.hearingDate) - new Date(a.hearingDate));
  const form = ui.forms.court;
  const errors = ui.errors.court;
  return `${pageHeader("Court coordination", "Court interactions", "Record hearings, outcomes, and the next court date against an accessible case.")}
  <div class="case-selector"><div class="form-field"><label for="court-case">Accessible case</label><select id="court-case">${caseOptions(cases, selected.id)}</select></div><span class="badge ${statusClass(selected.status)}">${escapeHtml(selected.status)}</span></div>
  <div class="grid two">
    <article class="card">
      <div class="card-header"><div><h3>New court entry</h3><p>${escapeHtml(selected.id)} · Incident ${formatDate(selected.incidentAt)}</p></div>${icon("court")}</div>
      <form id="court-form" novalidate><input type="hidden" name="caseId" value="${escapeHtml(selected.id)}" />
        <div class="form-grid">
          <div class="form-field full"><label for="court">Court name <span class="required">*</span></label><input id="court" name="court" value="${escapeHtml(form.court)}" ${invalidAttrs(errors, "court")} placeholder="e.g. District Court 2" />${fieldError(errors, "court")}</div>
          <div class="form-field"><label for="hearingDate">Hearing date <span class="required">*</span></label><input id="hearingDate" name="hearingDate" type="date" value="${escapeHtml(form.hearingDate)}" ${invalidAttrs(errors, "hearingDate")} />${fieldError(errors, "hearingDate")}</div>
          <div class="form-field"><label for="nextHearingDate">Next hearing</label><input id="nextHearingDate" name="nextHearingDate" type="date" value="${escapeHtml(form.nextHearingDate)}" ${invalidAttrs(errors, "nextHearingDate")} />${fieldError(errors, "nextHearingDate")}</div>
          <div class="form-field full"><label for="outcome">Outcome / action <span class="required">*</span></label><textarea id="outcome" name="outcome" ${invalidAttrs(errors, "outcome")} placeholder="Record the court direction, outcome, or action required.">${escapeHtml(form.outcome)}</textarea>${fieldError(errors, "outcome")}</div>
        </div>
        <div class="button-row form-actions"><button class="btn primary" type="submit">${icon("plus")} Record court interaction</button><button class="btn ghost" type="button" data-clear-form="court">Clear form</button></div>
      </form>
    </article>
    <article class="card">
      <div class="card-header"><div><h3>Interaction history</h3><p>Newest hearing first.</p></div><span class="badge info">${entries.length} entries</span></div>
      ${entries.length ? `<ol class="timeline">${entries.map((entry) => `<li><strong>${escapeHtml(entry.court)} · ${formatDate(entry.hearingDate)}</strong><span>${escapeHtml(entry.outcome)}</span><span>Next hearing: ${formatDate(entry.nextHearingDate)} · Recorded by ${escapeHtml(userName(state.users, entry.createdBy))}</span></li>`).join("")}</ol>` : emptyState("No court interactions", "Record the first hearing outcome for this case.", "court")}
    </article>
  </div>`;
}

export function renderSearch(state, user, ui) {
  const filters = ui.searchDraft;
  const cases = searchCases(state.cases, user, ui.searchFilters);
  const accused = accusedResultsFromCases(cases);
  const advancedActive = filters.category || filters.person || filters.property || filters.status;
  return `${pageHeader("Find the right record", "Search cases", "Search by case, person, or property. Results include only records available to your profile.")}
  <article class="card">
    <form id="search-form">
      <div class="search-bar">${icon("search")}<label class="sr-only" for="query">Quick search</label><input class="search-input" id="query" name="query" value="${escapeHtml(filters.query)}" placeholder="Search case ID, acknowledgement, person, crime, station, or property" /></div>
      <details ${advancedActive ? "open" : ""} class="advanced-search"><summary class="btn small">Advanced criteria</summary>
        <div class="filter-panel"><div class="form-grid">
          <div class="form-field"><label for="search-category">Category</label><select id="search-category" name="category">${categoryOptions(filters.category)}</select></div>
          <div class="form-field"><label for="search-status">Status</label><select id="search-status" name="status"><option value="">All statuses</option>${CASE_STAGES.map((stage) => `<option value="${stage}" ${stage === filters.status ? "selected" : ""}>${stage}</option>`).join("")}</select></div>
          <div class="form-field"><label for="person">Person</label><input id="person" name="person" value="${escapeHtml(filters.person)}" placeholder="Complainant or accused" /></div>
          <div class="form-field"><label for="search-property">Property</label><input id="search-property" name="property" value="${escapeHtml(filters.property)}" placeholder="Item, asset, or document" /></div>
        </div></div>
      </details>
      <div class="button-row form-actions"><button class="btn primary" type="submit">${icon("search")} Search accessible cases</button><button class="btn ghost" type="button" data-clear-search>Clear criteria</button></div>
    </form>
  </article>
  <article class="card section-gap">
    <div class="card-header"><div><h3>Search results</h3><p class="result-count">${cases.length} accessible case${cases.length === 1 ? "" : "s"} matched. Restricted records are excluded before counting.</p></div><div class="segmented" aria-label="Result view"><button class="segment ${ui.searchMode === "cases" ? "active" : ""}" data-search-mode="cases" type="button">Cases</button><button class="segment ${ui.searchMode === "accused" ? "active" : ""}" data-search-mode="accused" type="button">Accused</button></div></div>
    ${ui.searchMode === "cases" ? caseTable(cases, state) : accused.length ? `<div class="table-wrap"><table><thead><tr><th>Accused / suspect</th><th>Case</th><th>Category</th><th>Status</th><th>Station</th></tr></thead><tbody>${accused.map((result) => `<tr><td class="table-primary">${escapeHtml(result.name)}</td><td><button class="btn small" data-open-case="${escapeHtml(result.caseId)}" type="button">${escapeHtml(result.caseId)}</button></td><td>${escapeHtml(result.category)}</td><td><span class="badge ${statusClass(result.status)}">${escapeHtml(result.status)}</span></td><td>${escapeHtml(result.station)}</td></tr>`).join("")}</tbody></table></div>` : emptyState("No accused results", "The matched accessible cases contain no accused or suspect names.", "user")}
  </article>`;
}

export function renderCitizen(state, user, ui) {
  const record = ui.citizenResult;
  const form = ui.forms.citizen;
  return `<div class="citizen-shell">
    <section class="citizen-hero"><div class="eyebrow">${icon("citizen")} Citizen services</div><h1>A clear view of your complaint.</h1><p>Track your acknowledgement and read the latest police response. Enter your reference and the last four digits of your recorded phone number to get started.</p><span class="hero-caption">${icon("shield")} Only the matching complaint status is displayed</span></section>
    <article class="card lookup-card">
      <div class="card-header"><div><h3>Track an acknowledgement</h3><p>Both values must match the same complaint.</p></div>${icon("shield")}</div>
      ${ui.citizenError ? `<div class="banner error citizen-error" tabindex="-1" role="alert"><span>${icon("alert")}</span><div><strong>We could not verify this acknowledgement</strong><span>${escapeHtml(ui.citizenError)}</span></div></div>` : ""}
      <form id="citizen-form" novalidate><div class="form-grid"><div class="form-field"><label for="acknowledgementId">Acknowledgement ID</label><input id="acknowledgementId" name="acknowledgementId" value="${escapeHtml(form.acknowledgementId)}" placeholder="ACK-260901-1042" autocomplete="off" /></div><div class="form-field"><label for="phoneSuffix">Phone last 4 digits</label><input id="phoneSuffix" name="phoneSuffix" value="${escapeHtml(form.phoneSuffix)}" maxlength="4" inputmode="numeric" placeholder="1042" autocomplete="off" /></div></div><div class="button-row form-actions"><button class="btn primary" type="submit">${icon("search")} Track acknowledgement</button><button class="btn ghost" type="button" data-demo-citizen>Use demo details</button></div></form>
      ${record ? `<section class="status-panel" tabindex="-1" aria-label="Acknowledgement status"><div><span class="badge ${statusClass(record.status)}">${escapeHtml(record.status)}</span><h3>${escapeHtml(record.acknowledgementId)}</h3><p>${escapeHtml(record.policeResponse)}</p><p class="status-meta">Registered at ${escapeHtml(record.station)} · ${formatDate(record.createdAt)}</p></div><div>${icon("check", "nav-icon")}</div></section>` : ""}
    </article>
    <div class="banner info demo-lookup-help"><span>${icon("info")}</span><div><strong>Demonstration details</strong><span>Use ACK-260901-1042 with phone suffix 1042. The current staff profile (${escapeHtml(user.name)}) does not affect this privacy-limited citizen lookup.</span></div></div>
  </div>`;
}

export function renderConfiguration(state, user, ui) {
  const isAdmin = user.role === "Administrator";
  if (!isAdmin) {
    return `${pageHeader("Workspace administration", "Acts & sections", "Manage the state-specific act and section reference list.")}
      <div class="banner error"><span>${icon("shield")}</span><div><strong>Administrator access required</strong><span>Switch to the Mira Shah demo profile to manage configuration. No records were changed.</span></div></div>
      <article class="card">${emptyState("Configuration is restricted", "Only the administrator profile can create, edit, or soft-delete act and section records.", "settings")}</article>`;
  }
  const active = state.actSections.filter((record) => record.active);
  const inactive = state.actSections.filter((record) => !record.active);
  const form = ui.forms.act;
  const errors = ui.errors.act;
  return `${pageHeader("Workspace administration", "Acts & sections", "Maintain the state-specific reference list. Changes are recorded in the audit trail.")}
  <div class="grid two">
    <article class="card">
      <div class="card-header"><div><h3>${ui.editingActId ? "Edit configuration" : "Add act and section"}</h3><p>Active act and section pairs must be unique.</p></div><span class="badge info">Administrator</span></div>
      <form id="act-form" novalidate><input type="hidden" name="editingId" value="${escapeHtml(ui.editingActId)}" />
        <div class="form-grid"><div class="form-field"><label for="actName">Act name <span class="required">*</span></label><input id="actName" name="actName" value="${escapeHtml(form.actName)}" ${invalidAttrs(errors, "actName")} />${fieldError(errors, "actName")}</div><div class="form-field"><label for="sectionCode">Section code <span class="required">*</span></label><input id="sectionCode" name="sectionCode" value="${escapeHtml(form.sectionCode)}" ${invalidAttrs(errors, "sectionCode")} />${fieldError(errors, "sectionCode")}</div><div class="form-field full"><label for="actDescription">Description <span class="required">*</span></label><textarea id="actDescription" name="description" ${invalidAttrs(errors, "description")}>${escapeHtml(form.description)}</textarea>${fieldError(errors, "description")}</div></div>
        <div class="button-row form-actions"><button class="btn primary" type="submit">${icon(ui.editingActId ? "edit" : "plus")} ${ui.editingActId ? "Save changes" : "Create configuration"}</button>${ui.editingActId ? '<button class="btn ghost" type="button" data-cancel-act-edit>Cancel edit</button>' : ""}</div>
      </form>
    </article>
    <article class="card">
      <div class="card-header"><div><h3>Soft-delete policy</h3><p>Deleting removes a record from active selection without erasing its history.</p></div>${icon("audit")}</div>
      <div class="banner info"><span>${icon("info")}</span><div><strong>Audit-safe configuration</strong><span>Create, edit, and soft-delete actions automatically record the actor and timestamp.</span></div></div>
      <ul class="list"><li class="list-item"><div><strong>${active.length} active records</strong><span>Available for current configuration use</span></div><span class="badge success">Active</span></li><li class="list-item"><div><strong>${inactive.length} inactive records</strong><span>Retained for history and inspection</span></div><span class="badge neutral">Inactive</span></li></ul>
    </article>
  </div>
  <article class="card section-gap">
    <div class="card-header"><div><h3>Active configuration</h3><p>Only active records can be edited or soft-deleted.</p></div><span class="badge success">${active.length} active</span></div>
    ${active.length ? `<div class="table-wrap"><table><thead><tr><th>Act</th><th>Section</th><th>Description</th><th>Updated</th><th>Actions</th></tr></thead><tbody>${active.map((record) => `<tr><td class="table-primary">${escapeHtml(record.actName)}</td><td>${escapeHtml(record.sectionCode)}</td><td>${escapeHtml(record.description)}</td><td>${formatDate(record.updatedAt)}</td><td><div class="button-row"><button class="btn small" type="button" data-edit-act="${escapeHtml(record.id)}">${icon("edit")} Edit</button><button class="btn small danger" type="button" data-delete-act="${escapeHtml(record.id)}">${icon("trash")} Delete</button></div></td></tr>`).join("")}</tbody></table></div>` : emptyState("No active configuration", "Create an act and section record to begin.", "settings")}
  </article>
  ${inactive.length ? `<article class="card section-gap"><div class="card-header"><div><h3>Inactive records</h3><p>Read-only records retained after soft deletion.</p></div><span class="badge neutral">${inactive.length}</span></div><div class="table-wrap"><table><thead><tr><th>Act</th><th>Section</th><th>Description</th><th>Status</th></tr></thead><tbody>${inactive.map((record) => `<tr><td>${escapeHtml(record.actName)}</td><td>${escapeHtml(record.sectionCode)}</td><td>${escapeHtml(record.description)}</td><td><span class="badge neutral">Inactive</span></td></tr>`).join("")}</tbody></table></div></article>` : ""}`;
}

export function renderAudit(state, user, ui) {
  const allAllowed = user.role === "Administrator";
  const filters = ui.auditFilters;
  const events = state.auditEvents
    .filter((event) => allAllowed || event.actorId === user.id)
    .filter((event) => !filters.action || event.action === filters.action)
    .filter((event) => !filters.entityType || event.entityType === filters.entityType)
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  const entityTypes = [...new Set(state.auditEvents.filter((event) => allAllowed || event.actorId === user.id).map((event) => event.entityType))].sort();
  return `${pageHeader("Accountability, built in", "Audit trail", "A read-only history of case access and changes, with the person and time behind each action.")}
  <div class="banner info"><span>${icon("shield")}</span><div><strong>${allAllowed ? "Full administrator audit view" : "Personal audit view"}</strong><span>${allAllowed ? "All case, court, configuration, and denied-access events are visible." : "Only events initiated by this profile are visible. Switch to the administrator profile for the full trail."}</span></div></div>
  <article class="card">
    <form id="audit-filter-form"><div class="form-grid"><div class="form-field"><label for="audit-action">Action</label><select id="audit-action" name="action"><option value="">All actions</option>${["CREATE", "READ", "UPDATE", "DELETE", "DENIED", "RESET"].map((action) => `<option value="${action}" ${action === filters.action ? "selected" : ""}>${action}</option>`).join("")}</select></div><div class="form-field"><label for="audit-entity">Entity</label><select id="audit-entity" name="entityType"><option value="">All entities</option>${entityTypes.map((type) => `<option value="${escapeHtml(type)}" ${type === filters.entityType ? "selected" : ""}>${escapeHtml(type)}</option>`).join("")}</select></div></div><div class="button-row form-actions"><button class="btn primary" type="submit">Apply filters</button><button class="btn ghost" type="button" data-clear-audit>Clear</button></div></form>
  </article>
  <article class="card section-gap">
    <div class="card-header"><div><h3>Recorded events</h3><p>${events.length} event${events.length === 1 ? "" : "s"} available under this inspection policy.</p></div><span class="badge info">Read only</span></div>
    ${events.length ? `<div class="table-wrap"><table><thead><tr><th>Timestamp</th><th>Action</th><th>Entity</th><th>Actor</th><th>Summary</th></tr></thead><tbody>${events.map((event) => `<tr><td><span class="table-primary">${formatDateTime(event.timestamp)}</span><span class="table-secondary">${escapeHtml(event.id)}</span></td><td><span class="badge ${statusClass(event.action)}">${escapeHtml(event.action)}</span></td><td><span class="table-primary">${escapeHtml(event.entityType)}</span><span class="table-secondary">${escapeHtml(event.entityId)}</span></td><td>${escapeHtml(userName(state.users, event.actorId))}</td><td class="audit-summary">${escapeHtml(event.summary)}</td></tr>`).join("")}</tbody></table></div>` : emptyState("No audit events match", "Clear a filter to inspect more events.", "audit")}
  </article>`;
}
