# Story data contracts

Reference for persisted story data, editor model operations and migrations. See [data-model rules](../.claude/rules/data-model.md) for editing conventions. Runtime behaviour is documented in [story runtime contracts](story-runtime.md).

## Core types

- `Node` — a ReactFlow node with `NodeData` (Slate content, path type, actions); always created with `newNode()`. `name` is optional and editor-only — store `undefined`, not a blank string, and label nodes through `getNodeLabel()`. A stored `height` covers the title strip and body; fork and portal ref nodes store none (the canvas derives it with `getFixedNodeHeight`), so clear it when converting to a fork and set one when converting back
- `anchor` and `tags` on `NodeData` are optional hooks for custom CSS (see the [page contract](story-runtime.md#page-contract)); store `undefined`, not `""` or `[]`. Both are CSS identifiers; an anchor is unique within the story (`getAnchorError`) and a tag can't be one of the page's own classes (`getTagError`, `RESERVED_TAGS`). Copies (`cloneNodes`) drop the anchor and keep the tags; Convert to fork drops both, since a fork's Properties tab doesn't show them. Change an anchor with `setAnchor`, which also renames it in custom CSS's `[data-anchor]` selectors (`renameCssHook`) in the same undo step; setting or clearing one leaves the CSS
- End nodes (`isEndNode`) are pathless (`isPathless`): marking deletes outgoing paths, the path type is ignored and On exit never runs, so the Actions tab and canvas show only On enter, which runs before the content as on any node. On exit actions stay stored, hidden, and show again once the node is unmarked
- `Variable` — story state with a `VARIABLE_TYPE` and `initialValue`; created with `createVariable()`. Names can't contain whitespace or `. [ ] { }` (prose reads those as map syntax)
- Renaming a variable (`updateVariable` with a new `name`) rewrites everything that names it, in the same undo step, through `renameVariableReferences`: each `{{…}}` the resolver reads as it (itself, a map, or a map's key variable) in prose, link labels, image URLs and the values, keys and upper ends of conditions and actions, wherever `buildRunStory` reads names, and its `data-var-` hooks (in selectors and `attr()`, in any case, since attribute names ignore it, unless another variable's name differs only in case) and `--var-` hooks in custom CSS. The script keeps the old name, since it can build names at run time. References by id (`{{id}}` from `ValueSelect`, a condition's `variable`) need nothing
- `Action` — modifies a variable on path traversal (SET, APPEND, ADD, SUBTRACT, etc.). `RANDOM` sets a Number to an integer from `value` to `to` (`to` is set on that action only; clear it when the action changes) or a Text to an item of the List in `value`; `SHUFFLE` (List) takes no value
- `Condition` — gates a path or action: a variable test (`variable`, `comparator`, `value`, `key` on a map) or a function condition (`function`, a script function's name, `""` until picked), never both; check with `isFunctionCondition`, create with `newFunctionCondition()`. Code that reads a condition's variable skips function conditions (`getVariableUses`, the deleted-variable and key checks, `buildRunStory`'s id rewrite)

## Numbers

- Number values are expressions typed by name (`{{str}} * 2 + random(1, 6)`); `buildRunStory` rewrites names to ids in action and condition values and `to`, as in keys. Check them with `getExpressionError` (`ValueSelect`, Problems); see [runtime contracts](story-runtime.md)
- `min` / `max` on a Number variable or a Number map (each entry) are optional bounds, absent when unbounded. `fromVariableDraft` rejects an initial value outside them; the runtime clamps, never the editor
- `ACTION.CALL` (**set by function**, on every type and map entries) holds a script function's name in `value`; `getActionRightHandType` returns `"FUNCTION"` for it, which the Actions tab edits with `FunctionSelect`. Switching to or from it clears `value`
- `NodeData.random` (forks only) and `random` on a `conditional` pick randomly among matching paths or branches; store `true` or leave them absent. Convert to node drops `random`. `PathData.weight` is a whole number ≥ 1, absent until typed and read as 1; only a random fork's paths use it (`buildRunStory` drops the rest), and turning random off keeps it. Show shares with `getPathChances` (the percentage when every path matches), and on the canvas only when `hasPathWeights`. Label paths and branches of random ones with `getPathLabel` / `getBranchLabel` (`random`), and let Problems skip their unreachable checks

## Text values

- A Text value (condition, action, list item) can hold newlines. Labels show them as `↵` (`formatValue`, `toOneLine`); prose shows them as line breaks (see [runtime contracts](story-runtime.md))

## Meaning

- `COMPARATOR.MEANS` (**means**, `≈`) is a Text comparator, offered on any Text variable or Text map entry, but never on a `choice` condition or a Choice node's `response` (both are `BUTTON`s). Its value is a Text phrase (`getComparatorRightHandType`)
- `Story.meaningModel` is a `MEANING_MODELS` id (`src/meaning-models.ts`), absent for the first (default) model; read it through `getMeaningModelInfo`, which falls back to the default for an id this build doesn't have. Label it with `MEANING_MODEL_LABEL`
- `Story.meaningThreshold` and `PathOptions.meaningThreshold` are whole percents from 0 to 100, absent when they take the default (the model's `threshold` from `getMeaningModelInfo`, then the story's). `buildRunStory` resolves the story's into `RunStory.meaningThreshold`
- Change the model with `setMeaningModel` (one undo step), never `updateStory`: it also clears the story's and every node's `meaningThreshold`, since a minimum set for one model's scores is wrong for another's
- `MEANING_MODELS` lists **Small** (potion-base-8M, static, MIT) then **Large** (mdbr-leaf-mt, a 6-layer transformer, Apache 2.0). Their files are built by `scripts/build-meaning-model.mjs` from pinned Hugging Face revisions and committed, with their licences in `assets/models/LICENSE.txt` and each entry's `notice`
- `usesMeaning(story)` says whether any path, action or conditional has a `means` condition (exports carry the model only then), and `usesMeaningBeforeReply(story)` whether any tests more than a Text node's reply; `getMeaningPhrases(paths)` lists a node's distinct phrases in path order, as the engine reads them

## Scripts

- `Story.script` is JavaScript run on the story page (see [runtime contracts](story-runtime.md)); absent when blank. `getScriptFunctions(script)` lists the literal names passed to `sequill.define` with their lines — the function pickers, completions and Problems read names from it (`selectScriptFunctionNames` in the editor), so a name built at run time isn't offered. `getScriptProblems` checks syntax (`checkScriptSyntax`: acorn parses it as the story page runs it, a classic script starting on the line after its tag, so a top-level `return` or a `#!` line is an error; the same parser on the desktop and the web), names that clash with built-ins, and sound names passed to `sequill` calls that no sound has

## Prompt

- Stories have no cursor setting: each theme draws its own prompt (see the [page contract](story-runtime.md#page-contract)). `normalizeStory` drops `cursor` from a story saved before, moving a cursor other than the old default `> ` to the end of its custom CSS as `getCursorCss` (`migrateCursor`), so the story keeps its prompt

## Saving

- `normalizeStory` blanks a `title` that isn't text (a hand-written file), so the editor's untitled fallbacks show
- `Story.rememberProgress` is absent when on and stored only as `false`, so stories saved before it existed remember progress. Exports read it (see [saving](story-runtime.md#saving))

## Display formats

- `Story.listFormat` (`ListFormat`: `separator`, `lastSeparator`, `empty`), `Story.numberFormat` (`NumberFormat`: `decimals`, `thousands`, `decimalMark`) and `Story.mapFormat` (`MapFormat`: `keySeparator`, `separator`, `empty`) are each absent when every part takes its default, and each part is absent for its own: a List's `, ` between items, the separator before the last and nothing when empty; a Number as it is (no rounding), no thousands separator and `.`; a Map's `: ` after each key, `, ` between entries and nothing when empty. `decimals` is a whole number from 0 to `MAX_DECIMALS` (10)
- Read them through `getListFormat` / `getNumberFormat` / `getMapFormat`, which fill in the defaults (`getRunDisplay` gathers all three), and change one part with `withFormatPart`, which drops a blank part and the whole format once it's empty. Text parts are kept as typed, spaces included
- They apply only where the reader sees a value: prose and link labels. See [runtime contracts](story-runtime.md)

## Page text

- `Story.language` is a BCP 47 tag for the story page's `<html lang>`, absent for English (picking English stores nothing); `Story.restartLabel` is the Restart button's text, absent for `Restart` (blank or spaces store nothing), and `Story.muteLabel` the same for its mute button. None of them translates the editor or the story: they only say what language the page is in and what its own buttons read
- `Story.errorMessages` are shown at random when a reply matches no path, absent for the page's default (`DEFAULT_ERROR_MESSAGES`). `newStory` saves none and `normalizeStory` drops the English default (or an empty list) that older stories saved (`isDefaultErrorMessages`), so a story that never set its own follows the default. Edited one per line (`formatErrorMessages` / `parseErrorMessages`, blank lines dropped)

## Images

- `Story.images` holds each `StoryImage`: `id`, `name` (unique), `file` (the name it was added from) and `data` (a `data:` URL). The field is absent when the story has none
- An image block holds an image's id in `image`, or the address of a picture on the web in `url`, never both. Deleting an image (`deleteImage`) removes its blocks in the same undo step. Adding a file whose data the story already has uses that image (`addImageFiles`)
- `normalizeStory` moves images embedded in blocks as `data:` URLs, from stories saved before images were shared, into `Story.images` (`shareEmbeddedImages`): one for each distinct picture, named after the first node that shows it, with no `file`
- Copied nodes and copied text carry their images, so another story can add the ones it lacks (`fitClipboardImages`, `mergeImages`). They also carry the open story they came from (`selectClipboardSource`): only there does an image's id alone match, so a paste follows an image replaced since. Anywhere else, copies of the story included, the data must match too

## Sounds

- `Story.sounds` holds each `Sound`: `id`, `name` (unique, used by scripts), `file` (the name it was added from), `data` (a `data:` URL), `duration` in seconds and `volume` in percent, absent for 100. The field is absent when the story has none
- Sound actions (`PLAY_MUSIC`, `PLAY_SOUND`, `STOP_MUSIC`, `SET_MUSIC_VOLUME`) sit in On enter and On exit beside variable actions, hold the sound's id in `sound` and have no `variable`; tell them apart with `isSoundAction`. A `STOP_MUSIC` with no `sound` stops all music, while a blank one is still to be picked; `SET_MUSIC_VOLUME` holds a Number expression in `value`. Deleting a sound leaves its actions, which do nothing and show in Problems
- `getStoryJson` keeps the JSON of the last story it was asked for, since sounds make a story slow to serialize; use it to compare or note a story

## Typewriter

- `Story.typewriter` is stored only as `true`, absent when off; `buildRunStory` passes it on as `RunStory.typewriter` (see [typewriter](story-runtime.md#typewriter))
- `Story.typewriterSpeed` is characters a second, absent for `DEFAULT_TYPEWRITER_SPEED`; `getTypewriterSpeed` fills it in and clamps it to `TYPEWRITER_SPEED_LIMITS`. Turning Typewriter off keeps it

## New stories and nodes

- `newStory(newNodes, newStories)` starts with `newDefaultNode`, persisting New stories settings: meaning model and threshold, typewriter (only true), typewriter speed and remember progress (only false); omit default values.
- `newDefaultNode(defaults)` applies New nodes settings (path type, size, and reply matching flags only when on) both on the canvas and for the initial node.

## Portals

- Portal nodes live in the same flat `story.nodes` array as main-graph nodes, distinguished by `portalMembership`
- A path belongs to a portal if both its source and target have the same `portalMembership` (derived, not stored)
- Key `NodeData` fields: `isPortalRef`, `portalId`, `isPortalEntry`, `isPortalExit`, `portalMembership`
- Portal entry/exit are set by toggling flags on existing nodes, through `setPortalEntry` / `setPortalExit` — no separate factory needed
- Exactly one entry node per portal; multiple exit nodes allowed
- Exits are pathless like end nodes (`isPathless`): marking deletes outgoing paths, the path type is ignored, On exit never runs (the Actions tab and canvas hide it). A node can't be both an exit and an end node. `loadStory` drops paths leaving pathless nodes (`normalizeStory`)
- Nesting is supported — portal ref nodes can appear inside other portals
- `deletePortal` deletes the portal's nodes and their paths in one undo step; refs that call it stay, and the Problems tab reports them

## Prose tags

- `tags` on a text run (`CustomText`) or a text block (`CustomElement` of a `TAGGABLE_BLOCKS` type: paragraph, headings, quote, list item) are classes for custom CSS; lists, conditionals and branches don't take them. Stored sorted and deduplicated (`normalizeTags`), so neighbouring text with equal tags merges, and absent rather than `[]`. Validated by `getTagError`, like node tags
- Edit them through `getSelectionTags` / `setSelectionTags` (`src/utils/proseTags.ts`), which take the range explicitly; text tagging needs an expanded range. `getStoryTags` lists node and prose tags together, through `getContentTags`
- A tag is named across the story, so editing one node's tags never touches custom CSS. Rename one everywhere with `renameTag` (the store's, one undo step; the pure `renameTag` util in `src/utils`): on nodes, on prose text and blocks (kept sorted) and in custom CSS's classes, `[class]` and `[data-tags]` selectors (`renameCssHook`). Renaming onto a tag the story has merges the two, dropping the repeat from `[data-tags="…"]` and `[class="…"]` values (`dedupeCssTag`). A `[class="…"]` value written as prose writes its classes (sorted, none of the page's own) is sorted again after the rename (`renameClassValues`), since prose tags stay sorted; other values rename in place. `getCssHooks` reads names whole, escapes decoded and non-ASCII included, so `.cave\-dark` never renames as `cave`. An attribute value under the `i` flag (`[data-tags~="CAVE" i]`) matches, renames and passes Problems in any case (`CssHookRef.ignoreCase`); other values stay case-sensitive. The flag ignores case, not words: a flagged word stands for the one story tag it matches in any case, and `renameClassValues` and `dedupeCssTag` order and merge by those tags as they are (before the rename for order, after it for repeats), so `dark DARK` keeps both words while both tags remain

## Links

- A link is a choice written in prose: an inline Slate element `{ type: "link", id, children }`. Typing `[[label]]` creates one; the toolbar's Link button wraps or unwraps a selection. Its `id` is unique within the node's content and survives edits to its text, including typing over it. Editing behaviour lives in `withLinks` (`src/utils`): its `normalizeNode` re-ids a duplicate, unwraps a nested link and removes an empty one, so deleting all of a link's text deletes the link. `getContentLinks` skips blank links, which older saved content can hold
- Links aren't stored anywhere else: `getContentLinks(content)` reads them (label = the link's text), `getNodeChoices(data)` gives a node's buttons then links. Read a Choice node's choices through `getNodeChoices`, not `pathOptions.buttons`, wherever a path or condition can select one (path labels, canvas rows, condition and action pickers, Problems)
- Paths select a link like a button: `response` equals its id. Links can be clicked on Choice and Text nodes; on Auto nodes, end nodes and portal exits the Problems tab warns that they can't be
- On a Text node, `response` otherwise holds typed text, so a condition selecting a link is marked `choice: true` (stored only as `true`); create one with `newChoiceCondition(id, pathType)`. The condition picker offers it as a **link** row (`LinkResponseVariable`, given `links` by `ConditionList`). A Choice node's conditions never carry it: changing the path type re-marks the outgoing paths through `markLinkConditions`, in the same undo step. Read a Text node's choices with `getContentLinks`, since its leftover buttons don't show

## Conditional text

- A conditional is a block element `{ type: "conditional", children: branch[] }`; a branch is `{ type: "branch", conditions: Condition[], children: blocks }`. The first branch whose conditions hold shows and the rest don't, as with a node's paths: an empty list always holds, so a later branch without conditions reads **otherwise**. A conditional none of whose branches hold shows nothing
- Conditionals sit at the top level of the content or directly inside a branch, never in a list or quote. `withConditionals` (`src/utils`) keeps that shape: it unwraps a misplaced conditional or branch, moves stray blocks into a neighbouring branch and removes a conditional with no branches. Edit branches through `insertConditional`, `setBranchConditions`, `addBranch` and `removeBranch`
- Conditions read what On enter can (`getActionVariables("enter", …)`), since content shows after On enter: a condition on `response` tests the last reply. Label a branch with `getBranchLabel`
- Code that reads prose as lines walks `getTextBlocks` (every branch's blocks, conditionals flattened); `getConditionals` lists every conditional, nested ones included. `getContentLinks` already includes links in every branch

## Maps

- A `MAP` variable holds entries of one `valueType` (Text, Number, Boolean or List; never Map). `initialValue` is a plain object; build it with own properties (`Object.defineProperty`), so a key like `__proto__` stays an entry
- A condition or action on a map targets one entry through `key`: a string with `{{…}}` filled in at run time, holding a literal (`ada`), a picked variable (`{{id}}`, as `ValueSelect` stores it) or a composite typed by name (`{{x}},{{y}}`). `buildRunStory` rewrites names in keys to ids
- An entry acts as a variable of `valueType`: read operators through `getComparators(type, valueType)` / `getActions(type, valueType)`, which add `EXISTS` / `NOT_EXISTS` and `UNSET` (no right-hand value) for maps. There are no whole-map conditions or actions
- A key never set reads as `getDefaultValue(valueType)` (`""`, `0`, `false`, `[]`)
- Prose: `{{map.key}}` (literal key, everything after the first `.`), `{{map[name]}}` (key from a variable), `{{map}}` (all entries). An exact variable name wins over map syntax. Resolve placeholders through `getProseResolver(variables)`, shared by the text editor, canvas previews, Problems and `buildRunStory`
- Label an entry with `getTargetLabel` (`trust.ada`, `trust[npc]`, `tiles["{{x}},{{y}}"]`), and format its value by `getTargetType`
- The Explorer edits a map's initial value as `key: value; key: value` (key at the first `:`, list items split on `,`), so keys can hold commas

## Comments

- `Story.comments` holds `StoryComment`s, absent when there are none (a command that empties it deletes the key). Create one with `newComment(position, portalMembership?)`: 200×80 (`NEW_COMMENT_SIZE`), never smaller than 120×48 (`MIN_COMMENT_SIZE`). `position` uses the nodes' origin (`x` the horizontal centre, `y` the top)
- `color` is a `COMMENT_COLOR` (self-named, listed in menu order by `COMMENT_COLORS`, labelled by `COMMENT_COLOR_LABEL`), absent for yellow; read it with `getCommentColor` and draw it with `getCommentTone` (a fill and an edge token)
- Comments are free-floating: `portalMembership` names the graph they're in, not a node. The engine, Problems and exports never read them. `deletePortal` deletes the portal's comments; Move to new portal moves selected comments in without counting them towards its one-in, one-out rule
- Text is plain and may be empty (the canvas shows a muted Note to self). Label a comment with `getCommentLabel` (its first line with text)
- Copies (`cloneNodes`) give comments fresh ids and the offset; the clipboard carries them as `comments`, absent in clipboards from before comments

## Display labels

Use `CONNECTIVE_LABEL`, `COMPARATOR_LABEL`, `COMPARATOR_SHORTHAND`, `VARIABLE_TYPE_LABEL`, `ACTION_LABEL` and `ACTION_SHORTHAND` rather than rendering enums. Canvas labels use shorthand; operator menus prefix the label with its symbol when there is one. Actions have one symbol each. The comparator/action and enum suites enforce these contracts.

## Magic Variables

- Special built-in variables: `response`, `lastResponse`, `lastNode`, `nextNode`, and the counters `visits` and `turns` (`COUNTER_MAGIC_VARIABLES`), which every condition can read in any phase. No story variable can take a built-in name (`fromVariableDraft`)
- `visits` is a Map of Numbers keyed by node id: conditions pick the node with `NodeField` (a node, or `{{nextNode}}` for this node), and labels show `visits[Cave]` from `selectNodeLabels` (`NodeLabels`, subscribed with `useShallow`)
- `lastNode` and `nextNode` hold a node id: a condition on them picks its value with the same `NodeField` (a node, or the other node variable as `{{id}}`), and the canvas shows it by label (`last node = Cave`, `?` for a deleted node or none)
- Identified by `isMagic: true` flag — never let users delete or rename them
- `id` is the runtime slot, `name` the `{{…}}` identifier in prose, and `label` the UI text (`last response`, `next node`). Render any variable through `getVariableLabel()`, never `.name`, so magic labels can be translated without breaking prose references
- Several magic variables can share a slot: `ResponseVariable`, `ButtonResponseVariable` and `LastResponseVariable` all have `id: "response"`. On exit lists `response` (a Choice node's is button-typed, holding the button id); On enter lists `lastResponse`, which is Text and holds a Choice's button label, because the engine swaps the id for the label between the two. Likewise `ThisNodeVariable` shares `nextNode`'s slot and prose name: On exit lists it as `next node`, On enter as `this node`, since the engine sets it to the node being entered before On enter runs
- Which magic variables an action group can read comes from `getActionVariables(phase, pathType, variables)`, shared by the Actions tab and the canvas action rows; a condition on `response` is labelled as this node's reply unless that list resolves it to `lastResponse`
- `response` keeps the last reply through nodes that take no input (fork, Auto, portal ref/exit), so `lastResponse` is the last reply given anywhere, not necessarily at the previous node
- A `{{name}}` in prose resolves only for `PROSE_MAGIC_VARIABLES` (`response`, `lastNode`, `nextNode`, `visits`, `turns`) and named story variables, plus map entries (see Maps) — `getProseResolver()`. The text editor and canvas previews render only those as variable chips (braces hidden); anything else stays plain text
