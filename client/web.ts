import { Platform } from "react-native";
import { isNewlineKey, type Key } from "./keys";

// The plugin compiles without lib.dom (it also loads on iOS and Android), so the DOM it uses is declared here.
type Input = {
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

declare const document: {
  addEventListener(type: "keydown", listener: (event: KeyEvent) => void, capture: boolean): void;
  removeEventListener(type: "keydown", listener: (event: KeyEvent) => void, capture: boolean): void;
  execCommand(command: "insertText", showUi: false, text: string): boolean;
};

// Paseo's own marker on the message box. It's not a documented plugin API.
const COMPOSER = "textarea[data-composer-input]";

/**
 * Makes Ctrl+J add a new line in Paseo's message boxes. Terminals and other inputs keep their own Ctrl+J.
 * Returns cleanup.
 */
export function newlineKeys(): () => void {
  if (Platform.OS !== "web" || typeof document === "undefined") return () => {};
  const onKeyDown = (event: KeyEvent) => {
    // Each connected host runs its own copy of the plugin in the same page. The first copy prevents the default,
    // so the others don't add a second line.
    if (event.defaultPrevented || !isNewlineKey(event) || !event.target?.matches?.(COMPOSER)) return;
    event.preventDefault();
    // Works like typing: it replaces the selection, can be undone, and Paseo gets its usual input event.
    document.execCommand("insertText", false, "\n");
    // The browser doesn't scroll to the cursor after a command, only for real typing and when the box gets focus.
    const input = event.target;
    if (input.scrollHeight > input.clientHeight) {
      input.blur();
      input.focus();
    }
  };
  document.addEventListener("keydown", onKeyDown, true);
  return () => document.removeEventListener("keydown", onKeyDown, true);
}
