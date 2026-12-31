import assert from "node:assert/strict";
import { test } from "node:test";
import { newlineKeys } from "../client/web.ts";

/** A text field. `attrs` decides which selectors it matches, like a real element. */
class Field {
  value = "";
  selectionStart = 0;
  selectionEnd = 0;
  readOnly = false;
  scrollHeight = 40;
  clientHeight = 40;
  /** Cursor and focus calls, in order. */
  calls: string[] = [];
  tag: string;
  attrs: string[];

  constructor(tag = "textarea", attrs: string[] = ["data-composer-input"]) {
    this.tag = tag;
    this.attrs = attrs;
  }

  get textLength() {
    return this.value.length;
  }

  /** Enough for `tag[attr]`, the only kind of selector the plugin uses. */
  matches(selector: string): boolean {
    const [, tag, attr] = /^([a-z]+)\[([a-z-]+)\]$/.exec(selector) ?? [];
    assert.ok(tag, `unexpected selector ${selector}`);
    return tag === this.tag && this.attrs.includes(attr);
  }

  setSelectionRange(start: number, end: number) {
    this.calls.push(`cursor ${start} ${end}`);
    this.selectionStart = start;
    this.selectionEnd = end;
  }

  blur() {
    this.calls.push("blur");
  }

  focus() {
    this.calls.push("focus");
  }

  /** Types `text` over the selection, like the browser does. */
  type(text: string) {
    this.value = this.value.slice(0, this.selectionStart) + text + this.value.slice(this.selectionEnd);
    this.selectionStart = this.selectionEnd = this.selectionStart + text.length;
  }
}

type Listener = (event: KeyDown) => void;

/** A document with one focused element. `execCommand` types into it unless it's read-only. */
class Page {
  activeElement: Field | null = null;
  listeners: { listener: Listener; capture: boolean }[] = [];
  commands: string[] = [];
  execCommand = (command: string, _showUi: boolean, text: string): boolean => {
    this.commands.push(command);
    const field = this.activeElement;
    if (!field || field.readOnly) return false;
    field.type(text);
    return true;
  };

  addEventListener(type: string, listener: Listener, capture: boolean) {
    assert.equal(type, "keydown");
    this.listeners.push({ listener, capture });
  }

  removeEventListener(type: string, listener: Listener, capture: boolean) {
    assert.equal(type, "keydown");
    this.listeners = this.listeners.filter((l) => l.listener !== listener || l.capture !== capture);
  }

  focus(field: Field, value = "", start = value.length, end = start): Field {
    this.activeElement = field;
    field.value = value;
    field.selectionStart = start;
    field.selectionEnd = end;
    return field;
  }

  /** Sends a key to `target` (the focused element by default) and returns the event. */
  press(key: string, held: Partial<KeyDown> = {}, target: unknown = this.activeElement): KeyDown {
    const event: KeyDown = {
      key,
      ctrlKey: false,
      altKey: false,
      metaKey: false,
      isComposing: false,
      target,
      cancelable: true,
      defaultPrevented: false,
      preventDefault() {
        event.defaultPrevented = true;
      },
      ...held,
    };
    for (const { listener } of [...this.listeners]) listener(event);
    return event;
  }
}

type KeyDown = {
  key: string;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  isComposing: boolean;
  target: unknown;
  keyCode?: number;
  shiftKey?: boolean;
  cancelable: boolean;
  defaultPrevented: boolean;
  preventDefault(): void;
};

/** A page with the plugin running `hosts` times, as it does with that many connected hosts. */
function setup(hosts = 1) {
  const page = new Page();
  // The fakes only have what the plugin uses, so they aren't the full DOM types.
  const install = () => newlineKeys("web", page as never);
  const cleanups = Array.from({ length: hosts }, install);
  return { page, cleanups, composer: page.focus(new Field(), "one two", 3) };
}

const ctrl = { ctrlKey: true };

test("Ctrl+J adds a line at the cursor and takes the key", () => {
  const { page, composer } = setup();
  const event = page.press("j", ctrl);
  assert.equal(composer.value, "one\n two");
  assert.equal(composer.selectionStart, 4);
  assert.equal(event.defaultPrevented, true);
  assert.deepEqual(page.commands, ["insertText"]);
});

test("Ctrl+Shift+J does the same", () => {
  const { page, composer } = setup();
  const event = page.press("J", ctrl);
  assert.equal(composer.value, "one\n two");
  assert.equal(event.defaultPrevented, true);
});

test("replaces the selected text", () => {
  const { page, composer } = setup();
  page.focus(composer, "one two three", 4, 7);
  page.press("j", ctrl);
  assert.equal(composer.value, "one \n three");
  assert.equal(composer.selectionStart, 5);
});

test("listens on the document in the capture phase", () => {
  const { page } = setup();
  assert.deepEqual(page.listeners.map((l) => l.capture), [true]);
});

test("ignores other keys", () => {
  const { page, composer } = setup();
  const keys: [string, Partial<KeyDown>][] = [
    ["j", {}],
    ["k", ctrl],
    ["Enter", ctrl],
    ["j", { metaKey: true }],
    ["j", { ctrlKey: true, altKey: true }],
  ];
  for (const [key, held] of keys) {
    assert.equal(page.press(key, held).defaultPrevented, false, key);
  }
  assert.equal(composer.value, "one two");
  assert.deepEqual(page.commands, []);
});

test("ignores Ctrl+J while an input method is composing", () => {
  const { page, composer } = setup();
  const event = page.press("j", { ctrlKey: true, isComposing: true });
  assert.equal(composer.value, "one two");
  assert.equal(event.defaultPrevented, false);
  assert.deepEqual(page.commands, []);
});

test("ignores a key that something else already handled", () => {
  const { page, composer } = setup();
  const event = page.press("j", { ctrlKey: true, defaultPrevented: true });
  assert.equal(composer.value, "one two");
  assert.deepEqual(page.commands, []);
  assert.equal(event.defaultPrevented, true);
});

test("adds one line when several hosts run the plugin", () => {
  const { page, composer } = setup(3);
  assert.equal(page.listeners.length, 3);
  const event = page.press("j", ctrl);
  assert.equal(composer.value, "one\n two");
  assert.deepEqual(page.commands, ["insertText"]);
  assert.equal(event.defaultPrevented, true);
});

test("only acts in message boxes", () => {
  const { page } = setup();
  const others = {
    "plain textarea": new Field("textarea", []),
    "terminal input": new Field("textarea", ["aria-label", "autocorrect"]),
    "single line input": new Field("input", ["data-composer-input"]),
    "marked element that isn't a textarea": new Field("div", ["data-composer-input"]),
  };
  for (const [name, field] of Object.entries(others)) {
    page.focus(field, "one two", 3);
    const event = page.press("j", ctrl);
    assert.equal(field.value, "one two", name);
    assert.equal(event.defaultPrevented, false, name);
  }
  // The document itself and elements without `matches`.
  assert.equal(page.press("j", ctrl, null).defaultPrevented, false);
  assert.equal(page.press("j", ctrl, {}).defaultPrevented, false);
  assert.deepEqual(page.commands, []);
});

test("ignores a key sent to a message box that doesn't have focus", () => {
  const { page, composer } = setup();
  const focused = page.focus(new Field("textarea", []), "other", 5);
  const event = page.press("j", ctrl, composer);
  assert.equal(focused.value, "other");
  assert.equal(composer.value, "one two");
  assert.equal(event.defaultPrevented, false);
  assert.deepEqual(page.commands, []);
});

test("leaves the key alone when the box is read-only", () => {
  const { page, composer } = setup();
  composer.readOnly = true;
  composer.scrollHeight = 400;
  const event = page.press("j", ctrl);
  assert.equal(composer.value, "one two");
  assert.equal(event.defaultPrevented, false);
  assert.deepEqual(composer.calls, []);
});

test("leaves the key alone when the command reports success but changes nothing", () => {
  const { page, composer } = setup();
  page.execCommand = () => true;
  const event = page.press("j", ctrl);
  assert.equal(composer.value, "one two");
  assert.equal(event.defaultPrevented, false);
});

test("leaves the key alone when the command throws", () => {
  const { page, composer } = setup();
  composer.scrollHeight = 400;
  page.execCommand = () => {
    throw new TypeError("document.execCommand is not a function");
  };
  const event = page.press("j", ctrl);
  assert.equal(composer.value, "one two");
  assert.equal(event.defaultPrevented, false);
  assert.deepEqual(composer.calls, []);
});

test("takes the key when the line was added, whatever the command reports", () => {
  const { page, composer } = setup();
  const insert = page.execCommand;
  page.execCommand = (...args) => {
    insert(...args);
    return false;
  };
  const event = page.press("j", ctrl);
  assert.equal(composer.value, "one\n two");
  assert.equal(event.defaultPrevented, true);
});

test("counts a line break typed over a selected line break", () => {
  const { page, composer } = setup(2);
  page.focus(composer, "one\ntwo", 3, 4);
  const event = page.press("j", ctrl);
  assert.equal(composer.value, "one\ntwo");
  assert.equal(composer.selectionStart, 4);
  assert.equal(event.defaultPrevented, true);
  assert.deepEqual(page.commands, ["insertText"]);
});

test("a failed insert stays failed with several hosts", () => {
  const { page, composer } = setup(3);
  composer.readOnly = true;
  const event = page.press("j", ctrl);
  assert.equal(composer.value, "one two");
  assert.equal(event.defaultPrevented, false);
  // Every copy tries, because none of them took the key.
  assert.equal(page.commands.length, 3);
});

test("ends the undo step by setting the cursor where it is", () => {
  const { page, composer } = setup();
  page.press("j", ctrl);
  assert.equal(composer.selectionStart, 4);
  assert.deepEqual(composer.calls, ["cursor 4 4"]);
});

test("scrolls a long draft to the cursor by taking focus again", () => {
  const { page, composer } = setup();
  composer.scrollHeight = 400;
  page.press("j", ctrl);
  assert.equal(composer.value, "one\n two");
  assert.deepEqual(composer.calls, ["cursor 4 4", "blur", "focus"]);
});

test("leaves focus alone when the draft fits in the box", () => {
  const { page, composer } = setup();
  page.press("j", ctrl);
  assert.ok(!composer.calls.includes("blur") && !composer.calls.includes("focus"));
});

test("cleanup removes the listener", () => {
  const { page, composer, cleanups } = setup();
  cleanups[0]();
  assert.deepEqual(page.listeners, []);
  const event = page.press("j", ctrl);
  assert.equal(composer.value, "one two");
  assert.equal(event.defaultPrevented, false);
  // A second call does nothing.
  cleanups[0]();
});

test("cleanup of one host keeps the others working", () => {
  const { page, composer, cleanups } = setup(2);
  cleanups[0]();
  assert.equal(page.listeners.length, 1);
  page.press("j", ctrl);
  assert.equal(composer.value, "one\n two");
  cleanups[1]();
  assert.deepEqual(page.listeners, []);
});

test("does nothing outside the web app", () => {
  for (const os of ["ios", "android", "macos", "windows"]) {
    const page = new Page();
    const cleanup = newlineKeys(os, page as never);
    assert.deepEqual(page.listeners, [], os);
    cleanup();
  }
});

test("does nothing on web without a document", () => {
  assert.equal(typeof (globalThis as { document?: unknown }).document, "undefined");
  newlineKeys("web")();
});

test("uses the page's document when none is passed", () => {
  const page = new Page();
  const scope = globalThis as { document?: unknown };
  scope.document = page;
  try {
    const cleanup = newlineKeys("web");
    assert.equal(page.listeners.length, 1);
    const composer = page.focus(new Field(), "one two", 3);
    page.press("j", ctrl);
    assert.equal(composer.value, "one\n two");
    cleanup();
    assert.deepEqual(page.listeners, []);
  } finally {
    delete scope.document;
  }
});

class Transfer extends Map<string, string> {
  setData(type: string, value: string) {
    this.set(type, value);
  }
}

class Paste {
  type: string;
  init: { clipboardData: Transfer; cancelable: boolean };

  constructor(type: string, init: Paste["init"]) {
    this.type = type;
    this.init = init;
  }
}

class Prompt extends Field {
  isContentEditable = true;
  inComposer = true;
  pastes = 0;
  accept = true;

  constructor() {
    super("div", ["data-prompt-editor"]);
  }

  matches(selector: string) {
    if (selector.startsWith("textarea")) return false;
    assert.equal(
      selector,
      '[data-testid="message-input-root"] [data-prompt-editor][contenteditable="true"]:not([aria-readonly="true"])',
    );
    return this.inComposer && this.attrs.includes("data-prompt-editor") && !this.readOnly;
  }

  get childElementCount() {
    return this.value.split("\n").length;
  }

  dispatchEvent({ type, init }: Paste) {
    this.pastes++;
    assert.equal(type, "paste");
    assert.deepEqual(init, { clipboardData: new Transfer([["text/plain", "\n"]]), cancelable: true });
    if (this.accept) this.type(init.clipboardData.get("text/plain")!);
    // Paseo cancels the browser paste even when it rejects the edit.
    return false;
  }
}

function setupPrompt(hosts = 1) {
  const { page } = setup(hosts);
  const prompt = new Prompt();
  page.focus(prompt, "one two", 3);
  const view = { DataTransfer: Transfer, ClipboardEvent: Paste };
  Object.assign(page, {
    defaultView: view,
    getSelection: () => ({ isCollapsed: prompt.selectionStart === prompt.selectionEnd }),
  });
  return { page, prompt, view };
}

test("both shortcuts paste one newline in the prompt, even with three hosts", () => {
  const { page, prompt } = setupPrompt(3);
  prompt.scrollHeight = 400;
  assert.equal(page.press("j", ctrl).defaultPrevented, true);
  assert.equal(page.press("J", { ...ctrl, shiftKey: true }).defaultPrevented, true);
  assert.equal(prompt.value, "one\n\n two");
  assert.equal(prompt.pastes, 2);
  assert.deepEqual(prompt.calls, []);
  assert.deepEqual(page.commands, []);
});

test("replaces a selection even when the paragraph count stays the same", () => {
  const { page, prompt } = setupPrompt(2);
  page.focus(prompt, "one two\nthree four", 3, 13);
  assert.equal(page.press("j", ctrl).defaultPrevented, true);
  assert.equal(prompt.value, "one\n four");
  assert.equal(prompt.selectionStart, 4);
  assert.equal(prompt.pastes, 1);
});

test("takes the key when only a line break was selected", () => {
  const { page, prompt } = setupPrompt(2);
  page.focus(prompt, "one\ntwo", 3, 4);
  assert.equal(page.press("j", ctrl).defaultPrevented, true);
  assert.equal(prompt.value, "one\ntwo");
  assert.equal(prompt.selectionStart, 4);
  assert.equal(prompt.pastes, 1);
});

test("leaves Ctrl+J alone when the editor rejects a paste or the browser lacks clipboard events", () => {
  const { page, prompt, view } = setupPrompt();
  prompt.accept = false;
  assert.equal(page.press("j", ctrl).defaultPrevented, false);
  assert.equal(prompt.pastes, 1);
  Object.assign(view, { ClipboardEvent: undefined });
  assert.equal(page.press("j", ctrl).defaultPrevented, false);
  assert.equal(prompt.value, "one two");
  assert.deepEqual(page.commands, []);
});

test("only the focused, editable prompt in a message box gets a paste", () => {
  const { page, prompt } = setupPrompt();
  for (const props of [{ isContentEditable: false }, { readOnly: true }, { inComposer: false }, { attrs: [] }]) {
    const other = Object.assign(new Prompt(), props);
    page.focus(other);
    assert.equal(page.press("j", ctrl).defaultPrevented, false);
    assert.equal(other.pastes, 0);
  }
  assert.equal(page.press("j", ctrl, prompt).defaultPrevented, false);
  assert.equal(prompt.pastes, 0);
  assert.deepEqual(page.commands, []);
});

test("ignores IME keys, noncancelable events and shortcuts already handled by Paseo", () => {
  const { page, prompt } = setupPrompt();
  for (const flags of [{ isComposing: true }, { keyCode: 229 }, { cancelable: false }, { defaultPrevented: true }]) {
    page.press("j", { ...ctrl, ...flags });
  }
  assert.equal(prompt.pastes, 0);
});
