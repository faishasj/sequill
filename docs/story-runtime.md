# Story runtime

The runtime plays a story. The Run tab and exported pages use the same code, in [`src/lib/`](../src/lib/), so a change to how stories play is made once and reaches both.

## From story to page

```mermaid
flowchart LR
    story[Story] -->|buildRunStory| run[RunStory]
    run --> player
    subgraph page [Story page]
        player[Player] -->|reply or timer| engine[Engine]
        engine -->|new state| player
        player --> view[View]
        script[Story script] <--> player
    end
```

| Part | File | What it does |
| --- | --- | --- |
| Engine | `engine.ts` | Compiles a story to a `RunStory` and works out each step |
| Expressions | `runtime.ts` | Evaluates conditions, actions and `{{…}}` in text |
| Player and view | `story-view.ts` | Draws the page and runs the timers |
| Script host | `script-host.ts` | Provides the `sequill` object that story scripts use |
| Run frame | `story-frame.ts` | Connects the player to the editor's Run tab |
| Meaning | `meaning.ts` | Scores how close text is to a phrase in meaning |
| Sound | `sound.ts` | Plays music and sounds |

The engine has no timers and never touches the page. Each of its functions takes a `RunState` and returns a new one, never changing the one it was given. The Run tab relies on this to step back.

## What happens in a step

```mermaid
flowchart TD
    wait([Wait for a reply]) --> match{Does a path match?}
    match -->|No| error[Show an error message] --> wait
    match -->|Yes| exit[Run On exit of the node being left]
    exit --> enter[Run On enter of the next node]
    enter --> show[Show its content, if it has any]
    show --> kind{Kind of node?}
    kind -->|Text or Choice| wait
    kind -->|Auto or fork| next{Does a path match?}
    kind -->|End| stop([Stop])
    next -->|Yes| exit
    next -->|No| stop
```

Content shows after On enter runs, so text and its conditions see any changes On enter made. If a node has a delay, the player waits before showing its content.

### Portals

A portal works like a function call. A portal node on the canvas enters the portal, and the portal's exit returns to that same node, whose paths decide where the story goes next.

```mermaid
flowchart LR
    before[Node] --> ref[Portal node]
    ref -->|enter| entry
    subgraph portal [Portal]
        entry[Entry] --> middle[Node] --> leave[Exit]
    end
    leave -->|return| ref
    ref --> after[Next node]
```

## The Run tab

Story scripts are untrusted: anyone can share a story file. The Run tab plays the story in a sandboxed iframe that can't reach the editor, its storage or the user's files. `RunProvider` and the frame only exchange the messages defined in `story-frame.ts`.

```mermaid
sequenceDiagram
    participant Editor as Editor (RunProvider)
    participant Frame as Run frame
    Frame->>Editor: ready
    Editor->>Frame: style
    Editor->>Frame: start or resume
    loop Each step
        Frame->>Editor: state
    end
    Note over Editor,Frame: When the author edits the story
    Editor->>Frame: story or style
```

Never add `allow-same-origin` to the frame's sandbox, and check where each message came from before acting on it. The web version also serves the frame from its own domain (see [web hosting](web-hosting.md)).

## Exports

`compileStory` ([`src/utils/compileStory.ts`](../src/utils/compileStory.ts)) writes the player into the exported page by calling `.toString()` on its functions. A function embedded this way:

- can't use imports or anything else defined outside it, so pass what it needs as a parameter
- can't use async functions, generators or object rest (`{ a, ...rest }`), which TypeScript compiles to helpers that the page doesn't have

Exports also save the reader's progress in the browser. After a story is updated, `engine.restore` fits an earlier save to the new version.

## What authors rely on

Published stories have custom CSS and scripts that depend on the page. Add to these, but don't rename or remove anything:

- the page's IDs, classes and `data-` attributes, listed in [`src/utils/pageHooks.ts`](../src/utils/pageHooks.ts) and documented under [Style hooks](https://sequill.app/docs/advanced/style-hooks/)
- the `sequill` object, documented in the [scripting API](https://sequill.app/docs/reference/scripting-api/)

## Testing

| To test | Add to |
| --- | --- |
| How a story plays | `src/__tests__/lib/engine.test.ts`, building stories with `fixtures/storyBuilder.ts` |
| Expressions, conditions and actions | `src/__tests__/lib/runtime.test.ts` |
| Exported pages | `src/__tests__/compiler/playStory.test.ts`, which plays real exports |

Then play a story in the Run tab and as an export.
