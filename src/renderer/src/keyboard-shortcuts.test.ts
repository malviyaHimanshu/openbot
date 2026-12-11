import {
  defaultShortcut,
  isReservedShortcut,
  numberedItem,
  numberShortcutIndex,
  SHORTCUT_COMMANDS,
  type ShortcutChord,
  type ShortcutEnvironment,
  sameShortcut,
  shortcutAliases,
  shortcutRefusal,
} from "@openbot/ui/features/settings/keyboard-shortcuts";
import { describe, expect, it } from "vitest";

const mac: ShortcutEnvironment = { platform: "darwin", browser: false };
const windows: ShortcutEnvironment = { platform: "win32", browser: false };
const web: ShortcutEnvironment = { platform: "darwin", browser: true };

const press = (code: string, keys: { ctrl?: boolean; alt?: boolean; shift?: boolean; meta?: boolean } = {}) => ({
  code,
  ctrlKey: keys.ctrl ?? false,
  altKey: keys.alt ?? false,
  shiftKey: keys.shift ?? false,
  metaKey: keys.meta ?? false,
});

const key = (
  code: string,
  keys: { ctrl?: boolean; alt?: boolean; shift?: boolean; meta?: boolean },
): ShortcutChord => ({
  code,
  ctrl: keys.ctrl ?? false,
  alt: keys.alt ?? false,
  shift: keys.shift ?? false,
  meta: keys.meta ?? false,
});

describe("numberShortcutIndex", () => {
  it("reads Command, Control and Control-Option numbers on Mac", () => {
    expect(numberShortcutIndex(press("Digit3", { meta: true }), "goToThread", mac)).toBe(3);
    expect(numberShortcutIndex(press("Digit3", { ctrl: true }), "goToAgent", mac)).toBe(3);
    expect(numberShortcutIndex(press("Digit3", { ctrl: true, alt: true }), "switchServer", mac)).toBe(3);
  });

  it("reads Control, Alt and Control-Alt numbers on other platforms", () => {
    expect(numberShortcutIndex(press("Digit9", { ctrl: true }), "goToThread", windows)).toBe(9);
    expect(numberShortcutIndex(press("Digit9", { alt: true }), "goToAgent", windows)).toBe(9);
    expect(numberShortcutIndex(press("Digit9", { ctrl: true, alt: true }), "switchServer", windows)).toBe(9);
  });

  it("refuses other modifiers, other keys, digit 0 and the web client", () => {
    expect(numberShortcutIndex(press("Digit3", { meta: true, ctrl: true }), "goToThread", mac)).toBeNull();
    expect(numberShortcutIndex(press("Digit3", { ctrl: true, alt: true }), "goToAgent", mac)).toBeNull();
    expect(numberShortcutIndex(press("Digit3", { meta: true, shift: true }), "goToThread", mac)).toBeNull();
    expect(numberShortcutIndex(press("Digit0", { meta: true }), "goToThread", mac)).toBeNull();
    expect(numberShortcutIndex(press("KeyA", { meta: true }), "goToThread", mac)).toBeNull();
    expect(numberShortcutIndex(press("Digit3", { meta: true }), "goToThread", web)).toBeNull();
    expect(
      numberShortcutIndex({ ...press("Digit3", { meta: true }), isComposing: true }, "goToThread", mac),
    ).toBeNull();
  });
});

describe("numberedItem", () => {
  it("picks by position and makes 9 the last item", () => {
    const items = ["a", "b", "c"];
    expect(numberedItem(items, 1)).toBe("a");
    expect(numberedItem(items, 3)).toBe("c");
    expect(numberedItem(items, 4)).toBeUndefined();
    expect(numberedItem(items, 9)).toBe("c");
    expect(numberedItem([], 9)).toBeUndefined();
  });
});

describe("thread shortcut defaults", () => {
  it("uses Command-T, Command-W and Shift-Command-T in the app", () => {
    expect(defaultShortcut("newThread", mac)).toEqual(key("KeyT", { meta: true }));
    expect(defaultShortcut("closeThread", mac)).toEqual(key("KeyW", { meta: true }));
    expect(defaultShortcut("reopenThread", mac)).toEqual(key("KeyT", { meta: true, shift: true }));
    expect(defaultShortcut("closeThread", windows)).toEqual(key("KeyW", { ctrl: true }));
  });

  it("avoids keys the browser keeps in the web client", () => {
    for (const command of SHORTCUT_COMMANDS) {
      expect(isReservedShortcut(defaultShortcut(command, web), web), command).toBe(false);
    }
  });

  it("gives every command a distinct key that is not reserved", () => {
    for (const environment of [mac, windows, web]) {
      const keys = SHORTCUT_COMMANDS.map((command) => defaultShortcut(command, environment));
      for (const [index, chord] of keys.entries()) {
        expect(isReservedShortcut(chord, environment)).toBe(false);
        expect(keys.findIndex((other) => sameShortcut(other, chord))).toBe(index);
      }
    }
  });
});

describe("reserved number keys", () => {
  it("keeps the number shortcuts from rebinding", () => {
    expect(isReservedShortcut(key("Digit4", { meta: true }), mac)).toBe(true);
    expect(isReservedShortcut(key("Digit4", { ctrl: true }), mac)).toBe(true);
    expect(isReservedShortcut(key("Digit4", { ctrl: true, alt: true }), mac)).toBe(true);
    expect(isReservedShortcut(key("Digit4", { alt: true }), windows)).toBe(true);
    expect(isReservedShortcut(key("Digit4", { meta: true, shift: true }), mac)).toBe(false);
  });
});

describe("panel shortcuts", () => {
  it("uses Control-Command-S and Control-Command-I on Mac and Control-Alt on other platforms", () => {
    expect(defaultShortcut("toggleSidebar", mac)).toEqual(key("KeyS", { ctrl: true, meta: true }));
    expect(defaultShortcut("toggleRightPanel", mac)).toEqual(key("KeyI", { ctrl: true, meta: true }));
    expect(defaultShortcut("toggleSidebar", windows)).toEqual(key("KeyS", { ctrl: true, alt: true }));
    expect(defaultShortcut("toggleRightPanel", windows)).toEqual(key("KeyI", { ctrl: true, alt: true }));
    expect(defaultShortcut("toggleRightPanel", web)).toEqual(key("KeyI", { ctrl: true, meta: true }));
  });

  it("keeps Command-B for the sidebar while the default stays", () => {
    expect(shortcutAliases("toggleSidebar", {}, mac)).toEqual([key("KeyB", { meta: true })]);
    expect(shortcutAliases("toggleSidebar", {}, windows)).toEqual([key("KeyB", { ctrl: true })]);
    expect(shortcutAliases("toggleRightPanel", {}, mac)).toEqual([]);
  });

  it("drops Command-B when the sidebar key changes or another command takes it", () => {
    const changed = { toggleSidebar: key("KeyL", { ctrl: true, meta: true }) };
    expect(shortcutAliases("toggleSidebar", changed, mac)).toEqual([]);
    const taken = { searchChat: key("KeyB", { meta: true }) };
    expect(shortcutRefusal("searchChat", key("KeyB", { meta: true }), {}, mac)).toBeNull();
    expect(shortcutAliases("toggleSidebar", taken, mac)).toEqual([]);
  });
});
