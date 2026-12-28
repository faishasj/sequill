/**
 * @jest-environment jsdom
 */
import { buildRunStory, createEngine, engine } from "../../lib/engine";
import { FrameCommand, FramePort, FrameReport, runStoryFrame } from "../../lib/story-frame";
import { assemblePlayer, createPlayer, createStoryView } from "../../lib/story-view";
import { createRuntimeScope } from "../../lib/runtime";
import { createScriptHost } from "../../lib/script-host";
import { createMeaningModel, decodeMeaningModel } from "../../lib/meaning";
import { createSoundPlayer, getSoundIconHtml } from "../../lib/sound";
import { compileRunFrame } from "../../utils/compileStory";
import { node, numberVariable, path, playMusic, responseMeans, sound, story } from "../fixtures/storyBuilder";
import { decoded, installAudio, uninstallAudio } from "../fixtures/audio";
import { readMeaningModel } from "../fixtures/meaning";

const parts = {
  createRuntimeScope,
  createEngine,
  createStoryView,
  createPlayer,
  createScriptHost,
  createMeaningModel,
  decodeMeaningModel,
  createSoundPlayer,
  getSoundIconHtml,
};

const runStory = buildRunStory(
  story([node("a", "Start"), node("b", "hp {{hp}}")], [path("a", "b")], {
    variables: [numberVariable("hp", 5)],
  }),
);

/** The frame's document, as `compileRunFrame` lays it out, with its body and style tags. */
const loadFrameDocument = () => {
  const html = compileRunFrame(undefined);
  document.documentElement.innerHTML = html
    .replace(/^<!DOCTYPE html>\s*<html[^>]*>|<\/html>$/g, "")
    .replace(/<script>[\s\S]*?<\/script>/g, "");
  window.scrollTo = jest.fn();
};

/** Runs a frame on a port that records reports and lets the test send commands. */
const setup = () => {
  loadFrameDocument();
  const reports: FrameReport[] = [];
  let listener: (command: FrameCommand) => void;
  const port: FramePort = { post: (r) => reports.push(r), listen: (fn) => (listener = fn) };
  runStoryFrame(parts, assemblePlayer, document, port);
  return {
    reports,
    send: (command: FrameCommand) => listener(command),
    states: () => reports.filter((r) => r.type === "state").map((r) => r.type === "state" && r.cause),
    output: () => Array.from(document.querySelectorAll("#output > div")).map((el) => el.textContent),
  };
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe("runStoryFrame", () => {
  describe("meaning", () => {
    const meaningStory = buildRunStory(
      story(
        [node("a", "Where?"), node("n", "North."), node("d", "Door.")],
        [path("a", "n", [responseMeans("go north")]), path("a", "d", [responseMeans("open the door")])],
      ),
    );
    const reply = (text: string) => {
      const input = document.getElementById("text") as HTMLInputElement;
      input.value = text;
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    };

    it("matches replies by meaning once it has the model", () => {
      const { send, output, reports } = setup();
      send({ type: "meaning", model: readMeaningModel() });
      expect(reports).toEqual([]);
      send({ type: "start", story: meaningStory });
      reply("head north");
      expect(output()).toEqual(["Where?", "head north", "North."]);
    });

    it("holds a reply until the model has loaded", () => {
      const { send, output } = setup();
      send({ type: "meaningLoading", loading: true });
      send({ type: "start", story: meaningStory });
      reply("head north");
      expect(output()).toEqual(["Where?"]);
      send({ type: "meaning", model: readMeaningModel() });
      send({ type: "meaningLoading", loading: false });
      expect(output()).toEqual(["Where?", "head north", "North."]);
    });

    it("sends a held reply without the model when that can't be loaded", () => {
      const { send, output } = setup();
      send({ type: "meaningLoading", loading: true });
      send({ type: "start", story: meaningStory });
      reply("go north");
      send({ type: "meaningLoading", loading: false });
      expect(output()).toEqual(["Where?", "go north", "North."]);
    });

    it("drops a held reply when the run steps back to the same node", () => {
      const { send, output } = setup();
      send({ type: "meaningLoading", loading: true });
      send({ type: "start", story: meaningStory });
      reply("go north");
      send({ type: "resume", story: meaningStory, state: engine.start(meaningStory) });
      expect(document.getElementById("text")).toMatchObject({ value: "", readOnly: false });
      send({ type: "meaningLoading", loading: false });
      expect(output()).toEqual(["Where?"]);
    });

    it("drops a held reply when the run stops", () => {
      const { send, output, states } = setup();
      send({ type: "meaningLoading", loading: true });
      send({ type: "start", story: meaningStory });
      reply("go north");
      send({ type: "stop" });
      send({ type: "meaningLoading", loading: false });
      expect(states()).toEqual(["start"]);
      expect(output()).toEqual(["Where?"]);
    });

    it("matches like = without the model, and reports one that won't load", () => {
      const { send, output, reports } = setup();
      send({ type: "meaning", model: new Uint8Array([1, 2, 3]) });
      expect(reports).toEqual([{ type: "error", message: "Can't load the meaning model: Not a meaning model" }]);
      send({ type: "start", story: meaningStory });
      reply("head north");
      reply("open the door");
      expect(output().slice(-2)).toEqual(["open the door", "Door."]);
    });
  });

  it("says ready once the frame has loaded", () => {
    const { reports } = setup();
    expect(reports).toEqual([]);
    window.dispatchEvent(new Event("load"));
    expect(reports).toEqual([{ type: "ready" }]);
  });

  it("starts, replies and reports each state with its cause", () => {
    const { send, states, output } = setup();
    send({ type: "start", story: runStory });
    const text = document.getElementById("text") as HTMLInputElement;
    text.value = "go";
    text.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(output()).toEqual(["Start", "go", "hp 5"]);
    expect(states()).toEqual(["start", "reply"]);
  });

  it("starts at a given node", () => {
    const { send, output } = setup();
    send({ type: "start", story: runStory, nodeId: "b" });
    expect(output()).toEqual(["hp 5"]);
  });

  it("resumes a state and redraws it", () => {
    const { send, states, output } = setup();
    const saved = engine.start(runStory);
    send({ type: "start", story: runStory, nodeId: "b" });
    send({ type: "resume", story: runStory, state: saved });
    expect(output()).toEqual(["Start"]);
    expect(states()).toEqual(["start", "resume"]);
  });

  it("restyles from an edited story without a new state", () => {
    const { send, states } = setup();
    send({ type: "start", story: runStory });
    send({ type: "story", story: { ...runStory, nodes: { ...runStory.nodes, a: { ...runStory.nodes.a, anchor: "dock" } } } });
    expect(document.body.getAttribute("data-anchor")).toBe("dock");
    expect(states()).toEqual(["start"]);
  });

  it("says once that the run is on screen, after the first step is painted", () => {
    const { reports, send } = setup();
    const drawn = () => reports.filter((r) => r.type === "drawn").length;
    send({ type: "start", story: runStory });
    expect(drawn()).toBe(0);
    jest.advanceTimersByTime(100);
    expect(drawn()).toBe(1);
    send({ type: "resume", story: runStory, state: engine.start(runStory) });
    jest.advanceTimersByTime(100);
    expect(drawn()).toBe(1);
  });

  it("goes no further once stopped", () => {
    const { send, states, output } = setup();
    const delayed = buildRunStory(story([node("a", "Late", { delay: 500 })], []));
    send({ type: "start", story: delayed });
    send({ type: "stop" });
    jest.advanceTimersByTime(1000);
    expect(states()).toEqual(["start"]);
    expect(output()).toEqual([]);
    const { sequill } = window as unknown as { sequill: ReturnType<typeof createScriptHost>["sequill"] };
    sequill.reply("go");
    expect(states()).toEqual(["start"]);
  });

  describe("sounds", () => {
    afterEach(uninstallAudio);

    it("fall silent when the run stops", async () => {
      const audio = installAudio();
      const { send } = setup();
      send({ type: "sounds", sounds: { rain: sound("rain").data } });
      send({ type: "start", story: soundStory });
      await decoded();
      expect(audio.playing()).toEqual(["rain"]);
      send({ type: "stop" });
      jest.advanceTimersByTime(2000);
      expect(audio.playing()).toEqual([]);
    });

    const soundStory = buildRunStory(
      story([node("a", "Rain.", { onEnter: playMusic("rain") })], [], { sounds: [sound("rain")] }),
    );
    const style = { type: "style" as const, themeCss: "", customCss: "", title: "", blurb: "" };
    const page = { lang: "en", dir: "ltr" as const, restart: "Restart" };

    it("plays once it has the files, and follows an edited volume", async () => {
      const audio = installAudio();
      const { send } = setup();
      send({ type: "start", story: soundStory });
      send({ type: "sounds", sounds: { rain: sound("rain").data } });
      await decoded();
      expect(audio.playing()).toEqual(["rain"]);
      send({ type: "story", story: { ...soundStory, sounds: [{ ...soundStory.sounds[0], volume: 20 }] } });
      expect(audio.played[0].volume()).toBe(0.2);
    });

    it("drops what a render handler asks for when an edit redraws the page", async () => {
      const audio = installAudio();
      const { send, states } = setup();
      send({ type: "sounds", sounds: { door: sound("door").data } });
      const edited = buildRunStory(
        story([node("a", "Start"), node("b", "End")], [path("a", "b")], {
          sounds: [sound("door")],
          variables: [numberVariable("hp", 5)],
        }),
      );
      const sequill = (window as unknown as { sequill: ReturnType<typeof createScriptHost>["sequill"] }).sequill;
      let redraws = 0;
      sequill.on("render", ({ nodeId }: { nodeId: string }) => {
        if (nodeId !== "a") return;
        sequill.play("door");
        if (redraws++) sequill.set("hp", redraws);
      });
      send({ type: "start", story: edited });
      await decoded();
      expect(audio.played).toHaveLength(1);
      for (let i = 0; i < 10; i++) send({ type: "story", story: edited });
      const text = document.getElementById("text") as HTMLInputElement;
      text.value = "go";
      text.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
      await decoded();
      expect(redraws).toBe(11);
      expect(audio.played).toHaveLength(1);
      expect(states()).toEqual(["start", "reply"]);
    });

    it("steps back without repeating the sounds entry handlers play", async () => {
      const audio = installAudio();
      const { send, reports } = setup();
      const steps = buildRunStory(
        story([node("a", "One"), node("b", "Two"), node("c", "Three")], [path("a", "b"), path("b", "c")], {
          sounds: [sound("ding")],
        }),
      );
      send({ type: "sounds", sounds: { ding: sound("ding").data } });
      const sequill = (window as unknown as { sequill: ReturnType<typeof createScriptHost>["sequill"] }).sequill;
      sequill.on("entry", () => sequill.play("ding"));
      const reply = () => {
        const text = document.getElementById("text") as HTMLInputElement;
        text.value = "go";
        text.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
      };
      send({ type: "start", story: steps });
      reply();
      await decoded();
      expect(audio.played).toHaveLength(2);
      const [first] = reports.flatMap((r) => (r.type === "state" ? [r.state] : []));
      send({ type: "resume", story: steps, state: JSON.parse(JSON.stringify(first)) });
      await decoded();
      expect(audio.played).toHaveLength(2);
      reply();
      await decoded();
      expect(audio.played).toHaveLength(3);
    });

    it("shows the sound button only for a story with sounds, and reports the author's click", () => {
      const { send, reports } = setup();
      send({ ...style, page: { ...page, mute: null } });
      expect(document.getElementById("sound")).toBeNull();
      send({ ...style, page: { ...page, mute: "Muet" } });
      send({ type: "mute", muted: true });
      const button = document.getElementById("sound");
      expect(button.getAttribute("aria-label")).toBe("Muet");
      expect(button.getAttribute("aria-pressed")).toBe("true");
      expect(reports).toEqual([]);
      button.click();
      expect(reports).toEqual([{ type: "muted", muted: false }]);
    });
  });

  it("fills in the theme, custom CSS, title, blurb, language and Restart label", () => {
    const { send } = setup();
    const page = { lang: "fr", dir: "ltr" as const, restart: "<Recommencer>", mute: null as string | null };
    send({ type: "style", themeCss: "body{}", customCss: ".x{}", title: "<b>T</b>", blurb: "B", page });
    expect(document.getElementById("theme-css").textContent).toBe("body{}");
    expect(document.getElementById("custom-css").textContent).toBe(".x{}");
    expect(document.getElementById("title").innerHTML).toBe("<b>T</b>");
    expect(document.getElementById("blurb").innerHTML).toBe("B");
    expect(document.getElementById("restart").textContent).toBe("<Recommencer>");
    expect(document.documentElement.lang).toBe("fr");
    expect(document.documentElement.hasAttribute("dir")).toBe(false);
  });

  it("writes right-to-left languages right to left, and drops dir again for one that isn't", () => {
    const { send } = setup();
    const style = { type: "style" as const, themeCss: "", customCss: "", title: "", blurb: "" };
    send({ ...style, page: { lang: "ar", dir: "rtl", restart: "إعادة", mute: null } });
    expect(document.documentElement.dir).toBe("rtl");
    send({ ...style, page: { lang: "en", dir: "ltr", restart: "Restart", mute: null } });
    expect(document.documentElement.hasAttribute("dir")).toBe(false);
    expect(document.documentElement.lang).toBe("en");
  });

  it("focuses the reply field only while allowed", () => {
    const { send } = setup();
    send({ type: "focus", allowed: false });
    send({ type: "start", story: runStory });
    expect(document.activeElement).not.toBe(document.getElementById("text"));
    send({ type: "focus", allowed: true });
    send({ type: "start", story: runStory });
    expect(document.activeElement).toBe(document.getElementById("text"));
  });

  it("takes focus for an edit or a delayed step only while the reader is on the page", () => {
    const { send } = setup();
    const text = document.getElementById("text");
    const delayed = buildRunStory(story([node("a", "Start", { delay: 1000 })], []));
    send({ type: "focus", allowed: false });
    send({ type: "start", story: delayed });
    send({ type: "story", story: delayed });
    jest.advanceTimersByTime(1000);
    send({ type: "story", story: delayed });
    expect(document.activeElement).not.toBe(text);

    document.getElementById("restart").focus();
    send({ type: "start", story: delayed });
    jest.advanceTimersByTime(1000);
    expect(document.activeElement).toBe(text);
  });

  it("reports keydowns as chords, saying whether they were typed into a field", () => {
    const { reports } = setup();
    document.body.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyK", metaKey: true, bubbles: true }));
    document.getElementById("text").dispatchEvent(new KeyboardEvent("keydown", { code: "KeyC", altKey: true, bubbles: true }));
    expect(reports).toEqual([
      { type: "key", key: { code: "KeyK", metaKey: true, ctrlKey: false, shiftKey: false, altKey: false, editable: false } },
      { type: "key", key: { code: "KeyC", metaKey: false, ctrlKey: false, shiftKey: false, altKey: true, editable: true } },
    ]);
  });

  it("asks the editor to restart when the page's Restart is clicked", () => {
    const { send, reports } = setup();
    send({ type: "start", story: runStory });
    (document.getElementById("restart") as HTMLButtonElement).click();
    expect(reports.filter((r) => r.type === "restart")).toEqual([{ type: "restart" }]);
  });

  it("reports uncaught errors", () => {
    const { reports } = setup();
    window.dispatchEvent(new ErrorEvent("error", { message: "ReferenceError: x is not defined" }));
    expect(reports).toEqual([{ type: "error", message: "ReferenceError: x is not defined" }]);
  });
});

describe("compileRunFrame", () => {
  const scripts = (html: string) => Array.from(html.matchAll(/<script>\n([\s\S]*?)\n {2}<\/script>/g), (m) => m[1]);

  it("puts the story script after the player, and leaves it out when blank", () => {
    expect(scripts(compileRunFrame('sequill.define("roll", () => 4);'))).toHaveLength(2);
    expect(scripts(compileRunFrame("  "))).toHaveLength(1);
  });

  it("leaves the page's margins and background to the browser, as in an export", () => {
    const ownCss = [...compileRunFrame(undefined).matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("");
    expect(ownCss).not.toMatch(/margin|background|min-height/);
  });

  it("embeds a player that talks to the window's parent", () => {
    loadFrameDocument();
    const parent = { postMessage: jest.fn() };
    let onMessage: (e: { source: unknown; data: FrameCommand }) => void;
    const win = {
      parent,
      addEventListener: (type: string, fn: typeof onMessage) => {
        if (type === "message") onMessage = fn;
      },
    };
    new Function("window", scripts(compileRunFrame(undefined))[0])(win);
    window.dispatchEvent(new Event("load"));
    expect(parent.postMessage).toHaveBeenCalledWith({ type: "ready" }, "*");

    onMessage({ source: {}, data: { type: "start", story: runStory } });
    expect(document.querySelectorAll("#output > div")).toHaveLength(0);
    onMessage({ source: parent, data: { type: "start", story: runStory } });
    expect(document.querySelector("#output > div").textContent).toBe("Start");
  });
});
