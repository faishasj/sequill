import type { RunState, RunStory } from "./engine";
import type { assemblePlayer, PlayerParts, StateCause } from "./story-view";
import type { MeaningModel } from "./meaning";

/** What the editor tells the Run frame; `meaning` hands it the meaning model's bytes. */
export type FrameCommand =
  | { type: "start"; story: RunStory; nodeId?: string }
  | { type: "resume"; story: RunStory; state: RunState }
  | { type: "story"; story: RunStory }
  | { type: "style"; themeCss: string; customCss: string; title: string; blurb: string; page: FramePage }
  | { type: "focus"; allowed: boolean }
  | { type: "meaning"; model: Uint8Array }
  | { type: "meaningLoading"; loading: boolean }
  | { type: "sounds"; sounds: Record<string, string> }
  | { type: "mute"; muted: boolean }
  | { type: "stop" };

/** The page's language and button labels, as an export writes them (labels are plain text; `mute` is null without sounds). */
export interface FramePage {
  lang: string;
  dir: "ltr" | "rtl";
  restart: string;
  mute: string | null;
}

/** A keydown in the Run frame; `editable` when it was typed into a field. */
export interface FrameKey {
  code: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  editable: boolean;
}

/** `ready` follows frame load and the story script; `drawn`, the run's first step on screen; `restart` requests a reload. */
export type FrameReport =
  | { type: "ready" }
  | { type: "state"; state: RunState; cause: StateCause }
  | { type: "drawn" }
  | { type: "error"; message: string }
  | { type: "restart" }
  | { type: "muted"; muted: boolean }
  | { type: "key"; key: FrameKey };

export interface FramePort {
  post: (report: FrameReport) => void;
  listen: (handler: (command: FrameCommand) => void) => void;
}

/** Accept messages only from the parent window. Embedded via `.toString()`. */
export const createWindowPort = (win: Window): FramePort => ({
  post: (report) => win.parent.postMessage(report, "*"),
  listen: (handler) =>
    win.addEventListener("message", (e: MessageEvent) => {
      if (e.source === win.parent) handler(e.data);
    }),
});

/**
 * Sandboxed Run player. Report ready on window load: earlier scrolling may be reset. Embedded via
 * `.toString()` with injected collaborators.
 */
export const runStoryFrame = (
  parts: PlayerParts,
  assemble: typeof assemblePlayer,
  doc: Document,
  port: FramePort,
) => {
  const win = doc.defaultView as Window;
  const report = (message: string) => port.post({ type: "error", message });
  let meaning: MeaningModel | null = null;
  let meaningLoading = false;
  let waiting: (() => void)[] = [];
  let drawn = false;
  const onState = (state: RunState, cause: StateCause) => {
    port.post({ type: "state", state, cause });
    if (drawn) return;
    drawn = true;
    win.requestAnimationFrame(() => win.requestAnimationFrame(() => port.post({ type: "drawn" })));
  };
  const player = assemble(
    parts,
    doc,
    Math.random,
    onState,
    report,
    () => port.post({ type: "restart" }),
    () => meaning,
    (muted) => port.post({ type: "muted", muted }),
    (done) => {
      if (meaningLoading) waiting.push(done);
      else done();
    },
  );

  win.addEventListener("error", (e: ErrorEvent) => report(e.message));
  win.addEventListener("unhandledrejection", (e: PromiseRejectionEvent) =>
    report(e.reason instanceof Error ? e.reason.message : String(e.reason)),
  );

  doc.addEventListener("keydown", (e: KeyboardEvent) => {
    const target = e.target as HTMLElement;
    port.post({
      type: "key",
      key: {
        code: e.code,
        metaKey: e.metaKey,
        ctrlKey: e.ctrlKey,
        shiftKey: e.shiftKey,
        altKey: e.altKey,
        editable: !!target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)),
      },
    });
  });

  port.listen((command) => {
    switch (command.type) {
      case "start":
        player.start(command.story, command.nodeId);
        break;
      case "resume":
        player.resume(command.story, command.state);
        break;
      case "story":
        player.setStory(command.story);
        player.sound.refresh();
        break;
      case "style":
        (doc.getElementById("theme-css") as HTMLStyleElement).textContent = command.themeCss;
        (doc.getElementById("custom-css") as HTMLStyleElement).textContent = command.customCss;
        (doc.getElementById("title") as HTMLElement).innerHTML = command.title;
        (doc.getElementById("blurb") as HTMLElement).innerHTML = command.blurb;
        (doc.getElementById("restart") as HTMLElement).textContent = command.page.restart;
        player.sound.setButton(command.page.mute);
        doc.documentElement.lang = command.page.lang;
        if (command.page.dir === "rtl") doc.documentElement.dir = "rtl";
        else doc.documentElement.removeAttribute("dir");
        break;
      case "focus":
        player.setFocus(command.allowed);
        break;
      case "meaning":
        try {
          meaning = parts.createMeaningModel(command.model);
        } catch (e) {
          report("Can't load the meaning model: " + (e instanceof Error ? e.message : String(e)));
        }
        break;
      case "meaningLoading": {
        meaningLoading = command.loading;
        if (meaningLoading) break;
        const held = waiting;
        waiting = [];
        held.forEach((done) => done());
        break;
      }
      case "sounds":
        player.sound.load(command.sounds);
        break;
      case "mute":
        player.sound.setMuted(command.muted);
        break;
      case "stop":
        player.stop();
        player.sound.update([], [], "start");
        player.sound.load({});
        break;
    }
  });

  win.addEventListener("load", () => port.post({ type: "ready" }), { once: true });
};
