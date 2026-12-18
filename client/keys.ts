export type Key = { key: string; ctrlKey: boolean; altKey: boolean; metaKey: boolean; isComposing: boolean };

/** Ctrl+J, with or without Shift. Not while an input method (IME) is composing text. */
export function isNewlineKey({ key, ctrlKey, altKey, metaKey, isComposing }: Key): boolean {
  return key.toLowerCase() === "j" && ctrlKey && !altKey && !metaKey && !isComposing;
}
