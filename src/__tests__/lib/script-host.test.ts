import { buildRunStory, engine, MusicChange, RunState } from "../../lib/engine";
import { createScriptHost, ScriptPlayer } from "../../lib/script-host";
import { listVariable, node, numberVariable, sound, story } from "../fixtures/storyBuilder";

const runStory = buildRunStory(
  story([node("a", "Start")], [], {
    variables: [numberVariable("hp", 5), listVariable("items", ["torch"])],
    sounds: [sound("rain"), sound("door creak")],
  }),
);
const hpId = runStory.variableNames.hp.id;
const itemsId = runStory.variableNames.items.id;

/** A script host on a player that records what the script asks of it. */
const setup = (state: RunState | null = engine.start(runStory)) => {
  const errors: string[] = [];
  const sets: [string, unknown, string][] = [];
  const replies: string[] = [];
  const played: string[] = [];
  const music: MusicChange[] = [];
  let restarts = 0;
  const script = createScriptHost(() => 0.25, (m) => errors.push(m));
  const player: ScriptPlayer = {
    story: () => runStory,
    state: () => state,
    set: (id, value, name) => sets.push([id, value, name]),
    reply: (text) => replies.push(text),
    restart: () => restarts++,
    play: (id) => played.push(id),
    changeMusic: (change) => music.push(change),
  };
  script.connect(player);
  return { script, sequill: script.sequill, errors, sets, replies, played, music, restarts: () => restarts };
};

describe("define and calls from the story", () => {
  it("calls a defined function with copies of its arguments", () => {
    const { sequill, script } = setup();
    const items = ["torch"];
    sequill.define("grab", (list: string[]) => {
      list.push("rope");
      return list;
    });
    expect(script.host.call("grab", [items], {})).toEqual(["torch", "rope"]);
    expect(items).toEqual(["torch"]);
  });

  it("throws, naming the function, when it's missing or throws", () => {
    const { sequill, script } = setup();
    sequill.define("broken", () => {
      throw new Error("oops");
    });
    expect(() => script.host.call("missing", [], {})).toThrow("No function named “missing”");
    expect(() => script.host.call("broken", [], {})).toThrow("broken(): oops");
  });

  it("rejects names expressions couldn't call", () => {
    const { sequill } = setup();
    expect(() => sequill.define("2d6", () => 1)).toThrow("“2d6” can't be a function name");
    expect(() => sequill.define("roll", 3 as never)).toThrow('define("roll") needs a function');
  });

  it("gives the host's random source to the script", () => {
    expect(setup().sequill.random()).toBe(0.25);
  });
});

describe("get", () => {
  it("returns a copy of a variable's value by name", () => {
    const { sequill } = setup();
    const items = sequill.get("items") as string[];
    items.push("rope");
    expect(sequill.get("items")).toEqual(["torch"]);
    expect(sequill.get("hp")).toBe(5);
  });

  it("reads built-in variables", () => {
    expect(setup().sequill.get("turns")).toBe(0);
  });

  it("reads the step in progress inside a call", () => {
    const { sequill, script } = setup();
    sequill.define("hp", () => sequill.get("hp"));
    const inProgress = { [hpId]: { id: hpId, type: "NUMBER", value: 9 } };
    expect(script.host.call("hp", [], inProgress)).toBe(9);
    expect(sequill.get("hp")).toBe(5);
  });

  it("throws for a name the story doesn't have", () => {
    expect(() => setup().sequill.get("mana")).toThrow("No variable named “mana”");
  });

  it("returns undefined before the run starts", () => {
    expect(setup(null).sequill.get("hp")).toBeUndefined();
  });
});

describe("set, reply and restart", () => {
  it("pass a copy of the value to the player, by id", () => {
    const { sequill, sets, replies } = setup();
    const items = ["rope"];
    sequill.set("items", items);
    items.push("map");
    sequill.reply("north");
    expect(sets).toEqual([[itemsId, ["rope"], "items"]]);
    expect(replies).toEqual(["north"]);
  });

  it("restart asks the player to start over", () => {
    const { sequill, restarts } = setup();
    sequill.restart();
    expect(restarts()).toBe(1);
  });

  it("refuse built-in variables", () => {
    expect(() => setup().sequill.set("turns", 3)).toThrow("turns is built in, so scripts can't set it");
  });

  it("throw inside a function the story calls", () => {
    const { sequill, script, sets, replies, restarts } = setup();
    sequill.define("cheat", () => sequill.set("hp", 99));
    sequill.define("skip", () => sequill.reply("go"));
    sequill.define("again", () => sequill.restart());
    expect(() => script.host.call("cheat", [], {})).toThrow("set() can't run inside a function the story calls");
    expect(() => script.host.call("skip", [], {})).toThrow("reply() can't run inside a function the story calls");
    expect(() => script.host.call("again", [], {})).toThrow("restart() can't run inside a function the story calls");
    expect(sets).toEqual([]);
    expect(replies).toEqual([]);
    expect(restarts()).toBe(0);
  });
});

describe("sounds", () => {
  const [rain, door] = runStory.sounds.map((s) => s.id);

  it("ask the player for the sound by id", () => {
    const { sequill, played, music } = setup();
    sequill.play("door creak");
    sequill.playMusic("rain");
    sequill.setMusicVolume("rain", 40);
    sequill.stopMusic("rain");
    sequill.stopMusic();
    expect(played).toEqual([door]);
    expect(music).toEqual([
      { action: "PLAY_MUSIC", sound: rain },
      { action: "SET_MUSIC_VOLUME", sound: rain, volume: 40 },
      { action: "STOP_MUSIC", sound: rain },
      { action: "STOP_MUSIC", sound: undefined },
    ]);
  });

  it("refuse a volume that isn't a number", () => {
    const { sequill, music } = setup();
    for (const volume of ["40", NaN, undefined])
      expect(() => sequill.setMusicVolume("rain", volume as number)).toThrow(
        'setMusicVolume("rain") needs a volume from 0 to 100',
      );
    expect(music).toEqual([]);
  });

  it("throw for a name the story doesn't have", () => {
    const { sequill, played, music } = setup();
    expect(() => sequill.play("thunder")).toThrow("No sound named “thunder”");
    expect(() => sequill.playMusic("thunder")).toThrow("No sound named “thunder”");
    expect(() => sequill.stopMusic("thunder")).toThrow("No sound named “thunder”");
    expect(() => sequill.setMusicVolume("thunder", 50)).toThrow("No sound named “thunder”");
    expect([...played, ...music]).toEqual([]);
  });

  it("say so when the story hasn't started", () => {
    expect(() => setup(null).sequill.playMusic("rain")).toThrow("playMusic() can't run before the story starts");
  });

  it("throw inside a function the story calls", () => {
    const { sequill, script, played, music } = setup();
    sequill.define("creak", () => sequill.play("door creak"));
    sequill.define("start", () => sequill.playMusic("rain"));
    sequill.define("hush", () => sequill.stopMusic());
    sequill.define("dim", () => sequill.setMusicVolume("rain", 10));
    expect(() => script.host.call("creak", [], {})).toThrow("play() can't run inside a function the story calls");
    expect(() => script.host.call("start", [], {})).toThrow("playMusic() can't run inside a function the story calls");
    expect(() => script.host.call("dim", [], {})).toThrow("setMusicVolume() can't run inside a function the story calls");
    expect(() => script.host.call("hush", [], {})).toThrow("stopMusic() can't run inside a function the story calls");
    expect([...played, ...music]).toEqual([]);
  });
});

describe("on", () => {
  it("runs handlers in order and reports what they throw", () => {
    const { sequill, script, errors } = setup();
    const seen: string[] = [];
    sequill.on("render", () => seen.push("first"));
    sequill.on("render", () => {
      throw new Error("oops");
    });
    sequill.on("render", (info: { nodeId: string }) => seen.push(info.nodeId));
    script.emit("render", [{ nodeId: "a" }]);
    expect(seen).toEqual(["first", "a"]);
    expect(errors).toEqual(['on("render"): oops']);
  });

  it("rejects unknown events", () => {
    expect(() => setup().sequill.on("click", () => undefined)).toThrow('No event named “click”: use "render" or "entry"');
  });
});
