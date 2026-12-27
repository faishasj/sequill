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
        player <-->|state and replies| view[View]
        script[Story script] <--> player
        engine -->|calls functions| script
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

The engine has no timers and never touches the page. It never changes the `RunState` it's given: a step returns a new one, and the Run tab relies on this to step back.

## What happens in a step

```mermaid
flowchart TD
    start([Start]) --> enter[Run On enter]
    enter --> show[Show the content, if any]
    show --> kind{Kind of node?}
    kind -->|Text or Choice| wait([Wait for a reply])
    kind -->|Auto or fork| match{Does a path match?}
    kind -->|Portal node or exit| portals[See Portals below]
    kind -->|End| stop([Stop])
    wait --> match
    match -->|Yes| exit[Run On exit, then go to the next node]
    exit --> enter
    match -->|No, after a reply| error[Show an error message]
    error --> wait
    match -->|No, without a reply| stop
```

Content shows after On enter runs, so text and its conditions see any changes On enter made. If a node has a delay, the player waits before showing its content.

### Portals

A portal works like a function call. A portal node on the canvas enters the portal, and the portal's exit returns to that same node, whose paths decide where the story goes next. The portal node's On exit runs then, when the story returns, not when it enters the portal. The exit's own On exit never runs.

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

Story scripts are untrusted: anyone can share a story file. The Run tab plays the story in a sandboxed iframe that can't reach the editor, its storage or the user's files. `RunProvider` and the frame only talk by messages, which are defined in `story-frame.ts`. The web version first exchanges two more, to give the frame its page (see `src/web/run/index.html`).

```mermaid
sequenceDiagram
    participant Editor as Editor<br/>(RunProvider)
    participant Frame as Run frame
    opt On the web
        Frame->>Editor: loaded
        Editor->>Frame: document
    end
    Frame->>Editor: ready
    Editor->>Frame: style
    Editor->>Frame: start or resume
    loop Each step
        Frame->>Editor: state
    end
    alt The author edits the script
        Editor->>Frame: stop
        Note over Editor,Frame: The frame reloads, as above
    else The author edits anything else
        Editor->>Frame: story or style
    end
```

Never add `allow-same-origin` to the frame's sandbox, and check where each message came from before acting on it. The web version also serves the frame from its own domain (see [web hosting](web-hosting.md)).

## Exports

`compileStory` ([`src/utils/compileStory.ts`](../src/utils/compileStory.ts)) writes the player into the exported page by calling `.toString()` on its functions. A function embedded this way:

- can't use imports or anything else defined outside it, so pass what it needs as a parameter
- can't use async functions, generators or object rest (`{ a, ...rest }`), which TypeScript compiles to helpers that the page doesn't have

Exports also save the reader's progress in the browser. After a story is updated, `engine.restore` fits an earlier save to the new version.

## What authors rely on

Published stories, and readers' progress in them, depend on these. Add to them, but don't change or remove what's there:

- the page's IDs, classes and `data-` attributes, listed in [`src/utils/pageHooks.ts`](../src/utils/pageHooks.ts) and documented under [Style hooks](https://sequill.app/docs/advanced/style-hooks/)
- the `sequill` object, documented in the [scripting API](https://sequill.app/docs/reference/scripting-api/)
- the `sequill-picture:` references that stand in for a story's images, made by `getImageReference` ([`src/utils/images.ts`](../src/utils/images.ts)). Readers' saves hold them, so the same image must always get the same reference
- the `sequill:<startNodeId>` key that readers' progress is saved under, made by `getSaveKey` in `compileStory.ts`. If it changes, every reader loses their place

## Testing

| To test | Add to |
| --- | --- |
| How a story plays | `src/__tests__/lib/engine.test.ts`, building stories with `fixtures/storyBuilder.ts` |
| Expressions, conditions and actions | `src/__tests__/lib/runtime.test.ts` |
| Exported pages | `src/__tests__/compiler/playStory.test.ts`, which plays real exports |

Then play a story in the Run tab and as an export.
