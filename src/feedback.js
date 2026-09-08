import { escapeHtml, icon } from "./ui.js";

let toastTimer;

export function dismissToast() {
  clearTimeout(toastTimer);
  document.querySelector("#toast-region")?.replaceChildren();
}

export function notify(type, title, message) {
  dismissToast();
  const region = document.querySelector("#toast-region");
  region.innerHTML = `<div class="toast ${type}" role="${type === "error" ? "alert" : "status"}">
    <span class="toast-icon">${icon(type === "error" ? "alert" : "check")}</span>
    <div><strong>${escapeHtml(title)}</strong><p>${escapeHtml(message)}</p></div>
    <button class="icon-button toast-close" type="button" aria-label="Dismiss notification">${icon("close")}</button>
  </div>`;
  region.querySelector("button").addEventListener("click", dismissToast);
  if (type !== "error") toastTimer = window.setTimeout(dismissToast, 6500);
}

export function confirmAction({ title, description, confirmLabel, onConfirm }) {
  const dialog = document.querySelector("#confirmation-dialog");
  const previousFocus = document.activeElement;
  dialog.innerHTML = `<div class="dialog-icon">${icon("alert")}</div>
    <h2 id="dialog-title">${escapeHtml(title)}</h2>
    <p id="dialog-description">${escapeHtml(description)}</p>
    <div class="button-row dialog-actions">
      <button class="btn" type="button" data-dialog-cancel autofocus>Cancel</button>
      <button class="btn danger-solid" type="button" data-dialog-confirm>${escapeHtml(confirmLabel)}</button>
    </div>`;
  const close = () => dialog.close();
  dialog.querySelector("[data-dialog-cancel]").onclick = close;
  dialog.querySelector("[data-dialog-confirm]").onclick = async () => {
    const button = dialog.querySelector("[data-dialog-confirm]");
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    // Yield a frame so the pending state appears before the synchronous local write.
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    try {
      await onConfirm();
      close();
    } catch (error) {
      close();
      notify("error", "Changes were not saved", error.message);
    }
  };
  dialog.onclose = () => {
    if (previousFocus?.isConnected) previousFocus.focus();
    else document.querySelector("#main-content h1")?.focus();
  };
  dialog.showModal();
}

export async function withPendingButton(form, action) {
  if (form.dataset.pending) return;
  form.dataset.pending = "true";
  const button = form.querySelector('[type="submit"]');
  button?.setAttribute("aria-busy", "true");
  if (button) button.disabled = true;
  try {
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await action();
  } finally {
    delete form.dataset.pending;
    button?.removeAttribute("aria-busy");
    if (button?.isConnected) button.disabled = false;
  }
}
