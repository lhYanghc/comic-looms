// Shared reader/overlay focus policy.
export function activeWithin(element: HTMLElement): Element | null {
  return (element.getRootNode() as Document | ShadowRoot).activeElement ?? null;
}
export function focusReaderSurface(surface?: HTMLElement | null) {
  if (!surface?.isConnected || surface.closest(".ehvp-root-collapse, .big-img-frame-collapse, [inert]")) return;
  if (surface.closest(".ehvp-root")?.querySelector(".ehvp-full-panel")) return;
  if (activeWithin(surface) !== surface) surface.focus({ preventScroll: true });
}
export function currentReaderSurface(): HTMLElement | null {
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active?.closest<HTMLElement>(".full-view-grid, .big-img-frame") ?? null;
}
export function keepReaderFocusOnMouse(control: HTMLElement, restore: () => void) {
  control.addEventListener("mousedown", event => {
    if (event.button === 0) event.preventDefault();
  });
  control.addEventListener("mouseup", event => {
    if (event.button === 0) restore();
  });
  control.addEventListener("click", event => {
    if (event.detail > 0) restore();
  });
}
export function focusReaderDialog(panel: HTMLElement, close: () => void) {
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.tabIndex = -1;
  const closeButton = panel.querySelector<HTMLElement>(".ehvp-custom-panel-close");
  if (closeButton) {
    closeButton.tabIndex = 0;
    closeButton.setAttribute("role", "button");
    closeButton.setAttribute("aria-label", "Close");
    closeButton.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault(); event.stopPropagation(); close();
      }
    });
  }
  const title = panel.querySelector(".ehvp-custom-panel-title > span");
  if (title?.textContent) panel.setAttribute("aria-label", title.textContent);
  panel.addEventListener("keydown", event => {
    event.stopPropagation();
    const target = event.target as HTMLElement;
    if (event.key === "Escape" && !target.closest("[d-pressing]")) {
      event.preventDefault(); close(); return;
    }
    if (event.key !== "Tab") return;
    const items = Array.from(panel.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')).filter(el => el.getClientRects().length > 0);
    if (!items.length) { event.preventDefault(); panel.focus({ preventScroll: true }); return; }
    const active = activeWithin(panel);
    const first = items[0], last = items[items.length - 1];
    if ((event.shiftKey && (active === first || active === panel)) || (!event.shiftKey && (active === last || active === panel))) {
      event.preventDefault(); (event.shiftKey ? last : first).focus({ preventScroll: true });
    }
  });
  (closeButton ?? panel).focus({ preventScroll: true });
}
