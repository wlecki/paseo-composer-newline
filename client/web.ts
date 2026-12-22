import { isNewlineKey, type Key } from "./keys.ts";

// The plugin compiles without lib.dom (it also loads on iOS and Android), so the DOM it uses is declared here.
type Input = {
  textLength: number;
  selectionStart: number;
  selectionEnd: number;
  setSelectionRange(start: number, end: number): void;
  scrollHeight: number;
  clientHeight: number;
  matches?(selector: string): boolean;
  blur(): void;
  focus(): void;
};
type KeyEvent = Key & {
  target: Input | null;
  defaultPrevented: boolean;
  preventDefault(): void;
};
type Doc = {
  activeElement: unknown;
  addEventListener(type: "keydown", listener: (event: KeyEvent) => void, capture: boolean): void;
  removeEventListener(type: "keydown", listener: (event: KeyEvent) => void, capture: boolean): void;
  execCommand(command: "insertText", showUi: false, text: string): boolean;
};

declare const document: Doc | undefined;

// Paseo's own marker on the message box. It's not a documented plugin API.
const COMPOSER = "textarea[data-composer-input]";

/**
 * Adds a new line at the cursor like typing does: it replaces the selection, can be undone, and Paseo gets its usual
 * input event. Returns false when the box didn't change.
 *
 * There's no fallback on purpose. The other ways to change the text (`value`, `setRangeText`, Paseo's own
 * `insertText`) clear the browser's undo history.
 */
function addNewline(doc: Doc, input: Input): boolean {
  const { textLength, selectionStart } = input;
  try {
    doc.execCommand("insertText", false, "\n");
  } catch {
    return false;
  }
  // Don't trust the command's result: it's false for a read-only box, but true for a box that's full (maxlength).
  // A new line always moves the cursor. The length is checked too, in case something moves the cursor back.
  if (input.selectionStart === selectionStart && input.textLength === textLength) return false;
  // Setting the cursor where it already is ends the undo step, like Shift+Enter does. Without it, undo removes
  // the new line together with the text typed after it.
  input.setSelectionRange(input.selectionStart, input.selectionEnd);
  return true;
}

/**
 * Makes Ctrl+J add a new line in Paseo's message boxes. Terminals and other inputs keep their own Ctrl+J.
 * Does nothing outside the web app (`os` is `Platform.OS`). Returns cleanup.
 */
export function newlineKeys(os: string, doc = typeof document === "undefined" ? undefined : document): () => void {
  if (os !== "web" || !doc) return () => {};
  const onKeyDown = (event: KeyEvent) => {
    // Each connected host runs its own copy of the plugin in the same page. The first copy that adds the line
    // prevents the default, so the others don't add a second one.
    if (event.defaultPrevented || !isNewlineKey(event)) return;
    const input = event.target;
    // The command edits the focused box, so the key has to come from it.
    if (!input?.matches?.(COMPOSER) || doc.activeElement !== input) return;
    // When no line was added (Paseo makes the box read-only while it sends a message), leave the key alone.
    if (!addNewline(doc, input)) return;
    event.preventDefault();
    // The browser doesn't scroll to the cursor after a command, only for real typing and when the box gets focus.
    if (input.scrollHeight > input.clientHeight) {
      input.blur();
      input.focus();
    }
  };
  doc.addEventListener("keydown", onKeyDown, true);
  return () => doc.removeEventListener("keydown", onKeyDown, true);
}
