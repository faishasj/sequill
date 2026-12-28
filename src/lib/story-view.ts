import type { createEngine, Engine, MusicChange, OutputEntry, RunState, RunStory } from "./engine";
import type { createRuntimeScope } from "./runtime";
import type { createScriptHost, ScriptNodeInfo } from "./script-host";
import type { createMeaningModel, decodeMeaningModel, MeaningModel } from "./meaning";
import type { createSoundPlayer } from "./sound";
import { getSoundIconHtml } from "./sound";

export const DEFAULT_RESTART_LABEL = "Restart";
export const DEFAULT_MUTE_LABEL = "Mute";

/**
 * Public page hooks (`src/utils/pageHooks.ts`): change ids, classes and attributes only additively.
 * `restart` and `mute` are HTML; without `mute` the page has no sound button.
 */
export const getStoryBodyHtml = (
  title: string,
  blurb: string,
  restart = DEFAULT_RESTART_LABEL,
  mute?: string,
): string => `
    <div id="container">
      <div id="content">
        <div id="title">${title}</div>
        <div id="blurb">${blurb}</div>${
          mute === undefined
            ? ""
            : `
        <button id="sound" type="button" aria-label="${mute}" aria-pressed="false">${getSoundIconHtml(false)}</button>`
        }
        <button id="restart" type="button">${restart}</button>
        <div id="stage">
          <div id="output"></div>
          <div id="input" style="display:none">
            <div id="textrow">
              <div id="cursor"></div>
              <input id="text" autofocus>
            </div>
            <div id="buttons"></div>
          </div>
        </div>
      </div>
    </div>`;

export type StoryView = ReturnType<typeof createStoryView>;

/** What the reader asks of the run: a reply (typed, or a choice's id), to start over, or to show text still typing. */
export interface StoryViewActions {
  submit: (reply: string) => void;
  restart: () => void;
  skip: () => void;
}

export interface StoryViewEvents {
  entry?: (element: Element, info: ScriptNodeInfo) => void;
  render?: (info: ScriptNodeInfo & { state: string }) => void;
}

/** Embedded via `.toString()`; no external references. */
export const createStoryView = (doc: Document, actions: StoryViewActions, events?: StoryViewEvents) => {
  const output = doc.getElementById("output");
  const input = doc.getElementById("input");
  const textrow = doc.getElementById("textrow");
  const text = doc.getElementById("text") as HTMLInputElement;
  const buttons = doc.getElementById("buttons");
  const restart = doc.getElementById("restart");
  let drawn: OutputEntry[] = [];
  let pageNames: string[] = [];
  /** Text not yet typed, in order: each emptied text node is followed by a hidden span holding its text. */
  let untyped: { text: Text; rest: HTMLElement; entry: Element }[] = [];
  /** `.caret`: an empty span after the text typing now, for themes to draw a caret; detached while nothing types. */
  const caret = doc.createElement("span");
  caret.className = "caret";
  caret.setAttribute("aria-hidden", "true");

  /** Where the latest step starts on the page: `render` never scrolls it out of sight above. */
  let stepStart: Element = null;
  /** The element `follow` last scrolled and where it left it, so a resize knows whether the reader has scrolled since. */
  let followed: { box: Element; top: number } = null;

  /** The nearest of `#output` and its ancestors that a theme lets scroll and that overflows, or null for the page. */
  const scroller = () => {
    const win = doc.defaultView;
    for (let el = output; el && el !== doc.body; el = el.parentElement) {
      const overflow = win.getComputedStyle(el).overflowY;
      if ((overflow === "auto" || overflow === "scroll") && el.scrollHeight > el.clientHeight) return el;
    }
    return null;
  };

  /** How far `box` (null for the page) is scrolled. Exports may render in quirks mode, so the page is read through the window. */
  const scrolledOf = (box: Element) => (box ? box.scrollTop : doc.defaultView.pageYOffset);

  const topOf = (el: Element) => (el && el.isConnected && el.getClientRects().length ? el.getBoundingClientRect().top : null);

  /**
   * Follow typing or the end without scrolling the first unread text above the viewport. On a new step,
   * scroll back to that text if needed. Respect the theme's scroll-padding.
   */
  const follow = (start: number, reveal: boolean) => {
    if (!output.isConnected) return;
    const win = doc.defaultView;
    const box = scroller();
    const style = win.getComputedStyle(box || doc.documentElement);
    const edge = box ? box.getBoundingClientRect().top + box.clientTop : 0;
    const height = box ? box.clientHeight : win.innerHeight;
    const full = box ? box.scrollHeight : Math.max(doc.documentElement.scrollHeight, doc.body.scrollHeight);
    const scrolled = scrolledOf(box);
    const top = edge + (parseFloat(style.scrollPaddingTop) || 0);
    const bottom = edge + height - (parseFloat(style.scrollPaddingBottom) || 0);
    let by = untyped.length
      ? Math.max(0, caret.getBoundingClientRect().bottom - bottom)
      : Math.max(0, full - height - scrolled);
    if (start !== null) {
      by = Math.min(by, start - top);
      if (!reveal) by = Math.max(0, by);
    }
    if (by) {
      if (box) box.scrollTop = scrolled + by;
      else win.scrollTo(0, scrolled + by);
    }
    followed = { box, top: scrolledOf(box) };
  };

  /** Follow on initial layout or resize unless the reader has scrolled away. */
  const onResize = () => {
    if (!followed || scrolledOf(followed.box) === followed.top) follow(untyped.length ? null : topOf(stepStart), false);
  };

  const placeCaret = () => {
    if (untyped.length) untyped[0].rest.parentNode.insertBefore(caret, untyped[0].rest);
    else caret.remove();
  };

  const escapeHtml = (value: string) =>
    value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  /** `data-state` values: the reader-facing names of `RunState.inputMode`. */
  const STATES: Record<string, string> = {
    text: "text",
    button: "choice",
    auto: "auto",
    pending: "delay",
    ended: "ended",
  };

  const setData = (el: Element, name: string, value: string) => {
    if (value) el.setAttribute(name, value);
    else el.removeAttribute(name);
  };

  /** Writes `data-var-<name>` for every page variable, and `--var-<name>` for numbers; clears names no longer written. */
  const setVariables = (state: RunState, story: RunStory) => {
    const body = doc.body;
    const names: string[] = [];
    story.pageVariables.forEach((v) => {
      const variable = state.variables[v.id];
      if (!variable) return;
      const value = variable.value;
      body.setAttribute("data-var-" + v.name, Array.isArray(value) ? value.join(" ") : String(value));
      if (variable.type === "NUMBER") body.style.setProperty("--var-" + v.name, String(value));
      else body.style.removeProperty("--var-" + v.name);
      names.push(v.name);
    });
    pageNames.forEach((name) => {
      if (names.indexOf(name) !== -1) return;
      body.removeAttribute("data-var-" + name);
      body.style.removeProperty("--var-" + name);
    });
    pageNames = names;
  };

  const nodeInfo = (nodeId: string, story: RunStory): ScriptNodeInfo => {
    const node = story.nodes[nodeId];
    return { nodeId, anchor: node ? node.anchor : undefined, tags: ((node && node.tags) || []).slice() };
  };

  const withImages = (html: string, story: RunStory) =>
    html.replace(/<img src="sequill-picture:([^"]*)">/g, (_tag, reference) =>
      story.images[reference] ? `<img src="${escapeHtml(story.images[reference])}">` : "",
    );

  /** A node deleted mid-run in the Run tab is missing from `story`; its entries keep only the `node` class. */
  const entryHtml = (entry: OutputEntry, story: RunStory) => {
    switch (entry.type) {
      case "user-response":
        return `<div class="previousResponse"><p>${escapeHtml(entry.content)}</p></div>`;
      case "error":
        return `<div class="node errorMessage"><p>${entry.content}</p></div>`;
      default: {
        const node = story.nodes[entry.nodeId];
        const tags = escapeHtml(((node && node.tags) || []).join(" "));
        const anchor = node && node.anchor ? ` data-anchor="${escapeHtml(node.anchor)}"` : "";
        const tagData = tags ? ` data-tags="${tags}"` : "";
        return `<div class="node${tags ? " " + tags : ""}" id="${entry.nodeId}"${anchor}${tagData}>${withImages(entry.content, story)}</div>`;
      }
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Enter" || e.isComposing) return;
    const reply = text.value;
    text.value = "";
    actions.submit(reply);
  };
  /** Set when the reader picks a choice from the keyboard, so the next step's choices take focus. */
  let pickedByKey = false;
  const onClick = (e: MouseEvent) => {
    const button = (e.target as Element).closest("button");
    if (!button) return;
    // A click raised by Enter or Space on a button has no click count.
    pickedByKey = e.detail === 0;
    actions.submit(button.value);
  };
  /** Arrow keys step through the choices in list order, whatever the layout; Left and Right flip right to left. */
  const onArrowKey = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const target = e.target as Element;
    if (target !== doc.body && target !== doc.documentElement && !buttons.contains(target)) return;
    if (buttons.style.display === "none") return;
    const choices = buttons.querySelectorAll("button");
    if (!choices.length) return;
    const rtl = doc.defaultView.getComputedStyle(buttons).direction === "rtl";
    const steps: Record<string, number> = {
      ArrowUp: -1,
      ArrowDown: 1,
      ArrowLeft: rtl ? 1 : -1,
      ArrowRight: rtl ? -1 : 1,
    };
    const step = steps[e.key];
    if (!step) return;
    e.preventDefault();
    const index = Array.prototype.indexOf.call(choices, doc.activeElement);
    const next =
      index === -1 ? (step > 0 ? 0 : choices.length - 1) : Math.max(0, Math.min(choices.length - 1, index + step));
    choices[next].focus();
  };
  /** Only links holding an `href` are live; `render` sets it on the current node's links. */
  const onLinkClick = (e: MouseEvent) => {
    const link = (e.target as Element).closest("a.link");
    if (!link) return;
    e.preventDefault();
    if (link.hasAttribute("href")) actions.submit(link.getAttribute("data-choice"));
  };
  /** Runs in the capture phase, so text typing before a click or key shows before it acts. */
  const onSkip = (e: Event) => {
    if (e.type === "keydown" && /^(Shift|Control|Alt|Meta)$/.test((e as KeyboardEvent).key)) return;
    const target = e.target as Element;
    if (target.closest && target.closest("#sound")) return;
    actions.skip();
  };
  text.addEventListener("keydown", onKeyDown);
  buttons.addEventListener("click", onClick);
  output.addEventListener("click", onLinkClick);
  restart.addEventListener("click", actions.restart);
  doc.addEventListener("click", onSkip, true);
  doc.addEventListener("keydown", onSkip, true);
  doc.addEventListener("keydown", onArrowKey);
  doc.defaultView.addEventListener("resize", onResize);

  /** Hidden spans reserve the text's height while it types out. */
  const holdText = (entry: Element) => {
    const walker = doc.createTreeWalker(entry, NodeFilter.SHOW_TEXT);
    const texts: Text[] = [];
    while (walker.nextNode()) if ((walker.currentNode as Text).data) texts.push(walker.currentNode as Text);
    texts.forEach((t) => {
      const rest = doc.createElement("span");
      rest.style.visibility = "hidden";
      rest.textContent = t.data;
      t.data = "";
      t.parentNode.insertBefore(rest, t.nextSibling);
      untyped.push({ text: t, rest, entry });
    });
    if (texts.length) entry.classList.add("typing");
    placeCaret();
  };

  /** Shows up to `count` more characters, never half a surrogate pair; true while text is left. */
  const type = (count: number) => {
    for (let n = 0; n < count && untyped.length; n++) {
      const item = untyped[0];
      const rest = item.rest.textContent;
      const code = rest.charCodeAt(0);
      const size = code >= 0xd800 && code <= 0xdbff && rest.length > 1 ? 2 : 1;
      item.text.data += rest.slice(0, size);
      if (rest.length > size) {
        item.rest.textContent = rest.slice(size);
      } else {
        item.rest.remove();
        untyped.shift();
        if (!untyped.length || untyped[0].entry !== item.entry) item.entry.classList.remove("typing");
      }
    }
    placeCaret();
    follow(null, false);
    return untyped.length > 0;
  };

  const finishTyping = () => {
    const unseen = untyped.length ? topOf(caret) : null;
    untyped.forEach((item) => {
      item.text.data += item.rest.textContent;
      item.rest.remove();
      item.entry.classList.remove("typing");
    });
    untyped = [];
    caret.remove();
    if (unseen !== null) follow(unseen, false);
  };

  /**
   * Animate new entries unless reduced motion is requested; redraw if the log is replaced. Finish prior
   * typing before appending.
   */
  const render = (state: RunState, story: RunStory, focus = true, animate = false) => {
    const log = state.outputLog;
    const continues =
      drawn.length <= log.length &&
      (drawn.length === 0 || log[drawn.length - 1] === drawn[drawn.length - 1]);
    if (!continues) {
      output.innerHTML = "";
      drawn = [];
      untyped = [];
      caret.remove();
      stepStart = null;
    }
    const adds = drawn.length < log.length;
    if (adds) finishTyping();
    const typewriter =
      adds &&
      animate &&
      story.typewriter &&
      !doc.defaultView.matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (let i = drawn.length; i < log.length; i++) {
      output.insertAdjacentHTML("beforeend", entryHtml(log[i], story));
      const el = output.lastElementChild;
      if (events && events.entry && log[i].type === "node-content") events.entry(el, nodeInfo(log[i].nodeId, story));
      if (typewriter && log[i].type !== "user-response") holdText(el);
    }
    drawn = log;
    // The latest step starts at the reader's latest reply (Auto nodes and delays carry it on), or at the opening.
    if (adds) {
      let start = log.length - 1;
      while (start > 0 && log[start].type !== "user-response") start--;
      stepStart = output.children[start];
    }

    const current = story.nodes[state.currentNodeId];
    setData(doc.body, "data-anchor", (current && current.anchor) || "");
    setData(doc.body, "data-tags", ((current && current.tags) || []).join(" "));
    setData(doc.body, "data-state", STATES[state.inputMode]);
    setVariables(state, story);

    const mode = state.inputMode;
    const live = output.querySelectorAll("a.link[href]");
    for (let i = 0; i < live.length; i++) live[i].removeAttribute("href");
    const previous = output.querySelector(".node.current");
    if (previous) previous.classList.remove("current");
    let last = log.length - 1;
    while (last >= 0 && log[last].type !== "node-content") last--;
    if (mode !== "pending" && last >= 0 && log[last].nodeId === state.currentNodeId) {
      const entry = output.children[last];
      entry.classList.add("current");
      if (mode === "button" || mode === "text") {
        const links = entry.querySelectorAll("a.link");
        for (let i = 0; i < links.length; i++) links[i].setAttribute("href", "#");
      }
    }

    const mayFocus = focus || doc.hasFocus();
    const hasButtons = mode === "button" && state.buttons.length > 0;
    input.style.display = mode === "text" || hasButtons ? "" : "none";
    textrow.style.display = mode === "text" ? "" : "none";
    buttons.style.display = hasButtons ? "" : "none";
    const held = buttons.contains(doc.activeElement) ? (doc.activeElement as HTMLButtonElement).value : null;
    buttons.innerHTML = state.buttons
      .map((b) => `<button type="button" id="${b.id}" value="${b.id}">${b.label}</button>`)
      .join("");
    if (mode === "text" && mayFocus) text.focus({ preventScroll: true });
    if (hasButtons) {
      let kept: HTMLElement = null;
      for (let i = 0; i < buttons.children.length; i++) {
        if ((buttons.children[i] as HTMLButtonElement).value === held) kept = buttons.children[i] as HTMLElement;
      }
      if (kept) kept.focus({ preventScroll: true });
      else if (pickedByKey && mayFocus) (buttons.firstElementChild as HTMLElement).focus({ preventScroll: true });
    }
    if (mode === "text" || hasButtons) pickedByKey = false;
    follow(topOf(stepStart), adds);
    if (events && events.render) {
      const info = nodeInfo(state.currentNodeId, story);
      events.render({ nodeId: info.nodeId, anchor: info.anchor, tags: info.tags, state: STATES[mode] });
    }
  };

  const holdReply = (reply: string | null) => {
    text.value = reply === null ? "" : reply;
    text.readOnly = reply !== null;
  };

  const destroy = () => {
    text.removeEventListener("keydown", onKeyDown);
    buttons.removeEventListener("click", onClick);
    output.removeEventListener("click", onLinkClick);
    restart.removeEventListener("click", actions.restart);
    doc.removeEventListener("click", onSkip, true);
    doc.removeEventListener("keydown", onSkip, true);
    doc.removeEventListener("keydown", onArrowKey);
    doc.defaultView.removeEventListener("resize", onResize);
  };

  return { render, type, typing: () => untyped.length > 0, finishTyping, holdReply, destroy };
};

export type StateCause = "start" | "resume" | "reply" | "advance" | "reveal" | "script";

export type Player = ReturnType<typeof createPlayer>;

/**
 * Delays and Auto timers begin after typing. Queue script changes until rendering finishes; warm
 * meaning embeddings before submitting. Embedded via `.toString()`.
 */
export const createPlayer = (
  engine: Engine,
  view: StoryView,
  onState: (state: RunState, cause: StateCause) => void,
  onError: (message: string) => void,
  onRestart: () => void,
  warm: (texts: string[], done: () => void) => void = (_texts, done) => done(),
  onPlay: (soundId: string) => void = () => undefined,
) => {
  let story: RunStory;
  let state: RunState | null = null;
  let timer: ReturnType<typeof setTimeout>;
  let focus = true;
  let rendering = false;
  let queue: (() => void)[] = [];
  /** True while `timer` is the typewriter's tick rather than the step's delay or Auto timer. */
  let typing = false;
  /** The fraction of a character left over from the last tick. */
  let owed = 0;
  /** The state a reply waiting for its texts to be embedded was sent from; other replies are ignored meanwhile. */
  let replying: RunState | null = null;
  /** True while handlers run for a resumed state, which already holds the music and has played its sounds. */
  let resuming = false;
  const ignore = (): void => undefined;

  /** `animate` types new entries out; a resumed state and an edited story show whole. */
  const draw = (animate: boolean) => {
    rendering = true;
    try {
      view.render(state, story, focus, animate);
    } finally {
      rendering = false;
    }
  };

  /** Starts the step's timer, which reads the latest state when it fires. */
  const schedule = () => {
    if (state.inputMode === "pending") {
      timer = setTimeout(() => go(engine.reveal(state), "reveal"), state.pending.delay);
    } else if (state.inputMode === "auto") {
      timer = setTimeout(() => go(engine.advance(story, state), "advance"), 0);
    }
  };

  const tickLength = () => Math.max(16, Math.ceil(1000 / story.typewriterSpeed));

  const tick = () => {
    owed += (story.typewriterSpeed * tickLength()) / 1000;
    const count = Math.floor(owed);
    owed -= count;
    if (view.type(count)) {
      timer = setTimeout(tick, tickLength());
    } else {
      typing = false;
      schedule();
    }
  };

  const stopReplying = () => {
    if (!replying) return;
    replying = null;
    view.holdReply(null);
  };

  const go = (next: RunState, cause: StateCause) => {
    const jumped = cause === "start" || cause === "resume";
    if (replying && (jumped || next.currentNodeId !== replying.currentNodeId || next.inputMode !== replying.inputMode)) {
      stopReplying();
    }
    if (cause !== "script") resuming = cause === "resume";
    state = next;
    draw(cause !== "resume");
    onState(state, cause);
    warm(engine.meaningTexts(story, state), ignore);
    // A script's change keeps the step's timer (or the typing before it).
    if (cause !== "script") {
      clearTimeout(timer);
      typing = view.typing();
      owed = 0;
      if (typing) timer = setTimeout(tick, tickLength());
      else schedule();
    }
    const waiting = queue;
    queue = [];
    waiting.forEach((fn) => fn());
    if (cause === "resume") resuming = false;
  };

  const skip = () => {
    if (!typing) return;
    view.finishTyping();
    clearTimeout(timer);
    typing = false;
    schedule();
  };

  const later = (fn: () => void) => {
    if (rendering) queue.push(fn);
    else fn();
  };

  /** Submits `reply` once its texts are embedded, unless the run has moved on meanwhile. */
  const submit = (reply: string) => {
    if (!state || replying) return;
    const asked = state;
    replying = asked;
    warm(engine.meaningTexts(story, state, reply), () => {
      if (replying !== asked) return;
      stopReplying();
      const next = engine.submit(story, state, reply);
      if (next !== state) go(next, "reply");
    });
    if (replying === asked) view.holdReply(reply);
  };

  return {
    story: () => story,
    state: () => state,
    start: (s: RunStory, nodeId?: string) => {
      story = s;
      go(engine.start(story, nodeId), "start");
    },
    resume: (s: RunStory, saved: RunState) => {
      story = s;
      go(saved, "resume");
    },
    /** Resumes a state saved from an earlier version of the story, fitted to it; false when it no longer fits. */
    restore: (s: RunStory, saved: RunState): boolean => {
      const restored = engine.restore(s, saved);
      if (!restored) return false;
      story = s;
      go(restored, "resume");
      return true;
    },
    setStory: (s: RunStory) => {
      story = s;
      if (!state) return;
      draw(false);
      // Every edit redraws the page: running what the "render" handlers queued would repeat it each time.
      queue = [];
      warm(engine.meaningTexts(story, state), ignore);
    },
    setFocus: (allowed: boolean) => {
      focus = allowed;
    },
    stop: () => {
      clearTimeout(timer);
      typing = false;
      replying = null;
      state = null;
    },
    submit,
    skip,
    set: (id: string, value: unknown, name: string) =>
      later(() => {
        if (!state) return;
        const next = engine.setVariable(story, state, id, value);
        if (next) go(next, "script");
        else onError(`set("${name}") got a value of the wrong type`);
      }),
    reply: (text: string) =>
      later(() => {
        if (!state) return;
        const id = engine.choiceId(story, state, text);
        submit(id === undefined ? text : id);
      }),
    restart: () => later(onRestart),
    play: (soundId: string) => {
      if (!resuming) later(() => onPlay(soundId));
    },
    changeMusic: (change: MusicChange) => {
      if (resuming) return;
      later(() => {
        const next = state && engine.changeMusic(state, change);
        if (next === state) return;
        // No render: a "render" handler that changes the music would run again.
        state = next;
        onState(state, "script");
      });
    },
  };
};

/** The factories a story page assembles its player from, embedded with `.toString()`. */
export interface PlayerParts {
  createRuntimeScope: typeof createRuntimeScope;
  createEngine: typeof createEngine;
  createStoryView: typeof createStoryView;
  createPlayer: typeof createPlayer;
  createScriptHost: typeof createScriptHost;
  createMeaningModel: typeof createMeaningModel;
  decodeMeaningModel: typeof decodeMeaningModel;
  createSoundPlayer: typeof createSoundPlayer;
  getSoundIconHtml: typeof getSoundIconHtml;
}

/**
 * Build the engine/player and expose `sequill` before the story script runs. Without a model, `means`
 * matches like `=`.
 */
export const assemblePlayer = (
  parts: PlayerParts,
  doc: Document,
  random: () => number,
  onState: (state: RunState, cause: StateCause) => void,
  onError: (message: string) => void,
  onRestart: () => void,
  meaning: () => MeaningModel | null,
  onMuted: (muted: boolean) => void,
  whenMeaningLoaded: (done: () => void) => void = (done) => done(),
) => {
  const script = parts.createScriptHost(random, onError);
  (doc.defaultView as unknown as { sequill: unknown }).sequill = script.sequill;
  const host = Object.assign({}, script.host, {
    similarity: (reply: string, phrases: string[]) => {
      const model = meaning();
      return model ? model.similarity(reply, phrases) : null;
    },
  });
  const engine = parts.createEngine(parts.createRuntimeScope(host));
  const view = parts.createStoryView(
    doc,
    { submit: (reply) => player.submit(reply), restart: () => player.restart(), skip: () => player.skip() },
    {
      entry: (element, info) => script.emit("entry", [element, info]),
      render: (info) => script.emit("render", [info]),
    },
  );
  const warm = (texts: string[], done: () => void) => {
    if (!texts.length) {
      done();
      return;
    }
    whenMeaningLoaded(() => {
      const model = meaning();
      if (model) model.warm(texts, done);
      else done();
    });
  };
  const sound = parts.createSoundPlayer(doc, parts.getSoundIconHtml, () => player.story(), onMuted, onError);
  const onStep = (state: RunState, cause: StateCause) => {
    sound.update(state.music || [], state.cues || [], cause);
    onState(state, cause);
  };
  const player: Player = parts.createPlayer(engine, view, onStep, onError, onRestart, warm, sound.play);
  script.connect(player);
  return Object.assign({ sound }, player);
};

/**
 * Export entry point: start after the story script on DOMContentLoaded. Resume from storage when
 * available; restart clears it and reloads. Model failures fall back to `=`. Embedded via `.toString()`
 * with injected collaborators.
 */
export const playStory = (
  story: RunStory,
  parts: PlayerParts,
  assemble: typeof assemblePlayer,
  doc: Document,
  storage: Storage | null,
  location: { reload: () => void },
  saveKey: string | null,
  meaningModel: string | null,
  sounds: Record<string, string> | null,
  mutedKey: string,
) => {
  const store = saveKey ? storage : null;
  let saving = !!store;

  const save = (state: RunState) => {
    if (!saving) return;
    try {
      store.setItem(saveKey, JSON.stringify({ v: 1, state }));
    } catch (e) {
      saving = false;
      console.error("Sequill: can't save progress: " + (e instanceof Error ? e.message : String(e)));
    }
  };

  /** The saved state, or null when there's none or it isn't one this player wrote. */
  const load = (): RunState | null => {
    if (!store) return null;
    try {
      const saved = JSON.parse(store.getItem(saveKey));
      const state = saved && saved.v === 1 ? saved.state : null;
      const valid =
        !!state &&
        typeof state.currentNodeId === "string" &&
        !!state.variables &&
        Array.isArray(state.outputLog) &&
        state.outputLog.every((entry: OutputEntry) => typeof entry.content === "string") &&
        Array.isArray(state.callStack) &&
        Array.isArray(state.buttons) &&
        (!state.music || Array.isArray(state.music));
      return valid ? state : null;
    } catch (e) {
      return null;
    }
  };

  const restart = () => {
    if (store) store.removeItem(saveKey);
    location.reload();
  };

  const report = (message: string) => console.error("Sequill script: " + message);
  let meaning: MeaningModel | null = null;
  if (meaningModel) {
    try {
      meaning = parts.createMeaningModel(parts.decodeMeaningModel(meaningModel));
    } catch (e) {
      console.error("Sequill: can't load the meaning model: " + (e instanceof Error ? e.message : String(e)));
    }
  }
  const loadMuted = () => {
    try {
      return !!storage && storage.getItem(mutedKey) === "1";
    } catch (e) {
      return false;
    }
  };
  const saveMuted = (muted: boolean) => {
    if (!storage) return;
    try {
      if (muted) storage.setItem(mutedKey, "1");
      else storage.removeItem(mutedKey);
    } catch (e) {
      // The choice lasts for this visit only.
    }
  };
  const player = assemble(parts, doc, Math.random, save, report, restart, () => meaning, saveMuted);
  if (sounds) {
    player.sound.load(sounds);
    player.sound.setMuted(loadMuted());
  }
  doc.addEventListener(
    "DOMContentLoaded",
    () => {
      const saved = load();
      if (!saved || !player.restore(story, saved)) player.start(story);
    },
    { once: true },
  );
};
