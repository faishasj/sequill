# Browser storage

The web version can't save to files, so it keeps stories in the browser. The code is in [`src/web/`](../src/web/), behind the same `window.menuAPI` as the desktop app (see [editor internals](editor-internals.md#desktop-and-web)).

| What | Where |
| --- | --- |
| Stories and recovery copies | IndexedDB |
| Settings and the Recent list | `localStorage` |

A story has a key, `browser:<uuid>`, in place of a file path. Show people its title, never the key.

Chromium limits the size of a value in IndexedDB, but not of a Blob, so very large stories are stored as Blobs. Write the text of a story or recovery copy with `toStoredText`, and read it with `readStoredText` ([`src/web/stored-text.ts`](../src/web/stored-text.ts)), which takes either form.

## Several tabs

Sequill can be open in more than one tab, and the tabs share the same storage. Most of the code here stops one tab from overwriting another's work.

**Stories** have a revision number that goes up with each save. A tab can only save over the revision it last read or wrote. The check and the save happen in one transaction, so no other tab can save in between.

```mermaid
sequenceDiagram
    participant A as Tab A
    participant S as IndexedDB
    participant B as Tab B
    A->>S: Open the story
    S-->>A: Revision 1
    B->>S: Open the story
    S-->>B: Revision 1
    A->>S: Save over revision 1
    S-->>A: Saved as revision 2
    B->>S: Save over revision 1
    S-->>B: Refused, the story has changed
    B->>S: Keep the changes in a recovery copy
```

**Recovery copies** belong to one tab each. A tab holds a [Web Lock](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API) on its copy, so another tab can only take over a copy that no open tab holds.

**Settings** are merged. A tab saves only the values it changed, on top of what's stored at that moment.

## Closing the tab

IndexedDB can't finish a save while a page closes. The editor asks before closing with unsaved changes, rather than trying to save them.

## Testing

`npm run start:web` runs the web version at http://localhost:3100. Tests are in `src/__tests__/web/`. When you change how something is saved, test it with two tabs open and with a save that fails.
