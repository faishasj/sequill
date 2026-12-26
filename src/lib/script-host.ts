import type { RuntimeVariableMap } from "./runtime";
import type { MusicChange, RunState, RunStory } from "./engine";

export interface ScriptNodeInfo {
  nodeId: string;
  anchor?: string;
  tags: string[];
}

/** The run a script host acts on; its changes may apply later, after a render in progress. */
export interface ScriptPlayer {
  story: () => RunStory;
  state: () => RunState | null;
  set: (id: string, value: unknown, name: string) => void;
  reply: (text: string) => void;
  restart: () => void;
  play: (soundId: string) => void;
  changeMusic: (change: MusicChange) => void;
}

export type ScriptHost = ReturnType<typeof createScriptHost>;

/** Exposes `sequill` and hosts script calls. Embedded via `.toString()`; no external references. */
export const createScriptHost = (random: () => number, onError: (message: string) => void) => {
  const functions: Record<string, (...args: unknown[]) => unknown> = {};
  const handlers: Record<string, ((...args: unknown[]) => void)[]> = { render: [], entry: [] };
  let player: ScriptPlayer | null = null;
  /** The variables of the step in progress while the engine calls a function; null otherwise. */
  let callVariables: RuntimeVariableMap | null = null;

  const has = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key);
  const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
  /** Deep copy JSON values to isolate the run state. */
  const copy = (value: unknown) => {
    const json = JSON.stringify(value);
    return json === undefined ? undefined : JSON.parse(json);
  };

  const lookup = (name: string) => {
    const story = player ? player.story() : null;
    if (!story || !has(story.variableNames, name)) throw new Error(`No variable named “${name}”`);
    return story.variableNames[name];
  };

  const lookupSound = (name: string, what: string) => {
    if (!player || !player.state()) throw new Error(`${what} can't run before the story starts`);
    const sound = player.story().sounds.filter((s) => s.name === name)[0];
    if (!sound) throw new Error(`No sound named “${name}”`);
    return sound.id;
  };

  const outsideCall = (what: string) => {
    if (callVariables) throw new Error(`${what} can't run inside a function the story calls: return a value instead`);
  };

  const sequill = {
    define: (name: string, fn: (...args: unknown[]) => unknown) => {
      if (typeof name !== "string" || !/^[A-Za-z_]\w*$/.test(name))
        throw new Error(`“${name}” can't be a function name: use letters, digits and _, not starting with a digit`);
      if (typeof fn !== "function") throw new Error(`define("${name}") needs a function`);
      functions[name] = fn;
    },
    /** `render`: after each render, with the current node. `entry`: as each node entry is inserted. */
    on: (event: string, fn: (...args: unknown[]) => void) => {
      if (!has(handlers, event)) throw new Error(`No event named “${event}”: use "render" or "entry"`);
      if (typeof fn !== "function") throw new Error(`on("${event}") needs a function`);
      handlers[event].push(fn);
    },
    /** A copy of a variable's value; inside a call, as of the step in progress. */
    get: (name: string): unknown => {
      const id = lookup(name).id;
      const state = player ? player.state() : null;
      const variables = callVariables || (state ? state.variables : null);
      return variables && variables[id] ? copy(variables[id].value) : undefined;
    },
    set: (name: string, value: unknown) => {
      const entry = lookup(name);
      if (entry.magic) throw new Error(`${name} is built in, so scripts can't set it`);
      outsideCall("set()");
      player.set(entry.id, copy(value), name);
    },
    /** As if the reader typed `text`, or picked the choice labelled `text`. */
    reply: (text: string) => {
      outsideCall("reply()");
      if (player) player.reply(String(text));
    },
    restart: () => {
      outsideCall("restart()");
      if (player) player.restart();
    },
    /** Plays a sound once. */
    play: (name: string) => {
      const id = lookupSound(name, "play()");
      outsideCall("play()");
      player.play(id);
    },
    /** Loops a sound as music, over any other; one already playing carries on. */
    playMusic: (name: string) => {
      const id = lookupSound(name, "playMusic()");
      outsideCall("playMusic()");
      player.changeMusic({ action: "PLAY_MUSIC", sound: id });
    },
    /** Stops one sound's music, or all of it without a name. */
    stopMusic: (name?: string) => {
      const id = name === undefined ? undefined : lookupSound(name, "stopMusic()");
      outsideCall("stopMusic()");
      if (player) player.changeMusic({ action: "STOP_MUSIC", sound: id });
    },
    /** Sets the volume of music that's playing, from 0 to 100. */
    setMusicVolume: (name: string, volume: number) => {
      const id = lookupSound(name, "setMusicVolume()");
      if (typeof volume !== "number" || !isFinite(volume))
        throw new Error(`setMusicVolume("${name}") needs a volume from 0 to 100`);
      outsideCall("setMusicVolume()");
      player.changeMusic({ action: "SET_MUSIC_VOLUME", sound: id, volume: volume });
    },
    random: () => random(),
  };

  const call = (name: string, args: unknown[], variables: RuntimeVariableMap): unknown => {
    if (!has(functions, name)) throw new Error(`No function named “${name}”`);
    const previous = callVariables;
    callVariables = variables;
    try {
      return copy(functions[name](...args.map(copy)));
    } catch (e) {
      throw new Error(`${name}(): ${message(e)}`);
    } finally {
      callVariables = previous;
    }
  };

  const emit = (event: string, args: unknown[]) =>
    handlers[event].forEach((fn) => {
      try {
        fn(...args);
      } catch (e) {
        onError(`on("${event}"): ${message(e)}`);
      }
    });

  return {
    sequill,
    host: { random, call, onError },
    connect: (p: ScriptPlayer) => {
      player = p;
    },
    emit,
  };
};
