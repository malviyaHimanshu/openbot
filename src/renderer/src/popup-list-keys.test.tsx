import { afterEach, describe, expect, it } from "vitest";
import { inPopupList, popupArrowKey } from "./popup-list-keys";

function element(html: string, selector: string): Element {
  document.body.innerHTML = html;
  const found = document.querySelector(selector);
  if (!found) throw new Error(`Missing ${selector}`);
  return found;
}

function keyEvent(code: string, target: EventTarget, modifiers: Partial<KeyboardEventInit> = { ctrlKey: true }) {
  return {
    code,
    target,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    isComposing: false,
    ...modifiers,
  };
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("popup list keys", () => {
  it("finds focus inside menus, list boxes, open combo boxes and pickers", () => {
    expect(inPopupList(element('<div role="menu"><button id="t">Item</button></div>', "#t"))).toBe(true);
    expect(inPopupList(element('<ul role="listbox"><li id="t" role="option">A</li></ul>', "#t"))).toBe(true);
    expect(inPopupList(element('<input id="t" role="combobox" aria-expanded="true">', "#t"))).toBe(true);
    expect(inPopupList(element('<div id="t" role="textbox" aria-activedescendant="o1"></div>', "#t"))).toBe(true);
  });

  it("ignores plain fields and closed combo boxes", () => {
    expect(inPopupList(element('<input id="t">', "#t"))).toBe(false);
    expect(inPopupList(element('<input id="t" role="combobox" aria-expanded="false">', "#t"))).toBe(false);
    expect(inPopupList(null)).toBe(false);
  });

  it("maps Control J and N to down, K and P to up", () => {
    const target = element('<div role="listbox"><div id="t"></div></div>', "#t");
    expect(popupArrowKey(keyEvent("KeyJ", target))).toBe("ArrowDown");
    expect(popupArrowKey(keyEvent("KeyN", target))).toBe("ArrowDown");
    expect(popupArrowKey(keyEvent("KeyK", target))).toBe("ArrowUp");
    expect(popupArrowKey(keyEvent("KeyP", target))).toBe("ArrowUp");
    expect(popupArrowKey(keyEvent("KeyH", target))).toBeNull();
  });

  it("needs Control alone", () => {
    const target = element('<div role="listbox"><div id="t"></div></div>', "#t");
    expect(popupArrowKey(keyEvent("KeyJ", target, {}))).toBeNull();
    expect(popupArrowKey(keyEvent("KeyJ", target, { ctrlKey: true, shiftKey: true }))).toBeNull();
    expect(popupArrowKey(keyEvent("KeyP", target, { metaKey: true }))).toBeNull();
  });

  it("leaves Control keys alone outside popups", () => {
    expect(popupArrowKey(keyEvent("KeyN", element('<input id="t">', "#t")))).toBeNull();
  });
});
