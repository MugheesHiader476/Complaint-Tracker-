import { canAccessCase, searchCases, visibleCasesForUser } from "./domain.js";
import { store, ValidationError } from "./store.js";
import { escapeHtml, icon, initials } from "./ui.js";
import { confirmAction, dismissToast, notify, withPendingButton } from "./feedback.js";
import { renderAudit, renderComplaints, renderConfiguration, renderCitizen, renderDashboard, renderInvestigations, renderProsecution, renderSearch } from "./views.js";

const root = document.querySelector("#app");
const routes = {
  dashboard: { label: "Overview", icon: "dashboard", group: "Workspace", render: renderDashboard },
  complaints: { label: "Complaints", icon: "complaint", group: "Workspace", render: renderComplaints },
  investigations: { label: "Investigations", icon: "investigation", group: "Workspace", render: renderInvestigations },
  prosecution: { label: "Court interactions", icon: "court", group: "Workspace", render: renderProsecution },
  search: { label: "Search cases", icon: "search", group: "Workspace", render: renderSearch },
  citizen: { label: "Citizen services", icon: "citizen", group: "Services & administration", render: renderCitizen },
  configuration: { label: "Acts & sections", icon: "settings", group: "Services & administration", render: renderConfiguration },
  audit: { label: "Audit trail", icon: "audit", group: "Services & administration", render: renderAudit },
};
const blankForms = () => ({
  complaint: { complainantName: "", phone: "", category: "", station: "", incidentAt: "", property: "", description: "" },
  investigation: { status: "", dueDate: undefined, note: "", policeResponse: "" },
  court: { court: "", hearingDate: "", nextHearingDate: "", outcome: "" },
  citizen: { acknowledgementId: "", phoneSuffix: "" },
  act: { actName: "", sectionCode: "", description: "" },
});
const emptySearch = () => ({ query: "", category: "", person: "", property: "", status: "" });
const formKeys = { "complaint-form": "complaint", "investigation-form": "investigation", "court-form": "court", "citizen-form": "citizen", "act-form": "act" };
const ui = {
  route: routes[location.hash.slice(1)] ? location.hash.slice(1) : "dashboard",
  currentUserId: "u-inspector", selectedCaseId: null, selectedCourtCaseId: null,
  editingActId: null, lastAcknowledgement: "", citizenResult: null, citizenError: "",
  searchMode: "cases", searchFilters: emptySearch(), searchDraft: emptySearch(),
  auditFilters: { action: "", entityType: "" },
  errors: { complaint: {}, investigation: {}, court: {}, act: {} }, forms: blankForms(),
};
const caseDrafts = { investigation: new Map(), court: new Map() };
const currentUser = (state) => state.users.find((user) => user.id === ui.currentUserId) ?? state.users[0];
const valuesOf = (form) => Object.fromEntries(new FormData(form).entries());
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function navigation() {
  return ["Workspace", "Services & administration"].map((group) => `
    <div class="nav-label">${group}</div><ul class="nav-list">${Object.entries(routes)
      .filter(([, route]) => route.group === group)
      .map(([key, route]) => `<li><a class="nav-link" href="#${key}" data-route="${key}" ${ui.route === key ? 'aria-current="page"' : ""}>
        ${icon(route.icon, "nav-icon")}<span>${route.label}</span>${ui.route === key ? icon("chevron", "nav-end") : ""}</a></li>`).join("")}</ul>`).join("");
}

function selectAvailableCases(state, user) {
  const cases = visibleCasesForUser(state.cases, user);
  if (!cases.some((record) => record.id === ui.selectedCaseId)) ui.selectedCaseId = cases[0]?.id ?? null;
  if (!cases.some((record) => record.id === ui.selectedCourtCaseId)) ui.selectedCourtCaseId = cases[0]?.id ?? null;
}

function auditView(state, user) {
  let ids = [];
  const cases = visibleCasesForUser(state.cases, user).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  if (ui.route === "dashboard") ids = cases.slice(0, 4).map((record) => record.id);
  if (ui.route === "complaints") ids = cases.slice(0, 6).map((record) => record.id);
  if (ui.route === "search") ids = searchCases(state.cases, user, ui.searchFilters).map((record) => record.id);
  if (ui.route === "investigations" && ui.selectedCaseId) ids = [ui.selectedCaseId];
  if (ui.route === "prosecution" && ui.selectedCourtCaseId) ids = [ui.selectedCourtCaseId];
  if (ids.length) store.logReads(ids, user, routes[ui.route].label, ui.route === "prosecution");
  if (ui.route === "configuration" && user.role === "Administrator") store.logConfigurationReads(user);
}

function render({ audit = false, animate = false } = {}) {
  try {
    const state = store.getState();
    const user = currentUser(state);
    selectAvailableCases(state, user);
    if (audit) auditView(state, user);
    const route = routes[ui.route];
    document.title = `${route.label} · CCTNS`;
    root.innerHTML = `<div class="app-shell">
      <aside class="sidebar" id="sidebar" aria-label="Primary navigation">
        <a class="brand" href="#dashboard" data-route="dashboard" aria-label="CCTNS overview"><span class="brand-mark">${icon("shield")}</span><div><strong>CCTNS<span class="brand-dot">.</span></strong><span>Case operations</span></div></a>
        <button class="icon-button sidebar-close" type="button" data-close-menu aria-label="Close navigation">${icon("close")}</button>
        <div class="workspace-label"><span class="workspace-dot"></span> Operations workspace</div>
        <nav>${navigation()}</nav>
        <div class="sidebar-footer"><div class="demo-caption">${icon("shield")} <span>Demo workspace</span></div><p>Fictional records for evaluation.</p>
          ${user.role === "Administrator" ? `<button class="btn small ghost reset-button" type="button" data-reset-demo>${icon("reset")} Reset demo records</button>` : ""}
        </div>
      </aside>
      <button class="mobile-backdrop" type="button" data-close-menu aria-label="Close navigation" tabindex="-1"></button>
      <div class="main-column">
        <header class="topbar"><div class="topbar-title">
          <button class="icon-button menu-toggle" type="button" data-toggle-menu aria-label="Open navigation" aria-expanded="false" aria-controls="sidebar">${icon("menu")}</button>
          <div class="breadcrumb"><span>Workspace</span>${icon("chevron")}<strong>${route.label}</strong></div>
        </div>
        <div class="profile-control"><span class="avatar" aria-hidden="true">${initials(user.name)}</span><div class="profile-fields"><label for="profile-select">${escapeHtml(user.role)} <span>· Switch profile</span></label><select class="profile-select" id="profile-select">${state.users.map((profile) => `<option value="${profile.id}" ${profile.id === user.id ? "selected" : ""}>${escapeHtml(profile.name)}</option>`).join("")}</select></div></div></header>
        <main class="content ${animate ? "page-enter" : ""}" id="main-content" tabindex="-1">${route.render(state, user, ui)}</main>
        <footer class="content-footer"><span>CCTNS · Case operations</span><button type="button" class="text-button" data-refresh>${icon("reset")} Reload saved data</button></footer>
      </div>
    </div>`;
    enhanceAccessibility();
    syncMobileNavigation();
  } catch (error) {
    if (!root.querySelector(".app-shell")) {
      root.innerHTML = `<main class="boot-error"><span class="brand-mark">${icon("shield")}</span><h1>Workspace unavailable</h1><p>${escapeHtml(error.message)}</p><button class="btn primary" type="button" data-retry>Try again</button></main>`;
    }
    notify("error", "Unable to open workspace", error.message);
  }
}

function enhanceAccessibility() {
  document.querySelectorAll(".table-wrap").forEach((region) => {
    region.tabIndex = 0;
    region.setAttribute("role", "region");
    region.setAttribute("aria-label", region.closest(".card")?.querySelector("h3")?.textContent || "Records");
  });
  document.querySelectorAll("th").forEach((header) => header.setAttribute("scope", "col"));
  document.querySelectorAll(".form-field").forEach((field) => {
    const control = field.querySelector("input, select, textarea");
    if (!control) return;
    if (field.querySelector(".required")) control.setAttribute("aria-required", "true");
    const messages = [...field.querySelectorAll(".field-help, .field-error")];
    messages.forEach((message, i) => { message.id = `${control.id}-message-${i}`; });
    if (messages.length) control.setAttribute("aria-describedby", messages.map((message) => message.id).join(" "));
  });
  document.querySelector("#main-content h1")?.setAttribute("tabindex", "-1");
  document.querySelectorAll(".segment").forEach((button) => button.setAttribute("aria-pressed", String(button.classList.contains("active"))));
}

function setRoute(route, historyMode = "push") {
  if (!routes[route]) route = "dashboard";
  closeNavigation(false);
  ui.route = route;
  if (location.hash !== `#${route}`) history[`${historyMode}State`](null, "", `#${route}`);
  dismissToast();
  render({ audit: true, animate: true });
  window.scrollTo({ top: 0, behavior: reducedMotion() ? "instant" : "smooth" });
  document.querySelector("#main-content h1")?.focus({ preventScroll: true });
}

const mobile = window.matchMedia("(max-width: 900px)");
function syncMobileNavigation() {
  const sidebar = document.querySelector("#sidebar");
  if (sidebar) sidebar.inert = mobile.matches && !sidebar.classList.contains("open");
}
function closeNavigation(restoreFocus = true) {
  document.querySelector("#sidebar")?.classList.remove("open");
  document.querySelector(".mobile-backdrop")?.classList.remove("open");
  document.querySelector(".main-column")?.removeAttribute("inert");
  document.querySelector("[data-toggle-menu]")?.setAttribute("aria-expanded", "false");
  document.body.classList.remove("menu-open");
  syncMobileNavigation();
  if (restoreFocus) document.querySelector("[data-toggle-menu]")?.focus();
}
function openNavigation() {
  const sidebar = document.querySelector("#sidebar");
  sidebar.inert = false; sidebar.classList.add("open");
  document.querySelector(".mobile-backdrop")?.classList.add("open");
  document.querySelector("[data-toggle-menu]")?.setAttribute("aria-expanded", "true");
  document.body.classList.add("menu-open");
  document.querySelector(".main-column")?.setAttribute("inert", "");
  // Chromium applies `inert` changes during style recalc, so force a flush
  // first — otherwise the sidebar is still flagged inert and focus() is
  // silently ignored, leaving focus stranded on <body>.
  void sidebar.offsetWidth;
  sidebar.querySelector('[aria-current="page"]')?.focus();
}
mobile.addEventListener("change", () => closeNavigation(false));
function showToast(type, title, message) { render(); notify(type, title, message); }

function submitForm(form) {
  const state = store.getState();
  const user = currentUser(state);
  const input = valuesOf(form);
  const key = formKeys[form.id];
  if (key) ui.forms[key] = { ...input };
  switch (form.id) {
    case "complaint-form": {
      const record = store.createComplaint(input, user);
      ui.lastAcknowledgement = record.acknowledgementId; ui.selectedCaseId = record.id;
      ui.forms.investigation = blankForms().investigation; ui.errors.investigation = {};
      ui.forms.complaint = blankForms().complaint; ui.errors.complaint = {};
      showToast("success", "Complaint registered", `Acknowledgement ${record.acknowledgementId} is ready to share.`);
      break;
    }
    case "investigation-form": {
      store.updateInvestigation(input.caseId, input, user);
      ui.forms.investigation = blankForms().investigation; caseDrafts.investigation.delete(input.caseId); ui.errors.investigation = {};
      showToast("success", "Investigation updated", `Case moved to ${input.status.toLowerCase()}. Your note and citizen update have been saved.`);
      break;
    }
    case "court-form":
      store.createCourtInteraction(input.caseId, input, user);
      ui.forms.court = blankForms().court; caseDrafts.court.delete(input.caseId); ui.errors.court = {};
      showToast("success", "Court interaction recorded", "The hearing outcome is now in this case’s history.");
      break;
    case "act-form": {
      const editing = Boolean(ui.editingActId);
      store.saveActSection(input, user, ui.editingActId);
      ui.forms.act = blankForms().act; ui.errors.act = {}; ui.editingActId = null;
      showToast("success", editing ? "Configuration updated" : "Configuration created", "The act and section record has been saved.");
      break;
    }
    case "search-form":
      ui.searchFilters = { ...emptySearch(), ...input }; ui.searchDraft = { ...ui.searchFilters };
      render({ audit: true });
      break;
    case "citizen-form": {
      ui.citizenResult = store.lookupAcknowledgement(input.acknowledgementId, input.phoneSuffix);
      ui.citizenError = ui.citizenResult ? "" : "Check the acknowledgement ID and enter exactly the last four digits of the recorded phone number, then try again.";
      render(); document.querySelector(".status-panel, .citizen-error")?.focus();
      break;
    }
    case "audit-filter-form": ui.auditFilters = input; render(); break;
    default: break;
  }
}

root.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  await withPendingButton(form, () => {
    try { submitForm(form); }
    catch (error) {
      const key = formKeys[form.id];
      if (key && error instanceof ValidationError) {
        ui.errors[key] = error.errors; render();
        document.querySelector('[aria-invalid="true"]')?.focus();
      }
      notify("error", error instanceof ValidationError ? "Please review your entries" : "Changes were not saved", error.message);
    }
  });
});

function rememberDraft(target) {
  const form = target.closest("form");
  if (!form) return;
  const key = formKeys[form.id];
  if (key) ui.forms[key] = { ...ui.forms[key], ...valuesOf(form) };
  if (form.id === "search-form") ui.searchDraft = valuesOf(form);
  if (key === "citizen" && ui.citizenResult) { ui.citizenResult = null; document.querySelector(".status-panel")?.remove(); }
  if (key === "investigation") caseDrafts.investigation.set(ui.selectedCaseId, { ...ui.forms.investigation });
  if (key === "court") caseDrafts.court.set(ui.selectedCourtCaseId, { ...ui.forms.court });
}
root.addEventListener("input", (event) => rememberDraft(event.target));
root.addEventListener("change", (event) => {
  const target = event.target;
  rememberDraft(target);
  if (target.id === "profile-select") {
    ui.currentUserId = target.value; ui.selectedCaseId = null; ui.selectedCourtCaseId = null; ui.editingActId = null;
    ui.forms = blankForms(); ui.errors = { complaint: {}, investigation: {}, court: {}, act: {} };
    caseDrafts.investigation.clear(); caseDrafts.court.clear();
    ui.searchFilters = emptySearch(); ui.searchDraft = emptySearch(); ui.searchMode = "cases";
    ui.auditFilters = { action: "", entityType: "" };
    ui.lastAcknowledgement = ""; ui.citizenResult = null; ui.citizenError = "";
    setRoute("dashboard");
  } else if (["investigation-case", "court-case"].includes(target.id)) {
    const key = target.id === "court-case" ? "court" : "investigation";
    ui[key === "court" ? "selectedCourtCaseId" : "selectedCaseId"] = target.value;
    ui.forms[key] = caseDrafts[key].get(target.value) ?? blankForms()[key]; ui.errors[key] = {};
    render({ audit: true });
  }
});

function clearAct() { ui.editingActId = null; ui.forms.act = blankForms().act; ui.errors.act = {}; }

function handleClick(control) {
  if (control.dataset.route) { setRoute(control.dataset.route); return; }
  if (control.hasAttribute("data-toggle-menu")) { openNavigation(); return; }
  if (control.hasAttribute("data-close-menu")) { closeNavigation(); return; }
  if (control.hasAttribute("data-retry")) { store.reload(); render({ audit: true }); return; }
  if (control.hasAttribute("data-refresh")) { store.reload(); render({ audit: true }); notify("success", "Saved data reloaded", "Your draft entries have been kept in this tab."); return; }
  const state = store.getState();
  const user = currentUser(state);
  if (control.dataset.openCase) {
    const id = control.dataset.openCase;
    if (!canAccessCase(user, state.cases.find((record) => record.id === id))) {
      store.logDeniedAccess(id, user); throw new Error("You do not have access to this case. Choose an accessible case.");
    }
    ui.selectedCaseId = id; ui.forms.investigation = caseDrafts.investigation.get(id) ?? blankForms().investigation; ui.errors.investigation = {};
    setRoute("investigations");
  } else if (control.dataset.searchMode) {
    ui.searchMode = control.dataset.searchMode; render(); document.querySelector(`[data-search-mode="${ui.searchMode}"]`)?.focus();
  } else if (control.hasAttribute("data-clear-search")) {
    ui.searchFilters = emptySearch(); ui.searchDraft = emptySearch(); render({ audit: true });
  } else if (control.hasAttribute("data-clear-audit")) {
    ui.auditFilters = { action: "", entityType: "" }; render();
  } else if (control.dataset.clearForm) {
    const key = control.dataset.clearForm; ui.forms[key] = blankForms()[key]; ui.errors[key] = {};
    if (key === "court") caseDrafts.court.delete(ui.selectedCourtCaseId);
    render();
  } else if (control.hasAttribute("data-demo-citizen")) {
    ui.forms.citizen = { acknowledgementId: "ACK-260901-1042", phoneSuffix: "1042" }; ui.citizenError = ""; ui.citizenResult = null;
    render(); document.querySelector("#acknowledgementId")?.focus();
  } else if (control.dataset.editAct) {
    if (user.role !== "Administrator") throw new Error("Administrator access is required to edit configuration.");
    const record = state.actSections.find((item) => item.id === control.dataset.editAct && item.active);
    if (!record) throw new Error("This record is no longer active. Reload saved data to see the current list.");
    ui.editingActId = record.id; ui.forms.act = { actName: record.actName, sectionCode: record.sectionCode, description: record.description }; ui.errors.act = {};
    render(); document.querySelector("#actName")?.focus();
  } else if (control.hasAttribute("data-cancel-act-edit")) { clearAct(); render(); }
  else if (control.dataset.deleteAct) {
    if (user.role !== "Administrator") throw new Error("Administrator access is required to delete configuration.");
    const record = state.actSections.find((item) => item.id === control.dataset.deleteAct && item.active);
    if (!record) throw new Error("This record is no longer active. Reload saved data to see the current list.");
    confirmAction({ title: "Deactivate this section?", description: `${record.actName}, section ${record.sectionCode}, will leave the active list. The record and its audit history will be retained.`, confirmLabel: "Deactivate section", onConfirm: () => {
      store.softDeleteActSection(record.id, user);
      if (ui.editingActId === record.id) clearAct();
      showToast("success", "Section deactivated", "The record is retained under inactive sections with its audit history.");
    } });
  } else if (control.hasAttribute("data-reset-demo")) {
    confirmAction({ title: "Restore the demo records?", description: "Local case, court and configuration changes will be replaced by the original fictional records. Audit history is retained. This cannot be undone.", confirmLabel: "Restore demo records", onConfirm: () => {
      store.reset(user); ui.forms = blankForms(); ui.errors = { complaint: {}, investigation: {}, court: {}, act: {} };
      ui.searchFilters = emptySearch(); ui.searchDraft = emptySearch(); caseDrafts.investigation.clear(); caseDrafts.court.clear();
      ui.selectedCaseId = null; ui.selectedCourtCaseId = null; ui.lastAcknowledgement = ""; ui.citizenResult = null; ui.citizenError = ""; ui.editingActId = null;
      setRoute("dashboard"); notify("success", "Demo records restored", "The original fictional records are available. Audit history has been retained.");
    } });
  }
}

root.addEventListener("click", (event) => {
  const control = event.target.closest("button, a[data-route]");
  if (!control) return;
  if (control.matches("a") && (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) return;
  if (control.dataset.route) event.preventDefault();
  try { handleClick(control); }
  catch (error) { notify("error", "Unable to complete the action", error.message); }
});
document.querySelector(".skip-link").addEventListener("click", (event) => {
  event.preventDefault();
  document.querySelector("#main-content")?.focus();
});
window.addEventListener("keydown", (event) => {
  if (!document.querySelector("#sidebar.open")) return;
  if (event.key === "Escape") { closeNavigation(); return; }
  if (event.key === "Tab") {
    const focusable = [...document.querySelectorAll('#sidebar a, #sidebar button')].filter((node) => node.offsetParent !== null);
    if (event.shiftKey && document.activeElement === focusable[0]) { event.preventDefault(); focusable.at(-1)?.focus(); }
    else if (!event.shiftKey && document.activeElement === focusable.at(-1)) { event.preventDefault(); focusable[0]?.focus(); }
  }
});
window.addEventListener("hashchange", () => setRoute(location.hash.slice(1), "replace"));
window.addEventListener("storage", (event) => {
  if (event.key === "cctns-case-operations:v1" || event.key === null) notify("error", "Saved data changed in another tab", "Use Reload saved data below the page before saving. Your current draft has been kept.");
});
history.replaceState(null, "", `#${ui.route}`);
render({ audit: true, animate: true });
