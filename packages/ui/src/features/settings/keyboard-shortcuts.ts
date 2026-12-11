import type { AppTextKey } from "@openbot/i18n";
import {
  isTalkKeyCode,
  sameTalkKey,
  type TalkKey,
  type TalkKeyPlatform,
  type TalkKeySymbol,
  talkKeyParts,
} from "../conversation/talk-key";

export const SHORTCUT_COMMANDS = [
  "newThread",
  "closeThread",
  "reopenThread",
  "previousThread",
  "nextThread",
  "switchThread",
  "newAgent",
  "globalSearch",
  "searchChat",
  "focusComposer",
  "back",
  "forward",
  "toggleSidebar",
  "toggleRightPanel",
  "showShortcuts",
] as const;

export type ShortcutCommand = (typeof SHORTCUT_COMMANDS)[number];

export interface ShortcutChord extends TalkKey {
  readonly code: string;
}

export type ShortcutOverrides = Partial<Record<ShortcutCommand, ShortcutChord>>;

export interface ShortcutEnvironment {
  readonly platform: TalkKeyPlatform;
  readonly browser: boolean;
}

type ShortcutModifiers = Partial<Pick<TalkKey, "ctrl" | "alt" | "shift" | "meta">> & { readonly primary?: true };

interface ShortcutDefaults {
  readonly mac: ShortcutChord;
  readonly other: ShortcutChord;
}

function chord(code: string, modifiers: ShortcutModifiers, mac: boolean): ShortcutChord {
  return {
    ctrl: modifiers.ctrl === true || (modifiers.primary === true && !mac),
    alt: modifiers.alt === true,
    shift: modifiers.shift === true,
    meta: modifiers.meta === true || (modifiers.primary === true && mac),
    code,
  };
}

function both(code: string, modifiers: ShortcutModifiers): { mac: ShortcutChord; other: ShortcutChord } {
  return { mac: chord(code, modifiers, true), other: chord(code, modifiers, false) };
}

const DEFAULTS: Record<ShortcutCommand, ShortcutDefaults> = {
  newThread: both("KeyT", { primary: true }),
  closeThread: both("KeyW", { primary: true }),
  reopenThread: both("KeyT", { primary: true, shift: true }),
  previousThread: both("ArrowUp", { alt: true, shift: true }),
  nextThread: both("ArrowDown", { alt: true, shift: true }),
  switchThread: both("KeyP", { primary: true }),
  newAgent: both("KeyE", { primary: true, shift: true }),
  globalSearch: both("KeyK", { primary: true }),
  searchChat: both("KeyF", { primary: true }),
  focusComposer: both("Escape", { shift: true }),
  back: { mac: chord("BracketLeft", { meta: true }, true), other: chord("ArrowLeft", { alt: true }, false) },
  forward: { mac: chord("BracketRight", { meta: true }, true), other: chord("ArrowRight", { alt: true }, false) },
  toggleSidebar: {
    mac: chord("KeyS", { ctrl: true, meta: true }, true),
    other: chord("KeyS", { ctrl: true, alt: true }, false),
  },
  toggleRightPanel: {
    mac: chord("KeyI", { ctrl: true, meta: true }, true),
    other: chord("KeyI", { ctrl: true, alt: true }, false),
  },
  showShortcuts: both("Slash", { primary: true }),
};

const ALIASES: Partial<Record<ShortcutCommand, ShortcutDefaults>> = {
  toggleSidebar: both("KeyB", { primary: true }),
};

// A web page cannot take ⌘T or ⌘W from the browser.
const BROWSER_DEFAULTS: Partial<Record<ShortcutCommand, ShortcutDefaults>> = {
  newThread: both("KeyO", { primary: true, shift: true }),
  closeThread: both("KeyW", { primary: true, alt: true }),
  reopenThread: both("KeyT", { primary: true, alt: true, shift: true }),
};

export const SHORTCUT_TITLES: Record<ShortcutCommand, AppTextKey> = {
  newThread: "settings.shortcuts.command.newThread",
  closeThread: "settings.shortcuts.command.closeThread",
  reopenThread: "settings.shortcuts.command.reopenThread",
  previousThread: "settings.shortcuts.command.previousThread",
  nextThread: "settings.shortcuts.command.nextThread",
  switchThread: "settings.shortcuts.command.switchThread",
  newAgent: "settings.shortcuts.command.newAgent",
  globalSearch: "settings.shortcuts.command.globalSearch",
  searchChat: "settings.shortcuts.command.searchChat",
  focusComposer: "settings.shortcuts.command.focusComposer",
  back: "settings.shortcuts.command.back",
  forward: "settings.shortcuts.command.forward",
  toggleSidebar: "settings.shortcuts.command.toggleSidebar",
  toggleRightPanel: "settings.shortcuts.command.toggleRightPanel",
  showShortcuts: "settings.shortcuts.command.showShortcuts",
};

export type NumberShortcut = "goToThread" | "goToAgent" | "switchServer";

export type FixedShortcut = "openSettings" | "stopAllAgents" | NumberShortcut | "zoom";

export const FIXED_SHORTCUT_TITLES: Record<FixedShortcut, AppTextKey> = {
  openSettings: "settings.shortcuts.command.openSettings",
  stopAllAgents: "settings.shortcuts.command.stopAllAgents",
  goToThread: "settings.shortcuts.command.goToThread",
  goToAgent: "settings.shortcuts.command.goToAgent",
  switchServer: "settings.shortcuts.command.switchServer",
  zoom: "settings.shortcuts.command.zoom",
};

export function isNumberShortcut(fixed: FixedShortcut): fixed is NumberShortcut {
  return fixed === "goToThread" || fixed === "goToAgent" || fixed === "switchServer";
}

export function fixedShortcuts(environment: ShortcutEnvironment): readonly FixedShortcut[] {
  return environment.browser
    ? ["openSettings"]
    : ["openSettings", "stopAllAgents", "goToThread", "goToAgent", "switchServer", "zoom"];
}

function numberModifiers(kind: NumberShortcut, mac: boolean): ShortcutModifiers {
  if (kind === "goToThread") return { primary: true };
  if (kind === "goToAgent") return mac ? { ctrl: true } : { alt: true };
  return { ctrl: true, alt: true };
}

export function fixedShortcutChords(fixed: FixedShortcut, environment: ShortcutEnvironment): readonly ShortcutChord[] {
  const mac = environment.platform === "darwin";
  const primary = (code: string) => chord(code, { primary: true }, mac);
  if (fixed === "openSettings") return [primary("Comma")];
  if (fixed === "stopAllAgents") return [primary("Period")];
  if (isNumberShortcut(fixed)) {
    const modifiers = numberModifiers(fixed, mac);
    return [chord("Digit1", modifiers, mac), chord("Digit9", modifiers, mac)];
  }
  return [primary("Equal"), primary("Minus"), primary("Digit0")];
}

/** The number 1 to 9 that the event selects for `kind`, or null. */
export function numberShortcutIndex(
  event: ShortcutKeyEvent,
  kind: NumberShortcut,
  environment: ShortcutEnvironment,
): number | null {
  if (environment.browser || event.isComposing === true) return null;
  const match = /^Digit([1-9])$/.exec(event.code);
  if (!match) return null;
  const mac = environment.platform === "darwin";
  const expected = chord(event.code, numberModifiers(kind, mac), mac);
  if (event.ctrlKey !== expected.ctrl || event.altKey !== expected.alt) return null;
  if (event.shiftKey || event.metaKey !== expected.meta) return null;
  return Number(match[1]);
}

/** Item `index` (1 to 9) of `items`; 9 is the last item, as in browser and terminal tabs. */
export function numberedItem<T>(items: readonly T[], index: number): T | undefined {
  return index === 9 ? items.at(-1) : items[index - 1];
}

export function defaultShortcut(command: ShortcutCommand, environment: ShortcutEnvironment): ShortcutChord {
  const defaults = (environment.browser ? BROWSER_DEFAULTS[command] : undefined) ?? DEFAULTS[command];
  return environment.platform === "darwin" ? defaults.mac : defaults.other;
}

export function resolveShortcut(
  command: ShortcutCommand,
  overrides: ShortcutOverrides,
  environment: ShortcutEnvironment,
): ShortcutChord {
  return overrides[command] ?? defaultShortcut(command, environment);
}

export function shortcutAliases(
  command: ShortcutCommand,
  overrides: ShortcutOverrides,
  environment: ShortcutEnvironment,
): readonly ShortcutChord[] {
  const alias = overrides[command] ? undefined : ALIASES[command];
  if (!alias) return [];
  const key = environment.platform === "darwin" ? alias.mac : alias.other;
  const taken = SHORTCUT_COMMANDS.some((other) => sameShortcut(resolveShortcut(other, overrides, environment), key));
  return taken ? [] : [key];
}

const NAVIGATION_CODES = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Tab", "Escape"]);

export function isShortcutCode(code: string): boolean {
  return (isTalkKeyCode(code) && code !== "Space" && code !== "Enter") || NAVIGATION_CODES.has(code);
}

function isFunctionKey(code: string): boolean {
  return /^F\d+$/.test(code);
}

export function isValidShortcut(key: TalkKey): key is ShortcutChord {
  if (key.code === null || !isShortcutCode(key.code)) return false;
  return key.ctrl || key.alt || key.meta || isFunctionKey(key.code) || (key.shift && key.code === "Escape");
}

const PRIMARY_RESERVED_CODES = new Set([
  "KeyA",
  "KeyC",
  "KeyG",
  "KeyH",
  "KeyL",
  "KeyM",
  "KeyQ",
  "KeyR",
  "KeyV",
  "KeyX",
  "KeyZ",
  "Comma",
  "Period",
  "Equal",
  "Minus",
  "Digit0",
  "Digit1",
  "Digit2",
  "Digit3",
  "Digit4",
  "Digit5",
  "Digit6",
  "Digit7",
  "Digit8",
  "Digit9",
]);

const BROWSER_PRIMARY_RESERVED_CODES = new Set(["KeyN", "KeyT", "KeyW"]);

function isBrowserReserved(key: ShortcutChord, primaryOnly: boolean): boolean {
  if (key.code === "Tab") return key.ctrl && !key.alt && !key.meta;
  return primaryOnly && BROWSER_PRIMARY_RESERVED_CODES.has(key.code);
}

function isNumberShortcutChord(key: ShortcutChord, environment: ShortcutEnvironment): boolean {
  if (!/^Digit[1-9]$/.test(key.code)) return false;
  const event = { code: key.code, ctrlKey: key.ctrl, altKey: key.alt, shiftKey: key.shift, metaKey: key.meta };
  const kinds: readonly NumberShortcut[] = ["goToThread", "goToAgent", "switchServer"];
  return kinds.some((kind) => numberShortcutIndex(event, kind, environment) !== null);
}

export function isReservedShortcut(key: ShortcutChord, environment: ShortcutEnvironment): boolean {
  if (isNumberShortcutChord(key, environment)) return true;
  const mac = environment.platform === "darwin";
  const primaryOnly = (mac ? key.meta && !key.ctrl : key.ctrl && !key.meta) && !key.alt;
  if (environment.browser && isBrowserReserved(key, primaryOnly)) return true;
  if (!primaryOnly) return false;
  if (!key.shift) return PRIMARY_RESERVED_CODES.has(key.code);
  return key.code === "KeyZ" || key.code === "KeyG";
}

export const sameShortcut = sameTalkKey;

export function withShortcut(
  overrides: ShortcutOverrides,
  command: ShortcutCommand,
  key: ShortcutChord | null,
): ShortcutOverrides {
  const next: ShortcutOverrides = {};
  for (const name of SHORTCUT_COMMANDS) {
    const value = name === command ? key : overrides[name];
    if (value) next[name] = value;
  }
  return next;
}

export type ShortcutRefusal =
  | { readonly kind: "invalid" }
  | { readonly kind: "reserved" }
  | { readonly kind: "taken"; readonly command: ShortcutCommand };

export function shortcutRefusal(
  command: ShortcutCommand,
  key: TalkKey,
  overrides: ShortcutOverrides,
  environment: ShortcutEnvironment,
): ShortcutRefusal | null {
  if (!isValidShortcut(key)) return { kind: "invalid" };
  if (isReservedShortcut(key, environment)) return { kind: "reserved" };
  const owner = SHORTCUT_COMMANDS.find(
    (other) => other !== command && sameShortcut(resolveShortcut(other, overrides, environment), key),
  );
  return owner ? { kind: "taken", command: owner } : null;
}

export interface ShortcutKeyEvent {
  readonly code: string;
  readonly key?: string;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly shiftKey: boolean;
  readonly metaKey: boolean;
  readonly isComposing?: boolean;
  readonly target?: EventTarget | null;
}

function editableTarget(target: EventTarget | null | undefined): boolean {
  if (typeof HTMLElement === "undefined" || !(target instanceof HTMLElement)) return false;
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
}

const CHARACTER_CODES: Readonly<Record<string, string>> = {
  "[": "BracketLeft",
  "]": "BracketRight",
  "/": "Slash",
  "\\": "Backslash",
  ",": "Comma",
  ".": "Period",
  ";": "Semicolon",
  "'": "Quote",
  "`": "Backquote",
  "-": "Minus",
  "=": "Equal",
};

export function shortcutCodeOfEvent(event: Pick<ShortcutKeyEvent, "code" | "key">): string {
  const character = event.key ?? "";
  if (/^[a-z]$/i.test(character)) return `Key${character.toUpperCase()}`;
  if (/^[0-9]$/.test(character)) return `Digit${character}`;
  return CHARACTER_CODES[character] ?? (event.code || character);
}

function movesCaret(key: ShortcutChord): boolean {
  return !key.ctrl && !key.meta && !key.shift && key.code.startsWith("Arrow");
}

export function shortcutMatches(event: ShortcutKeyEvent, key: ShortcutChord): boolean {
  if (event.isComposing === true || shortcutCodeOfEvent(event) !== key.code) return false;
  if (event.ctrlKey !== key.ctrl || event.altKey !== key.alt) return false;
  if (event.shiftKey !== key.shift || event.metaKey !== key.meta) return false;
  return !(movesCaret(key) && editableTarget(event.target));
}

export function parseShortcutOverrides(value: string | null): ShortcutOverrides {
  if (!value) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return {};
  }
  if (typeof parsed !== "object" || parsed === null) return {};
  const overrides: ShortcutOverrides = {};
  for (const [name, entry] of Object.entries(parsed)) {
    const command = SHORTCUT_COMMANDS.find((candidate) => candidate === name);
    const key = command ? parseShortcutChord(entry) : null;
    if (command && key) overrides[command] = key;
  }
  return overrides;
}

function parseShortcutChord(value: unknown): ShortcutChord | null {
  if (typeof value !== "object" || value === null || !("code" in value)) return null;
  const code = value.code;
  if (typeof code !== "string") return null;
  const key: TalkKey = {
    ctrl: "ctrl" in value && value.ctrl === true,
    alt: "alt" in value && value.alt === true,
    shift: "shift" in value && value.shift === true,
    meta: "meta" in value && value.meta === true,
    code,
  };
  return isValidShortcut(key) ? key : null;
}

export function serializeShortcutOverrides(overrides: ShortcutOverrides): string {
  const entries = SHORTCUT_COMMANDS.flatMap((command) => {
    const key = overrides[command];
    return key ? [[command, { ctrl: key.ctrl, alt: key.alt, shift: key.shift, meta: key.meta, code: key.code }]] : [];
  });
  return JSON.stringify(Object.fromEntries(entries));
}

const SYMBOL_TEXT: Record<TalkKeySymbol, string> = { ctrl: "⌃", alt: "⌥", shift: "⇧", meta: "⌘", enter: "↩" };

export function shortcutText(
  key: ShortcutChord,
  platform: TalkKeyPlatform,
  translate: (key: AppTextKey) => string,
): string {
  const parts = talkKeyParts({ key, platform }).map((part) => {
    if ("symbol" in part) return SYMBOL_TEXT[part.symbol];
    if ("text" in part) return translate(part.text);
    return part.cap;
  });
  return parts.join(platform === "darwin" ? "" : "+");
}
