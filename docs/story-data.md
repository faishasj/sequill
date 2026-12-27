# Story data

A story is a single `Story` object, defined in [`src/models/`](../src/models/). The editor changes it, a `.sequill` file is the same object saved as JSON, and the Run tab and exports play it. See [story runtime](story-runtime.md) for how it plays.

## What a story holds

```mermaid
erDiagram
    direction LR
    STORY ||--o{ NODE : has
    STORY ||--o{ PATH : has
    STORY ||--o{ VARIABLE : has
    STORY ||--o{ PORTAL : has
    PORTAL |o--o{ NODE : contains
    NODE ||--o{ PATH : "source and target of"
    NODE ||--o{ CONDITION : "shows text if"
    NODE ||--o{ ACTION_GROUP : "On enter, On exit"
    PATH ||--o{ CONDITION : "followed if"
    ACTION_GROUP ||--o{ CONDITION : "runs if"
    ACTION_GROUP ||--o{ ACTION : runs
    CONDITION }o--o| VARIABLE : tests
    ACTION }o--o| VARIABLE : changes
```

The diagram leaves out a story's settings, images, sounds and comments.

- **Nodes** all share one type. Flags in `node.data` make a node a fork, an end node or part of a portal. Its text is a [Slate](https://docs.slatejs.org/) document in `data.content`.
- **Paths** join two nodes. Their order matters: a story follows the first path out of a node whose conditions hold (a random fork picks among them), and a path without conditions always holds.
- **Variables** hold the story's state. A condition or action holds the ID of the variable it tests or changes. Anything an author types, such as `{{name}}` in prose or `{{strength}} * 2` in an action's value, holds names, which `renameVariableReferences` rewrites when a variable is renamed. Story scripts are the exception: they keep the old name, so authors have to update them.
- **Portals** are sections of a story that can be reused. Their nodes and paths sit in the same lists as all the others, and `portalMembership` says which portal a node belongs to.
- **Images** are each kept once, in `Story.images`. An image in a node's content holds the ID of one of these, or the address of a picture on the web.

## Changing the format

People's saved stories have to keep opening, so treat the format as a public contract.

1. Add new fields as optional, and leave them out of the file when they hold their default. Older stories then load without changes.
2. Never rename or remove a saved enum value, such as an `ACTION` or `COMPARATOR`.
3. If older stories need converting, do it in `normalizeStory` ([`src/utils/nodeRoles.ts`](../src/utils/nodeRoles.ts)), which runs whenever a story loads.
4. If the field affects how a story plays, pass it on in `buildRunStory` ([`src/lib/engine.ts`](../src/lib/engine.ts)).
5. If authors can get it wrong, report it in `getStoryProblems` ([`src/utils/getStoryProblems.ts`](../src/utils/getStoryProblems.ts)), which fills the Problems tab.

## Working with stories in code

- Create objects with the factories in `src/models/`, such as `newNode` and `newCondition`, so they get an ID and the right defaults.
- Change the open story only through the store's actions, which make each change undoable. See [editor internals](editor-internals.md#state-and-undo).
- Look in `src/utils/` before reading a story's content yourself. For example, `getNodeChoices` finds a node's buttons and links, and `getTextBlocks` includes text that only shows under a condition.
