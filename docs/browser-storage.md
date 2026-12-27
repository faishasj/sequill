# Browser storage and host contracts

Reference for cross-tab storage, recovery, file lifecycle and browser-specific behaviour. See [web rules](../.claude/rules/web.md) for bridge/security conventions and [web hosting](web-hosting.md) for deployment.

## Storage and identity

- Require IndexedDB and Web Locks; `isSupportedBrowser` / `showUnsupportedBrowser` gate editor startup.
- User data lives in localStorage (`USER_DATA_KEY`); stories and recovery in IndexedDB (database `sequill`, stores `stories` and `app`).
- Chromium limits an IndexedDB value to 127 MiB but doesn't count Blobs, so story and recovery text over `MAX_STORED_STRING` characters is stored as a Blob. Write text through `toStoredText` and read it through `readStoredText`, which takes either form.
- `browser:<uuid>` keys replace file paths. `newBrowserStoryKey` / `isBrowserStoryKey` define them. Never display a key; `storyFileName`, `storyDirectory` and `fileNameOf(key, title)` supply display names and no folder. Recent lists all browser stories (`MAX_RECENT_FILES = Infinity`).

## Open, import and save

- Open picks and validates a file with `parseStoryFile` but doesn't store it until `keepOpenedStory` accepts it. A declined import leaves nothing. Keep the copy before loading/marking it saved; list it in Recent once stored. A failed store opens as unsaved with no key.
- The bridge retains several pending imports (`MAX_PENDING_IMPORTS`); a later pick must not discard an earlier pending pick. An evicted pick fails with `importGone`.
- When an import finishes storing, don't replace a story if the user left or another story loaded; ask again if the current story was edited meanwhile. Likewise `useOpenRecent` discards results after leaving the list, a newer click or another load.
- Invalid/unreadable imports return `StoryFileRead` errors named by the actual filename. `isStoryData` checks an object with node/path/variable lists and normalization that doesn't throw; `StoryErrorBoundary` handles stories that cannot render. Missing browser keys return `missing`; `openStoryFile` provides shared error wording.
- Save as creates a new key. Save and Save as are serialized (`queueSave`), so a second Save waits for a new story's first key instead of creating another copy. Ignore a save requested for an obsolete `loadCount`; if a completed write belongs to an old load, list its copy in Recent without changing the current story's path or saved state.
- Update a browser story's Recent title after each successful save (including autosave), preserving its place and star (`setRecentTitle`). Normalize non-text titles to untitled. Download produces a .sequill file; exports download too.
- Delete… confirms actual storage deletion. A failure leaves the row and reports the reason. Use `describeStorageError` for storage failures, including quota.

## Revisions and sequencing

- Every stored story has a revision (`rev`); a bridge remembers the last read/written revision. `writeBrowserStory` compares it **in the same transaction** as its write; stale writes raise `StoryConflictError` instead of overwriting another tab. Autosave reports the failure and retains recovery.
- Deleting a story retains this tab's last revision, so a late autosave cannot resurrect it. Within a tab, sequence writes and read a story only after its pending writes; overlapping saves in one tab do not conflict with each other.
- Recovery includes its original revision (`base`); restore re-establishes it so the restored draft can save after reload.

## Per-tab recovery

- A tab owns `recovery:<session>` in the `app` store. Session lives in sessionStorage (survives reload) and its Web Lock is held while open; a duplicated tab whose copied session is locked starts its own.
- Welcome offers its own recovery copy first. Otherwise it takes over the session of an abandoned copy, holding its lock (`ifAvailable`) from before the read until the tab closes; the copy is never moved. Skip locked, missing or unreadable copies; don't steal from a concurrent reload.
- A tab that can't read its own copy never writes to or clears that key: it takes over another session, or starts a fresh one, then releases the old session's lock so the copy can be tried again. Recovery calls wait for that switch, and sessionStorage follows it.
- IndexedDB cannot write synchronously on unload. `autosaveStoryOnClose` fails on web, so closing with unsaved changes asks rather than assuming the write landed.

## User data and Recent

- Tabs save full user-data snapshots, but persist only their own changes: `mergeUserData` compares the tab's baseline to the requested data and applies those changes over current storage. `applyChanges` merges settings by key, including objects both tabs added from nothing (e.g. `storyExports`). `mergeRecentFiles` merges added/removed rows and changed fields individually.
- Capture the baseline when save is requested, not when the lock is later acquired: an intervening read must not erase a change. Hold `sequill:userData` over read, merge and write, serializing saves across tabs and within the tab.
- On failure keep `unsaved` (stored vs intended data), reapply its delta over current storage on future reads/writes until persisted. Do not revert other tabs' changes.
- Reconcile Recent with held stories (`reconcileRecentFiles`): remove deleted entries, restore missing entries by title and save time. If listing stories fails (`readHeldStories` returns null), keep Recent intact. Unreadable user data counts as absent; a failed reconciliation write still returns the reconstructed list.
- Load user data before first render (`loadUserData`); the app's store then owns it. Stories another tab adds become visible when this tab reloads.

## Lifecycle and errors

- Opening a story replaces Welcome in browser history; Home replaces the editor. Back leaves the page and triggers the unload guard. Leaving the editor writes its last story; Welcome waits for `autosaveSettled` before reading recovery.
- Don't open anything from Welcome until recovery and crash notices have been read/answered (`ready` applies to all entry points). Web starts on Welcome: `install-bridge.ts` drops editor URLs that identify no story.
- Browser has no crash-report files: `logError` is a no-op and `getCrashNotice` returns null. The bug form includes version/browser; no local-crash-report copy. If recovery cannot be written, offer Download alongside Save as (same browser storage); download success cannot be confirmed, so leaving still asks. Successful Save as reports the title, never the key.
