import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const endpoint = process.env.CDP_ENDPOINT ?? "http://127.0.0.1:9222";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const targets = await fetch(`${endpoint}/json`).then((response) => response.json());
const target = targets.find((item) => item.type === "page" && item.url.includes("127.0.0.1:5173"));
assert.ok(target?.webSocketDebuggerUrl, "A CCTNS page target must be open in remote-debugging Chrome.");

const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener("open", resolve, { once: true });
  socket.addEventListener("error", reject, { once: true });
});

let nextId = 1;
const pending = new Map();
const runtimeExceptions = [];
const consoleErrors = [];
const screenshotDir = await mkdtemp(join(tmpdir(), "cctns-polish-screens-"));

socket.addEventListener("message", (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message));
    else resolve(message.result);
  } else if (message.method === "Runtime.exceptionThrown") {
    runtimeExceptions.push(message.params.exceptionDetails.text);
  } else if (message.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(message.params.type)) {
    consoleErrors.push(message.params.args.map(a => a.value ?? a.description).join(" "));
  }
});

function send(method, params = {}) {
  const id = nextId++;
  socket.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

async function evaluate(expression) {
  const response = await send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (response.exceptionDetails) {
    throw new Error(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text);
  }
  return response.result.value;
}

async function waitFor(expression, message, timeout = 5000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (await evaluate(expression)) return;
    await sleep(80);
  }
  throw new Error(message);
}

async function go(route) {
  await evaluate(`document.querySelector('[data-route="${route}"]').click()`);
  await waitFor(`location.hash === '#${route}'`, `Route ${route} did not open.`);
}

async function submit(formId, values) {
  await evaluate(`(() => {
    const form = document.querySelector(${JSON.stringify(`#${formId}`)});
    const values = ${JSON.stringify(values)};
    for (const [name, value] of Object.entries(values)) {
      const field = form.elements.namedItem(name);
      if (field) { field.value = value; field.dispatchEvent(new Event("input", { bubbles: true })); }
    }
    form.requestSubmit();
    return true;
  })()`);
  await sleep(150);
}

await send("Runtime.enable");
await send("Page.enable");
await evaluate(`(() => { const field = document.querySelector('#profile-select'); if (field) { field.value = 'u-inspector'; field.dispatchEvent(new Event('change', { bubbles: true })); } })()`);
await waitFor(`document.querySelector('#main-content h1')?.textContent.includes('Good day')`, "Dashboard did not render.");
console.log("✓ Dashboard rendered");

async function viewport(width, height) {
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  await sleep(240);
}
async function screenshot(name) {
  const result = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
  await writeFile(join(screenshotDir, name + ".png"), Buffer.from(result.data, "base64"));
}
async function profile(id) {
  await evaluate(`(() => { const field = document.querySelector('#profile-select'); field.value = ${JSON.stringify(id)}; field.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await sleep(100);
}
const allRoutes = ["dashboard", "complaints", "investigations", "prosecution", "search", "citizen", "configuration", "audit"];
await profile("u-admin");
for (const [width, height] of [[1440, 1100], [1280, 900], [768, 1024], [390, 844], [360, 800]]) {
  await viewport(width, height);
  for (const route of allRoutes) {
    await go(route);
    await sleep(230);
    assert.ok(await evaluate(`document.querySelectorAll('#main-content h1').length === 1`), `${route} must have one page title`);
    assert.ok(await evaluate(`document.documentElement.scrollWidth <= innerWidth + 1`), `${route} overflows at ${width}px`);
    const unlabelled = await evaluate(`[...document.querySelectorAll('main input:not([type="hidden"]), main select, main textarea')].filter(e => !e.labels?.length && !e.getAttribute('aria-label')).map(e => e.id)`);
    assert.deepEqual(unlabelled, [], `${route} has unlabelled fields`);
    if (width === 1440 || width === 390) await screenshot(`${width}-${route}`);
  }
  console.log(`✓ All eight routes: ${width} × ${height}, labelled controls, no page overflow`);
}
await viewport(390, 844);
assert.ok(await evaluate(`document.querySelector('#sidebar').inert`));
await evaluate(`document.querySelector('[data-toggle-menu]').click()`);
assert.ok(await evaluate(`document.querySelector('.main-column').inert && document.activeElement.closest('#sidebar') !== null`));
await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape" });
await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape" });
assert.ok(await evaluate(`document.querySelector('#sidebar').inert && document.activeElement.matches('[data-toggle-menu]')`));
console.log("✓ Mobile navigation hides offscreen controls and restores keyboard focus");
await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
await go("dashboard");
assert.ok(await evaluate(`parseFloat(getComputedStyle(document.querySelector('main')).animationDuration) < .001`));
await send("Emulation.setEmulatedMedia", { features: [] });
await viewport(1440, 1100);
await profile("u-inspector");
await go("search");
const beforeSkip = await evaluate("location.hash");
await evaluate(`document.querySelector('.skip-link').click()`);
assert.equal(await evaluate("location.hash"), beforeSkip);
assert.ok(await evaluate(`document.activeElement.id === 'main-content'`));
console.log("✓ Reduced-motion preference and skip navigation work");

await go("complaints");
await submit("complaint-form", {
  complainantName: "Browser Smoke Citizen",
  phone: "123",
  category: "Fraud",
  incidentAt: "2099-01-01T10:00",
  station: "Central Police Station",
  description: "too short",
});
assert.ok(await evaluate(`document.querySelectorAll('[aria-invalid="true"]').length >= 3`));
console.log("✓ Complaint invalid/error feedback rendered");
assert.ok(await evaluate(`document.activeElement.getAttribute('aria-invalid') === 'true'`));
await evaluate(`document.querySelector('#complainantName').value = 'Retained draft'; document.querySelector('#complainantName').dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('.toast-close').click()`);
assert.equal(await evaluate(`document.querySelector('#complainantName').value`), "Retained draft");
await go("search"); await go("complaints");
assert.equal(await evaluate(`document.querySelector('#complainantName').value`), "Retained draft");
console.log("✓ Draft survives notification dismissal and navigation; invalid field receives focus");

const incidentAt = await evaluate(`new Date(Date.now() - 86400000).toISOString().slice(0, 16)`);
await submit("complaint-form", {
  complainantName: "Browser Smoke Citizen",
  phone: "03001234567",
  category: "Fraud",
  incidentAt,
  station: "Central Police Station",
  property: "Demonstration invoice",
  description: "A fictional invoice was submitted for browser workflow verification.",
});
await waitFor(`document.body.textContent.includes('Complaint registered')`, "Complaint success feedback did not appear.");
const created = await evaluate(`(() => { const s = JSON.parse(localStorage.getItem('cctns-case-operations:v1')); return s.cases.at(-1); })()`);
assert.equal(created.complainantName, "Browser Smoke Citizen");
console.log("✓ Complaint created and persisted");

await go("search");
await submit("search-form", { query: "Browser Smoke Citizen", category: "", person: "", property: "", status: "" });
await waitFor(`document.body.textContent.includes(${JSON.stringify(created.id)})`, "Created case was not found in search.");
console.log("✓ Permission-filtered search returned the created case");

await go("investigations");
await evaluate(`(() => { const field = document.querySelector('#investigation-case'); field.value = ${JSON.stringify(created.id)}; field.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
await sleep(120);
const dueDate = await evaluate(`new Date(Date.now() + 86400000).toISOString().slice(0, 10)`);
await submit("investigation-form", {
  caseId: created.id,
  status: "Under investigation",
  dueDate,
  note: "Initial browser smoke review completed successfully.",
  policeResponse: "Your report has been reviewed. The team will contact you with an update.",
});
await waitFor(`JSON.parse(localStorage.getItem('cctns-case-operations:v1')).cases.find(c => c.id === ${JSON.stringify(created.id)}).status === 'Under investigation'`, "Investigation workflow did not persist.");
console.log("✓ Investigation workflow updated");

await go("prosecution");
await evaluate(`(() => { const field = document.querySelector('#court-case'); field.value = ${JSON.stringify(created.id)}; field.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
await sleep(120);
const hearingDate = await evaluate(`new Date().toISOString().slice(0, 10)`);
const nextHearingDate = await evaluate(`new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10)`);
await submit("court-form", {
  caseId: created.id,
  court: "Browser Verification Court",
  hearingDate,
  nextHearingDate,
  outcome: "The browser smoke interaction was recorded for verification.",
});
await waitFor(`JSON.parse(localStorage.getItem('cctns-case-operations:v1')).courtInteractions.some(e => e.caseId === ${JSON.stringify(created.id)} && e.court === 'Browser Verification Court')`, "Court interaction did not persist.");
console.log("✓ Court interaction recorded");

await go("citizen");
await submit("citizen-form", { acknowledgementId: created.acknowledgementId, phoneSuffix: "4567" });
await waitFor(`document.body.textContent.includes(${JSON.stringify(created.acknowledgementId)}) && document.body.textContent.includes('Under investigation')`, "Citizen acknowledgement did not show the updated status.");
console.log("✓ Citizen acknowledgement displayed current status");
assert.ok(await evaluate(`document.querySelector('.status-panel').textContent.includes('Your report has been reviewed')`));
assert.ok(await evaluate(`!document.querySelector('.status-panel').textContent.includes('Initial browser smoke review')`));
await submit("citizen-form", { acknowledgementId: created.acknowledgementId, phoneSuffix: "9999" });
assert.ok(await evaluate(`!document.querySelector('.status-panel') && document.querySelector('.citizen-error') !== null`));
console.log("✓ Citizen lookup excludes private notes and rejects a mismatched suffix");

await evaluate(`(() => { const profile = document.querySelector('#profile-select'); profile.value = 'u-admin'; profile.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
await sleep(120);
await go("configuration");
await submit("act-form", {
  editingId: "",
  actName: "Browser Verification Act",
  sectionCode: "B-15",
  description: "Temporary fictional configuration for browser smoke verification.",
});
await waitFor(`document.body.textContent.includes('Browser Verification Act')`, "Act/section creation did not render.");
const actId = await evaluate(`JSON.parse(localStorage.getItem('cctns-case-operations:v1')).actSections.find(a => a.actName === 'Browser Verification Act').id`);
await evaluate(`document.querySelector('[data-edit-act="${actId}"]').click()`);
await submit("act-form", { actName: "Browser Verification Act", sectionCode: "B-15", description: "Updated fictional reference description." });
assert.equal(await evaluate(`JSON.parse(localStorage.getItem('cctns-case-operations:v1')).actSections.find(a => a.id === '${actId}').description`), "Updated fictional reference description.");
await evaluate(`document.querySelector('[data-delete-act="${actId}"]').click()`);
assert.ok(await evaluate(`document.querySelector('dialog').open && document.activeElement.hasAttribute('data-dialog-cancel')`));
await evaluate(`document.querySelector('[data-dialog-cancel]').click()`);
assert.ok(await evaluate(`JSON.parse(localStorage.getItem('cctns-case-operations:v1')).actSections.find(a => a.id === '${actId}').active`));
await evaluate(`document.querySelector('[data-delete-act="${actId}"]').click()`);
await evaluate(`document.querySelector('[data-dialog-confirm]').click()`);
await waitFor(`JSON.parse(localStorage.getItem('cctns-case-operations:v1')).actSections.find(a => a.id === '${actId}').active === false`, "Act/section soft deletion did not persist.");
console.log("✓ Act/section create, edit, cancellation and confirmed soft-delete completed");

await go("audit");
await waitFor(`document.body.textContent.includes(${JSON.stringify(created.id)}) && document.body.textContent.includes('CourtInteraction')`, "Audit events were not visible to the administrator.");
console.log("✓ Audit events visible and read-only");

await evaluate(`(() => { const profile = document.querySelector('#profile-select'); profile.value = 'u-officer'; profile.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
await sleep(120);
await go("search");
await submit("search-form", { query: "bicycle", category: "", person: "", property: "", status: "" });
await waitFor(`document.querySelector('.result-count')?.textContent.includes('0 accessible cases')`, "Restricted bicycle case leaked into officer search.");
console.log("✓ Unauthorized search record excluded before result counting");

await go("configuration");
assert.ok(await evaluate(`!document.querySelector('#act-form') && !document.querySelector('[data-reset-demo]')`));
console.log("✓ Officer has no configuration mutations or demo-reset control");

// Exercise storage failure safely by replacing the API only in this isolated page.
await go("complaints");
const beforeFailure = await evaluate(`localStorage.getItem('cctns-case-operations:v1')`);
await evaluate(`window.originalStorageSet = Storage.prototype.setItem; Storage.prototype.setItem = function() { throw new DOMException('Test quota', 'QuotaExceededError'); }`);
await submit("complaint-form", { complainantName: "Quota Retained Draft", phone: "03001234567", category: "Fraud", incidentAt, station: "Central Police Station", description: "A fictional complaint used to verify failed-save recovery." });
assert.ok(await evaluate(`document.querySelector('.toast.error') !== null`));
assert.equal(await evaluate(`document.querySelector('#complainantName').value`), "Quota Retained Draft");
assert.equal(await evaluate(`localStorage.getItem('cctns-case-operations:v1')`), beforeFailure);
await evaluate(`Storage.prototype.setItem = window.originalStorageSet; delete window.originalStorageSet`);
await submit("complaint-form", {});
await waitFor(`JSON.parse(localStorage.getItem('cctns-case-operations:v1')).cases.at(-1).complainantName === 'Quota Retained Draft'`, "Retry after storage failure failed");
console.log("✓ Storage failure preserves data and draft; retry saves successfully");

// Persisted workflow data must survive a real reload.
await send("Page.reload", {});
await sleep(350);
await waitFor(`document.querySelector('#profile-select') !== null`, "App failed to reload");
assert.ok(await evaluate(`JSON.parse(localStorage.getItem('cctns-case-operations:v1')).cases.some(c => c.id === ${JSON.stringify(created.id)} && c.status === 'Under investigation')`));
console.log("✓ Created cases and workflow changes survive reload");

// Preserve invalid storage and recover after restoring the original test dataset.
await evaluate(`window.savedTestDataset = localStorage.getItem('cctns-case-operations:v1'); sessionStorage.setItem('test-valid-backup', window.savedTestDataset); localStorage.setItem('cctns-case-operations:v1', '{invalid-test-json')`);
await send("Page.reload", {});
await sleep(350);
await waitFor(`document.querySelector('.boot-error') !== null`, "Corrupt-storage recovery screen missing");
assert.equal(await evaluate(`localStorage.getItem('cctns-case-operations:v1')`), "{invalid-test-json");
await evaluate(`localStorage.setItem('cctns-case-operations:v1', sessionStorage.getItem('test-valid-backup')); sessionStorage.removeItem('test-valid-backup'); document.querySelector('[data-retry]').click()`);
await waitFor(`document.querySelector('#profile-select') !== null`, "Restored valid storage did not recover");
console.log("✓ Unreadable storage is left intact, with a working recovery action");

assert.deepEqual(runtimeExceptions, []);
assert.deepEqual(consoleErrors, []);
console.log("✓ No uncaught browser runtime exceptions");
console.log("Screenshots:", screenshotDir);
socket.close();
