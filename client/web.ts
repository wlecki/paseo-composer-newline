import { isNewlineKey, type Key } from "./keys.ts";

// The plugin compiles without lib.dom (it also loads on iOS and Android), so the DOM it uses is declared here.
type ClipboardData = { setData(type: string, text: string): void };
type Input = {
  isContentEditable: boolean;
  childElementCount: number;
  dispatchEvent(event: unknown): boolean;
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
  keyCode: number;
  cancelable: boolean;
  defaultPrevented: boolean;
  preventDefault(): void;
};
type Doc = {
  activeElement: unknown;
  defaultView: {
    DataTransfer: new () => ClipboardData;
    ClipboardEvent: new (type: "paste", init: { clipboardData: ClipboardData; cancelable: true }) => unknown;
  } | null;
  getSelection(): { isCollapsed: boolean } | null;
  addEventListener(type: "keydown", listener: (event: KeyEvent) => void, capture: boolean): void;
  removeEventListener(type: "keydown", listener: (event: KeyEvent) => void, capture: boolean): void;
  execCommand(command: "insertText", showUi: false, text: string): boolean;
};

declare const document: Doc | undefined;

// Paseo's message box markers aren't part of the plugin API.
const TEXTAREA = "textarea[data-composer-input]";
const PROMPT =
  '[data-testid="message-input-root"] [data-prompt-editor][contenteditable="true"]:not([aria-readonly="true"])';

function pasteNewline(doc: Doc, input: Input): boolean {
  const view = doc.defaultView;
  if (!view) return false;
  const lines = input.childElementCount;
  const selected = doc.getSelection()?.isCollapsed === false;
  try {
    // Paseo gives each paste its own undo step. A synthetic paste leaves the system clipboard alone.
    // Avoid Enter and insertLineBreak here. The editor can replay an earlier Enter as a send.
    const clipboardData = new view.DataTransfer();
    clipboardData.setData("text/plain", "\n");
    input.dispatchEvent(new view.ClipboardEvent("paste", { clipboardData, cancelable: true }));
  } catch {
    return false;
  }
  // A canceled paste can be a no-op. Check the paragraph count or, when replacing a line break,
  // whether the selection collapsed.
  return input.childElementCount !== lines || (selected && doc.getSelection()?.isCollapsed === true);
}

/**
 * In older versions the message box is a textarea. Let the browser handle selection, undo and the input event.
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
    if (!event.cancelable || event.defaultPrevented || event.keyCode === 229 || !isNewlineKey(event)) return;
    const input = event.target;
    if (!input || input !== doc.activeElement) return;
    if (input.isContentEditable && input.matches?.(PROMPT)) {
      if (pasteNewline(doc, input)) event.preventDefault();
      return;
    }
    if (!input.matches?.(TEXTAREA)) return;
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
