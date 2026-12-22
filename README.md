# Paseo composer newline (Ctrl+J)

A [Paseo](https://paseo.sh) plugin. Press **Ctrl+J** (or **Ctrl+Shift+J**) in the message box to start a new line, like in a terminal. Enter still sends.

It works like Shift+Enter: it replaces selected text, you can undo it, and in a long draft the box scrolls to the new line. Terminals and other text fields keep their own Ctrl+J.

Works in the desktop app. Needs Paseo 0.16 or newer.

## Limits

- The keys are fixed. They're not listed in Settings > Shortcuts.
- In a web browser these keys are also browser shortcuts, and the browser can take them first.
- On iOS and Android the plugin does nothing.
- While a suggestion list is open (for example after `@`), Ctrl+J still adds a line and closes the list. Shift+Enter picks the suggestion there.
- When the box can't be edited (Paseo locks it while a message is being sent and during dictation), Ctrl+J adds nothing and the plugin leaves the key alone.
- Paseo has no plugin API for keys in the message box, so the plugin finds the box by an internal marker. If a Paseo update changes it, Ctrl+J stops adding lines until the plugin is updated.

## Install

```bash
paseo plugin install github:wlecki/paseo-composer-newline
```

## License

MIT
