import { currentDevicePlatform } from "./send-shortcut-preference";

type ArrowKey = "ArrowDown" | "ArrowUp";

const CONTROL_ARROWS: Readonly<Record<string, ArrowKey>> = {
  KeyJ: "ArrowDown",
  KeyN: "ArrowDown",
  KeyK: "ArrowUp",
  KeyP: "ArrowUp",
};

export function inPopupList(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target.hasAttribute("aria-activedescendant")) return true;
  if (target.getAttribute("role") === "combobox" && target.getAttribute("aria-expanded") === "true") return true;
  return target.closest("[role=menu], [role=listbox]") !== null;
}

export function popupArrowKey(
  event: Pick<KeyboardEvent, "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey" | "isComposing" | "target">,
): ArrowKey | null {
  if (!event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.isComposing) return null;
  const arrow = CONTROL_ARROWS[event.code];
  return arrow && inPopupList(event.target) ? arrow : null;
}

function translatePopupKey(event: KeyboardEvent): void {
  const arrow = popupArrowKey(event);
  if (!arrow || !event.target) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  event.target.dispatchEvent(
    new KeyboardEvent("keydown", { key: arrow, code: arrow, bubbles: true, cancelable: true, composed: true }),
  );
}

// Rex-style list navigation; Windows and Linux keep Ctrl+K and Ctrl+P for search and the thread switcher.
if (typeof window !== "undefined" && currentDevicePlatform() === "darwin") {
  window.addEventListener("keydown", translatePopupKey, true);
  import.meta.hot?.dispose(() => window.removeEventListener("keydown", translatePopupKey, true));
}
