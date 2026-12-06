const tabbableSelector = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

export function tabbables(root: HTMLElement) {
  return [...root.querySelectorAll<HTMLElement>(tabbableSelector)].filter(
    (element) => element.tabIndex >= 0,
  );
}

export function focusFirst(frame: HTMLElement) {
  const target = tabbables(frame)[0] ?? frame;
  target.focus();
}

export function trapTab(event: KeyboardEvent, frame: HTMLElement) {
  if (event.key !== "Tab") {
    return;
  }

  const items = tabbables(frame);

  if (items.length === 0) {
    event.preventDefault();
    frame.focus();
    return;
  }

  const first = items[0];
  const last = items[items.length - 1];

  if (!first || !last) {
    return;
  }

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
    return;
  }

  if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}
