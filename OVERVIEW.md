# Composer newline

Press **Ctrl+Shift+J** in Paseo's message box to start a new line without sending your message. It works in chats, new agent drafts and the New workspace screen.

The new line replaces any selected text. You can undo it in one step. In a long draft the box scrolls to the new line.

## Shortcuts in Paseo 0.23

With the plugin installed, **Ctrl+Shift+J** works without changing any settings. On Linux and Windows, Paseo uses **Ctrl+J** for **New terminal**. To use **Ctrl+J** for a new line, go to **Settings > Shortcuts > New terminal > … > Clear**. Choose **Rebind** instead to give New terminal another shortcut.

On the web, your browser may take either shortcut first. **Shift+Enter** is Paseo's built-in shortcut for a new line.

## Limits

- Requires Paseo 0.16 or newer on desktop or web. The plugin does nothing on iOS and Android.
- The plugin's shortcuts are fixed. They don't appear in Settings > Shortcuts.
- The plugin only handles keys in an editable message box. It leaves Enter, terminal shortcuts and other inputs alone.
- The plugin relies on Paseo's message box markers and editor behavior. A Paseo update could change either.

In Paseo 0.23, the editor handles the new line as a plain-text paste. This doesn't read or change the system clipboard. The plugin doesn't read your text, save anything or send anything over the network.
