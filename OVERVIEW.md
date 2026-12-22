# Composer newline (Ctrl+J)

Press **Ctrl+J** in Paseo's message box to start a new line, like in a terminal. **Ctrl+Shift+J** does the same. Enter still sends.

It works like Shift+Enter: it replaces selected text, you can undo it, and in a long draft the box scrolls to the new line. It works in every message box: running agents, new agent drafts and the New workspace screen.

## Setup

There's nothing to set up. Terminals and other text fields keep their own Ctrl+J.

## Limits

- The keys are fixed. They're not listed in Settings > Shortcuts.
- It works in the desktop app. In a web browser these keys are also browser shortcuts, and the browser can take them first.
- On iOS and Android the plugin does nothing.
- While a suggestion list is open (for example after `@`), Ctrl+J still adds a line and closes the list. Shift+Enter picks the suggestion there.
- When the box can't be edited (Paseo locks it while a message is being sent and during dictation), Ctrl+J adds nothing and the plugin leaves the key alone.
- Paseo has no plugin API for keys in the message box, so the plugin finds the box by an internal marker. If a Paseo update changes that marker, Ctrl+J stops adding lines until the plugin is updated. Shift+Enter keeps working.

The plugin only listens for these keys in the message box. It doesn't read your text, saves nothing and sends nothing over the network.
