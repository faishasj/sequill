# Editor internals

Reference for changes to the editor, desktop host and story themes. Consult the relevant [Claude rules](../.claude/rules/) for conventions, and the source and tests for current implementation details.

## Editor and canvas

- The Zustand slices are user data (persistent preferences, Recent, defaults, per-story export settings), history (commands), story (graph and selection), and layout (transient editor UI). Normalize loaded user data with `normalizeUserData`. Use `selectHasUnsavedChanges` and `markSaved` for the saved baseline rather than undo history.
- `loadStory` clears selection and the active portal and increments `loadCount`; `Stage` keys the canvas by it. A restored recovery copy is unsaved. `StoryErrorBoundary` returns a newly loaded story that cannot render to Welcome as an invalid story; errors after edits go to the app error boundary.
- `Stage` contains the sidebar, canvas, bottom panel and inspector. The inspector shows only for exactly one node and no comments. Use `selectSelectedNodeId` for that case, not the first selected id. See [component rules](../.claude/rules/components.md) for panes, selection actions and shared UI.
- The Explorer nests a portal's rows under each node that places it (`getExplorerRows`); portals the main graph doesn't lead to go in Unused portals. Explorer filters node and portal names/labels, not variables. Tag terms intersect and hide comments. Range and modifier selection are confined to the visible graph; the same actions and context menus serve the Explorer and canvas.
- The Problems tab uses `getStoryProblems` through `selectProblemGroups` / `selectProblemCounts`: errors stop or stall a run; warnings flag likely unintended behaviour. `getVariableUses` shares the scan so deletion warnings agree with unused-variable problems. CSS and script problems come from `getCssHookProblems` and `getScriptProblems`.
- Canvas paths use the same frame geometry as nodes (`routePath.ts`). Footer rows are On enter actions, unwired choices, outgoing paths in evaluation order, then On exit actions. Port positions account for the exit rows. A path selection selects its source for the inspector but highlights the path alone; deletion must not delete the source.
- `portHandles.ts` identifies the source handles: dragging a wired port retargets the path, an unwired choice port wires the choice, and the extra path slot creates an unconditional path. Empty-canvas drops use the Path drop setting (node, fork or Ask); the connection preview and actual creation use the same connection state.
- The store alone owns graph data; React Flow's local changes must not apply removals. Use `getCanvasDeletion` and one undo step; never delete the start node. Selection operations share `useSelectionActions` and pure graph/geometry helpers. Adding or editing a comment commits a single undo step; a draft joins the story only when editing ends.
- Portal extraction (`getPortalExtraction`) accepts at most one selected entry node and one outgoing destination; it rewires through a new ref and silent fork exit. Follow [data-model rules](../.claude/rules/data-model.md) for portal membership, entry/exit, and pathless nodes.
- The Run tab and pop-out share `RunProvider`. Style and Script panes use the common `CodeEditor`; settings opens these panes rather than creating second editors. Consult [runtime rules](../.claude/rules/runtime.md) for the frame and page contracts.
- Export lists what the compiled story contains and warns about Problems without blocking export. `getCompileOptions` maps the selected format to the compiler; `src/export-files.ts` defines ZIP layout. Unsaved stories' export settings are tagged with `loadCount`.

## Saving and recovery

- `useAutosave` mounts once through `useStoryFileHandlers` in `Stage`. `createAutosave` writes after 2 seconds of inactivity, on window blur, and immediately after a load, save or settings change. Saved stories with autosave on write to their file; other unsaved changes (including failed file writes) use the recovery copy. Clear recovery only when nothing remains unsaved.
- `storyFileWrites` (`createStoryFileWrites`) tracks pending writes and what the file holds after they land. A story that looks clean can still need saving if a write of another version is landing, such as undoing to the saved state during autosave.
- New, Open, Save and Save As flush or settle autosave first. New and Open confirm unless settling finds that the file holds the story. Save and Save As run sequentially. Ignore a save requested for an earlier load, and don't let a late write for an old load or a previous file path alter the current editor's path or saved baseline.
- Leaving the editor writes the story it held after pending writes have landed. Welcome waits for that write (`autosaveSettled`) before offering recovery; until crash and recovery notices are answered, it opens no story. Recovery restores unsaved data, not undo history. If neither the file nor recovery storage can keep the story, `getUnkeptStory` retains it with the failure reason and the unload guard stays active.
- On desktop, `beforeunload` attempts a synchronous save (`autosaveStoryOnClose`); Electron's `will-prevent-unload` offers discard only when data cannot be kept. IndexedDB cannot write synchronously, so the browser must ask when closing with unsaved changes. See [web rules](../.claude/rules/web.md) for revisions, per-tab recovery and storage merging.
- Every desktop story/recovery write uses `writeFileAtomic` (`src/file-io.ts`), a temporary file then rename. Writes to one file land in order; the synchronous close write supersedes pending asynchronous ones. The desktop recovery file is `recovery.json` in app data.
- A successful autosave updates the Recent title while preserving place and star. A failed one reports the reason in the error snackbar once and shows Save failed in the status bar.

## Desktop host

The preload exposes `window.menuAPI`; the browser implements the same contract. Keep the desktop-only security and lifecycle behaviour in the main process:

- Block navigation away, new windows and webviews. Frames can load only their own `srcdoc`; HTTPS links open externally, other schemes do not. Keep developer tools development-only.
- A second launch hands the file to the existing app. OS-opened files go through the same unsaved-change check as File > Open. Check file identity with `isSameFile` (device and inode), not path string equality. Files assigned to Welcome just as it closes go back to the editor via `giveBackFileToOpen`.
- `readStoryFile` reports read failures; `parseStoryFile` / `isStoryData` validate the shape enough for loading, and `StoryErrorBoundary` catches invalid data that cannot be drawn.
- Persisted user settings are loaded before the first render; language and appearance changes sync to the main process so native menus, dialogs, window background, icon and zoom follow the editor.
- Update support is limited to packaged macOS and Windows builds with the setting enabled. `src/updates.ts` and `src/index.ts` own the feed, timer and restart lifecycle. macOS installs updates only on signed builds.
- `docs-links.ts` and `app-links.ts` enumerate allowed external documentation and About links. The main process validates the link identifiers rather than taking an arbitrary URL.
- Supported file types, installer associations and launch arguments live in `src/story-files.ts` and `forge.config.ts`.

### Crash handling

Crash reports stay local; Electron's `crashReporter` uses `uploadToServer: false`. `src/crash-reports.ts` owns the bounded JSON error log, home-path scrubbing, session marker and issue-report URL; `src/index.ts` owns the lifecycle and minidumps.

The renderer logs uncaught errors through `watchErrors` / `logError`. Its error boundary stops and waits for autosave before writing recovery; if recovery fails, Save as (or Download on web) is offered and unloading still asks until changes are kept or explicitly discarded. Renderer crashes return to Welcome; repeated crashes in quick succession exit instead of reopening endlessly. A session marker detects abnormal quits.

Welcome shows the crash notice before recovery. Report on GitHub opens the prefilled bug report form for the user to review and submit, never uploading automatically. Story script errors stay in the Run tab's Script pane. The web has no local crash report service; see the web rules.

### Third-party licences

`ThirdPartyLicensesPlugin` (`webpack.licenses.ts`) generates each bundle's licence list from bundled dependencies, including dependencies hidden inside UMD bundles, webpack's runtime, Electron, third-party assets and NOTICE files. Do not maintain the generated list manually. Missing licence files fail the build until `LICENSE_TEXTS` identifies them in `assets/licenses/`.

The dialog merges main, renderer and preload lists; Chromium's own `LICENSES.chromium.html` opens in the browser. Forge copies it into macOS app Resources on packaging (Windows and Linux ship it beside the app). The web build delivers its licence list and meaning models as separate assets.

## Story themes and previews

Story themes are separate from the editor's light/dark/high-contrast appearance. `src/themes/index.ts` is the registry; `Story.theme` stores its id (default `inkwell`), resolved by `getThemeCss`. Do not duplicate the list of themes in documentation.

- The page markup and hooks are a public API: read the [runtime page contract](../.claude/rules/runtime.md#page-contract). Theme CSS precedes custom CSS in both inline and ZIP exports. Page language, direction, Restart label and error text follow the story, not the editor or theme.
- Use `baseCss` and handle every page state, including delay and end (an explicit `content: none` is valid), Restart, input/echo prompts, the typing caret, focus-visible states and scrollbars. Animations/transitions belong under `prefers-reduced-motion: no-preference`. `themes.test.ts` verifies the shared requirements. No theme (`none`) is exempt: its CSS is empty, without `baseCss`, and exports leave out its stylesheet.
- Visual novel/phone/film themes share `sceneCss`. Older entries remain in the DOM (hidden) so their fixed pictures persist until replaced; only the current scene or most recent node during a delay is shown. Keep backgrounds on `html` for the negative-z pictures. Avoid introducing a containing block for fixed images with transform/filter/backdrop-filter unless intentionally constraining the picture (Pocket's phone frame).
- Chatter and Afterhours share `chatCss`, with a sticky title and reply bar; choices appear in the thread. Bitquest and Gloam share `pixelAdventureCss`, with fixed pictures above the status strip and scrolling inside `#stage`. Their `--head-top` / `--strip-h` offsets are available to story scripts.
- Themes load nothing from the network. Fonts are embedded as base64 WOFF2 in `src/themes/fonts` alongside their licences; tests check licences in exports.
- `PagePreview` renders a script-free sandboxed iframe from outside. `StoryPreview` plays to the first wait/end (`getStoryOpening`) without scripts or animations. `ThemePreview` uses the same sample story for each theme; set `picture: true` for themes pinning an image rather than making a separate preview.
- Rebuild app/file icons with `node scripts/generate-icons.mjs` and meaning models with `node scripts/build-meaning-model.mjs` when changing their source inputs.
