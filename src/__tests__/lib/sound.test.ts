/**
 * @jest-environment jsdom
 */
import { RunSound, RunStory } from "../../lib/engine";
import { createSoundPlayer, getSoundIconHtml } from "../../lib/sound";
import { getStoryBodyHtml } from "../../lib/story-view";
import { decoded, FakeAudio, installAudio, longSoundFile, soundFile, uninstallAudio } from "../fixtures/audio";

const rain: RunSound = { id: "rain", name: "Rain", volume: 80 };
const theme: RunSound = { id: "theme", name: "Theme", volume: 50 };
const door: RunSound = { id: "door", name: "Door", volume: 100 };

const files = (sounds: RunSound[]) => Object.fromEntries(sounds.map((s) => [s.id, soundFile(s.id)]));

const setHidden = (hidden: boolean) => {
  Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
  document.dispatchEvent(new Event("visibilitychange"));
};

let removeListeners: () => void;

const setup = (sounds = [rain, theme, door], options?: { allowed?: boolean }) => {
  const audio = installAudio(options);
  document.body.innerHTML = getStoryBodyHtml("", "", undefined, "Mute");
  const story = { sounds } as RunStory;
  const onMuted = jest.fn();
  const onError = jest.fn();
  const add = jest.spyOn(document, "addEventListener");
  const player = createSoundPlayer(document, getSoundIconHtml, () => story, onMuted, onError);
  const added = add.mock.calls.slice();
  add.mockRestore();
  removeListeners = () => added.forEach((args) => document.removeEventListener(...args));
  player.load(files(sounds));
  return { audio, player, story, onMuted, onError };
};

const button = () => document.getElementById("sound");
const volumeOf = (audio: FakeAudio, file: string) => audio.played.filter((p) => p.file === file).pop().volume();

afterEach(() => {
  removeListeners();
  uninstallAudio();
  Reflect.deleteProperty(document, "hidden");
  jest.useRealTimers();
});

describe("music", () => {
  it("loops at the sound's volume and plays on through steps that keep it", async () => {
    const { audio, player } = setup();
    player.update([{ id: "rain" }], [], "start");
    await decoded();
    player.update([{ id: "rain" }], [], "reply");
    await decoded();
    expect(audio.played).toHaveLength(1);
    expect(audio.played[0]).toMatchObject({ file: "rain", loop: true, playing: true });
    expect(volumeOf(audio, "rain")).toBe(0.8);
  });

  it("changes to another sound, and stops", async () => {
    const { audio, player } = setup();
    player.update([{ id: "rain" }], [], "start");
    await decoded();
    player.update([{ id: "theme" }], [], "reply");
    await decoded();
    expect(audio.playing()).toEqual(["theme"]);
    expect(volumeOf(audio, "rain")).toBe(0);
    player.update([], [], "reply");
    expect(audio.playing()).toEqual([]);
  });

  it("doesn't start music replaced while it was decoding", async () => {
    const { audio, player } = setup();
    player.update([{ id: "rain" }], [], "start");
    player.update([{ id: "theme" }], [], "reply");
    await decoded();
    expect(audio.played.map((p) => p.file)).toEqual(["theme"]);
    expect(audio.connected()).toBe(1);
  });

  it("plays tracks over each other, and fades out only the one stopped", async () => {
    const { audio, player } = setup();
    player.update([{ id: "rain" }], [], "start");
    await decoded();
    player.update([{ id: "rain" }, { id: "theme" }], [], "reply");
    await decoded();
    expect(audio.playing()).toEqual(["rain", "theme"]);
    player.update([{ id: "theme" }], [], "reply");
    expect(audio.playing()).toEqual(["theme"]);
    expect(volumeOf(audio, "rain")).toBe(0);
    expect(volumeOf(audio, "theme")).toBe(0.5);
    expect(audio.played).toHaveLength(2);
  });

  it("follows a track's own volume, and keeps it when the sound's is edited", async () => {
    const { audio, player, story } = setup();
    player.update([{ id: "rain", volume: 10 }], [], "start");
    await decoded();
    expect(volumeOf(audio, "rain")).toBe(0.1);
    player.update([{ id: "rain", volume: 0 }], [], "reply");
    expect(volumeOf(audio, "rain")).toBe(0);
    expect(audio.playing()).toEqual(["rain"]);
    story.sounds = [{ ...rain, volume: 90 }];
    player.refresh();
    expect(volumeOf(audio, "rain")).toBe(0);
  });

  it("starts at a volume set while the sound was decoding", async () => {
    const { audio, player } = setup();
    player.update([{ id: "rain" }], [], "start");
    player.update([{ id: "rain", volume: 20 }], [], "script");
    await decoded();
    expect(volumeOf(audio, "rain")).toBe(0.2);
    expect(audio.played[0].fades()).toBe(0);
  });

  it("starts at its volume, and fades to one set while it plays", async () => {
    const { audio, player } = setup();
    player.update([{ id: "rain" }], [], "start");
    await decoded();
    expect(volumeOf(audio, "rain")).toBe(0.8);
    expect(audio.played[0].fades()).toBe(0);
    player.update([{ id: "rain", volume: 20 }], [], "reply");
    expect(volumeOf(audio, "rain")).toBe(0.2);
    expect(audio.played[0].fades()).toBe(1);
  });

  it("starts at its volume when played again", async () => {
    const { audio, player } = setup();
    player.update([{ id: "rain", volume: 20 }], [], "start");
    await decoded();
    player.update([], [], "reply");
    player.update([{ id: "rain" }], [], "reply");
    await decoded();
    expect(audio.played).toHaveLength(2);
    expect(volumeOf(audio, "rain")).toBe(0.8);
    expect(audio.played[1].fades()).toBe(0);
  });

  it("starts at its latest volume when the browser held it", async () => {
    const { audio, player } = setup(undefined, { allowed: false });
    player.update([{ id: "rain" }], [], "start");
    await decoded();
    player.update([{ id: "rain", volume: 20 }], [], "script");
    audio.allow();
    document.body.click();
    expect(audio.state()).toBe("running");
    expect(volumeOf(audio, "rain")).toBe(0.2);
    expect(audio.played[0].fades()).toBe(0);
  });

  it("isn't heard when it's stopped before the browser lets it play", async () => {
    const { audio, player } = setup(undefined, { allowed: false });
    player.update([{ id: "rain" }], [], "start");
    await decoded();
    player.update([], [], "reply");
    audio.allow();
    document.body.click();
    expect(audio.state()).toBe("running");
    expect(audio.playing()).toEqual([]);
    expect(audio.connected()).toBe(0);
  });

  it("isn't heard when other music replaces it before the browser lets it play", async () => {
    const { audio, player } = setup(undefined, { allowed: false });
    player.update([{ id: "rain" }], [], "start");
    await decoded();
    player.update([{ id: "theme" }], [], "reply");
    await decoded();
    audio.allow();
    document.body.click();
    expect(audio.playing()).toEqual(["theme"]);
    expect(volumeOf(audio, "theme")).toBe(0.5);
    expect(audio.connected()).toBe(1);
  });

  describe("fades out", () => {
    const QUICKLY = 0.1;
    const SLOWLY = 1.5;

    const startRain = async () => {
      const setUp = setup();
      setUp.player.update([{ id: "rain" }], [], "start");
      await decoded();
      return setUp;
    };

    it("slowly when it's stopped", async () => {
      const { audio, player } = await startRain();
      player.update([], [], "reply");
      expect(audio.played[0].stopsAt).toBeCloseTo(SLOWLY);
    });

    it("slowly when other music plays on", async () => {
      const { audio, player } = await startRain();
      player.update([{ id: "rain" }, { id: "theme" }], [], "reply");
      await decoded();
      player.update([{ id: "theme" }], [], "reply");
      expect(audio.played[0].stopsAt).toBeCloseTo(SLOWLY);
    });

    it("quickly when other music replaces it", async () => {
      const { audio, player } = await startRain();
      player.update([{ id: "theme" }], [], "reply");
      await decoded();
      expect(audio.played[0].stopsAt).toBeCloseTo(QUICKLY);
    });

    it("slowly until the music replacing it is decoded", async () => {
      const { audio, player } = await startRain();
      player.update([{ id: "theme" }], [], "reply");
      expect(audio.played[0].stopsAt).toBeCloseTo(SLOWLY);
    });

    it("slowly when the music replacing it can't be played", async () => {
      const { audio, player } = setup();
      player.load({ rain: soundFile("rain"), theme: soundFile("broken") });
      player.update([{ id: "rain" }], [], "start");
      await decoded();
      player.update([{ id: "theme" }], [], "reply");
      await decoded();
      expect(audio.played[0].stopsAt).toBeCloseTo(SLOWLY);
    });

    it("quickly when a script stops it and then plays other music", async () => {
      const { audio, player } = await startRain();
      player.update([], [], "script");
      player.update([{ id: "theme" }], [], "script");
      await decoded();
      expect(audio.played[0].stopsAt).toBeCloseTo(QUICKLY);
    });

    it("quickly when the story starts over", async () => {
      const { audio, player } = await startRain();
      player.update([], [], "start");
      expect(audio.played[0].stopsAt).toBeCloseTo(QUICKLY);
    });
  });

  it("begins again when the story starts over", async () => {
    const { audio, player } = setup();
    player.update([{ id: "rain" }], [], "start");
    await decoded();
    player.update([{ id: "rain" }], [], "start");
    await decoded();
    expect(audio.played.map((p) => [p.file, p.playing])).toEqual([
      ["rain", false],
      ["rain", true],
    ]);
  });

  it("follows an edited volume, a deleted sound and one brought back", async () => {
    const { audio, player, story } = setup();
    player.update([{ id: "rain" }], [], "start");
    await decoded();
    story.sounds = [{ ...rain, volume: 30 }];
    player.refresh();
    expect(volumeOf(audio, "rain")).toBe(0.3);
    story.sounds = [];
    player.refresh();
    expect(audio.playing()).toEqual([]);
    story.sounds = [rain];
    player.refresh();
    await decoded();
    expect(audio.playing()).toEqual(["rain"]);
  });

  it("starts again when its file is replaced, and waits for a file that isn't loaded yet", async () => {
    const { audio, player } = setup();
    player.update([{ id: "rain" }], [], "start");
    await decoded();
    player.load({ rain: soundFile("storm") });
    await decoded();
    expect(audio.playing()).toEqual(["storm"]);
    player.update([{ id: "theme" }], [], "reply");
    await decoded();
    expect(audio.playing()).toEqual([]);
    player.load({ theme: soundFile("theme") });
    await decoded();
    expect(audio.playing()).toEqual(["theme"]);
  });

  it("reports a file the browser can't play, by name", async () => {
    const { audio, player, onError } = setup();
    player.load({ rain: soundFile("broken") });
    player.update([{ id: "rain" }], ["rain"], "start");
    await decoded();
    expect(audio.played).toEqual([]);
    expect(onError).toHaveBeenCalledWith("Can't play the sound “Rain”");
  });
});

describe("music in a hidden page", () => {
  it("waits for the page to be shown", async () => {
    const { audio, player } = setup();
    setHidden(true);
    player.update([{ id: "rain" }], [], "start");
    await decoded();
    expect(audio.state()).toBe("suspended");
    setHidden(false);
    expect(audio.state()).toBe("running");
    expect(audio.playing()).toEqual(["rain"]);
  });
});

describe("one-off sounds", () => {
  it("play once, over the music and each other", async () => {
    const { audio, player } = setup();
    player.update([{ id: "rain" }], ["door", "theme"], "start");
    await decoded();
    expect(audio.playing().sort()).toEqual(["door", "rain", "theme"]);
    expect(audio.played.find((p) => p.file === "door").loop).toBe(false);
  });

  it("aren't repeated by a resumed step, which ends those still playing", async () => {
    const { audio, player } = setup();
    player.update([{ id: "rain" }], ["door"], "reply");
    await decoded();
    player.update([{ id: "rain" }], ["door"], "resume");
    await decoded();
    expect(audio.playing()).toEqual(["rain"]);
  });

  it("are left out while the page is hidden", async () => {
    const { audio, player } = setup();
    setHidden(true);
    player.update([], ["door"], "advance");
    await decoded();
    setHidden(false);
    expect(audio.played).toEqual([]);
  });
});

describe("sounds asked for at once", () => {
  const starts = (audio: FakeAudio) => audio.played.map(({ file, at, offset }) => ({ file, at, offset }));

  it("start with a long music file's opening, which the whole file takes over from", async () => {
    const { audio, player } = setup();
    player.load({ rain: longSoundFile("rain"), door: soundFile("door") });
    player.update([{ id: "rain" }], ["door"], "start");
    await decoded();
    expect(starts(audio)).toEqual([
      { file: "rain", at: 0.05, offset: 0 },
      { file: "door", at: 0.05, offset: 0 },
      { file: "rain", at: 0.05, offset: 0 },
    ]);
    expect(audio.played[0].seconds).toBeLessThan(audio.played[2].seconds);
    expect(audio.played[0].loop).toBe(false);
    expect(audio.played[2].loop).toBe(true);
    expect(audio.playing()).toEqual(["door", "rain"]);
    expect(volumeOf(audio, "rain")).toBe(0.8);
  });

  it("wait for a file that can't be decoded in part", async () => {
    const { audio, player, onError } = setup();
    player.load({ rain: longSoundFile("indexed"), door: soundFile("door") });
    player.update([{ id: "rain" }], ["door"], "start");
    await decoded();
    expect(starts(audio)).toEqual([
      { file: "indexed", at: 0, offset: 0 },
      { file: "door", at: 0, offset: 0 },
    ]);
    expect(onError).not.toHaveBeenCalled();
  });

  it("start without one that can't be played", async () => {
    const { audio, player, onError } = setup();
    player.load({ rain: soundFile("broken"), door: soundFile("door") });
    player.update([{ id: "rain" }], ["door"], "start");
    await decoded();
    expect(audio.playing()).toEqual(["door"]);
    expect(onError).toHaveBeenCalledWith("Can't play the sound “Rain”");
  });

  it("start together when a script plays them", async () => {
    const { audio, player } = setup();
    player.load({ rain: longSoundFile("rain"), door: soundFile("door") });
    player.play("door");
    player.update([{ id: "rain" }], [], "script");
    await decoded();
    expect(starts(audio).slice(0, 2)).toEqual([
      { file: "door", at: 0.05, offset: 0 },
      { file: "rain", at: 0.05, offset: 0 },
    ]);
  });

  it("start even if one is removed while it's decoding", async () => {
    const { audio, player, onError } = setup();
    player.load({ rain: longSoundFile("indexed"), door: soundFile("door") });
    player.update([], ["rain", "door"], "reply");
    player.load({ door: soundFile("door") });
    await decoded();
    expect(audio.playing()).toEqual(["indexed", "door"]);
    expect(onError).not.toHaveBeenCalled();
  });

  it("start together at the click that allows sound", async () => {
    const { audio, player } = setup(undefined, { allowed: false });
    player.update([{ id: "rain" }], ["door"], "start");
    await decoded();
    audio.allow();
    document.body.click();
    expect(starts(audio)).toEqual([
      { file: "rain", at: 0.05, offset: 0 },
      { file: "door", at: 0.05, offset: 0 },
    ]);
  });
});

describe("a long file", () => {
  const isWhole = (file: string) => file.length >= 1_000_000;

  const holdDecoding = (isHeld: (file: string) => boolean) => {
    const decode = window.AudioContext.prototype.decodeAudioData;
    const releases: (() => void)[] = [];
    window.AudioContext.prototype.decodeAudioData = function (this: AudioContext, bytes: ArrayBuffer) {
      if (!isHeld(new TextDecoder().decode(bytes))) return decode.call(this, bytes);
      return new Promise<void>((resolve) => releases.push(resolve)).then(() => decode.call(this, bytes));
    };
    return () => releases.forEach((release) => release());
  };

  const startRain = async () => {
    const setUp = setup();
    const release = holdDecoding(isWhole);
    setUp.player.load({ rain: longSoundFile("rain") });
    setUp.player.update([{ id: "rain" }], [], "start");
    await decoded();
    return { ...setUp, release };
  };

  it("carries on from where its opening has got to", async () => {
    const { audio, release } = await startRain();
    audio.setTime(3);
    release();
    await decoded();
    expect(audio.played).toHaveLength(2);
    const { at, offset } = audio.played[1];
    expect(offset).toBe(3);
    expect(at).toBeCloseTo(3.05);
  });

  it("carries on from the end of an opening that ran out", async () => {
    const { audio, player, release } = await startRain();
    const [opening] = audio.played;
    opening.finish();
    player.update([{ id: "rain", volume: 20 }], [], "reply");
    audio.setTime(opening.seconds + 10);
    release();
    await decoded();
    expect(audio.played[1].offset).toBe(opening.seconds);
    expect(audio.played[1].at).toBeCloseTo(opening.seconds + 10.05);
    expect(volumeOf(audio, "rain")).toBe(0.2);
  });

  it("stays stopped when stopped during its opening", async () => {
    const { audio, player, release } = await startRain();
    player.update([], [], "reply");
    release();
    await decoded();
    expect(audio.played).toHaveLength(1);
    expect(audio.playing()).toEqual([]);
    audio.setTime(audio.played[0].stopsAt);
    expect(audio.connected()).toBe(0);
  });

  it("leaves other music fading slowly when stopped while it's decoded", async () => {
    const { audio, player } = setup();
    const release = holdDecoding((file) => file === "theme");
    player.load({ rain: soundFile("rain"), theme: soundFile("theme") });
    player.update([{ id: "rain" }], [], "start");
    await decoded();
    player.update([{ id: "theme" }], [], "reply");
    await decoded();
    player.update([], [], "reply");
    release();
    await decoded();
    expect(audio.played).toHaveLength(1);
    expect(audio.played[0].stopsAt).toBeCloseTo(1.5);
  });

  it("starts from its opening again when restarted before it's decoded", async () => {
    const { audio, player } = await startRain();
    player.update([{ id: "rain" }], [], "start");
    await decoded();
    expect(audio.played.map((p) => p.playing)).toEqual([false, true]);
  });

  it("is played whole once it has been decoded", async () => {
    const { audio, player } = setup();
    player.load({ door: longSoundFile("door") });
    player.play("door");
    await decoded();
    expect(audio.played).toHaveLength(2);
    player.play("door");
    await decoded();
    expect(audio.played).toHaveLength(3);
    expect(audio.played[2]).toMatchObject({ at: 0, offset: 0, seconds: audio.played[1].seconds });
  });

  it.each([
    ["removed", {}],
    ["replaced", { door: longSoundFile("knock") }],
  ])("plays on to its end when %s during its opening", async (_change, next) => {
    const { audio, player, onError } = setup();
    const release = holdDecoding(isWhole);
    player.load({ door: longSoundFile("door") });
    player.play("door");
    await decoded();
    player.load(next);
    release();
    await decoded();
    expect(audio.played.map((p) => p.file)).toEqual(["door", "door"]);
    expect(audio.playing()).toEqual(["door"]);
    expect(onError).not.toHaveBeenCalled();
  });

  it("keeps to its own file when its replacement is decoded first", async () => {
    const { audio, player } = setup();
    const release = holdDecoding((file) => file.startsWith("door") && !isWhole(file));
    player.load({ door: longSoundFile("door") });
    player.play("door");
    await decoded();
    player.load({ door: longSoundFile("knock") });
    player.play("door");
    await decoded();
    release();
    await decoded();
    expect(audio.played.map((p) => p.file)).toEqual(["knock", "knock", "door", "door"]);
  });

  it("plays its replacement once replaced", async () => {
    const { audio, player } = setup();
    player.load({ door: longSoundFile("door") });
    player.play("door");
    player.load({ door: longSoundFile("knock") });
    await decoded();
    player.play("door");
    await decoded();
    expect(audio.playing()).toEqual(["door", "knock"]);
  });
});

describe("before the browser allows sound", () => {
  it("starts the music at the reader's first key, without the sounds missed by then", async () => {
    jest.useFakeTimers();
    const { audio, player } = setup(undefined, { allowed: false });
    player.update([{ id: "rain" }], ["door"], "start");
    await decoded();
    expect(audio.state()).toBe("suspended");
    jest.advanceTimersByTime(1000);
    audio.allow();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
    expect(audio.state()).toBe("running");
    expect(audio.playing()).toEqual(["rain"]);
  });

  it("plays a sound cued by the click that allows it", async () => {
    const { audio, player } = setup(undefined, { allowed: false });
    player.update([{ id: "rain" }], [], "start");
    await decoded();
    player.update([{ id: "rain" }], ["door"], "reply");
    await decoded();
    audio.allow();
    document.body.click();
    expect(audio.playing()).toContain("door");
  });

  it("disconnects a held sound when the run restarts", async () => {
    const { audio, player } = setup(undefined, { allowed: false });
    player.update([], ["door"], "start");
    await decoded();
    expect(audio.connected()).toBe(1);
    player.update([], [], "start");
    expect(audio.connected()).toBe(0);
  });
});

it("pauses while the page is hidden", async () => {
  const { audio, player } = setup();
  player.update([{ id: "rain" }], [], "start");
  await decoded();
  setHidden(true);
  expect(audio.state()).toBe("suspended");
  setHidden(false);
  expect(audio.state()).toBe("running");
});

it("opens no audio for a story without sounds", () => {
  const { audio, player } = setup([]);
  player.update([], [], "start");
  document.body.click();
  expect(audio.opened()).toBe(0);
});

it("stays silent where the browser has no Web Audio", () => {
  const { player, onError } = setup();
  uninstallAudio();
  player.update([{ id: "rain" }], ["door"], "start");
  document.body.click();
  expect(onError).not.toHaveBeenCalled();
});

describe("#sound", () => {
  it("mutes and unmutes everything", async () => {
    const { audio, player, onMuted } = setup();
    player.update([{ id: "rain" }], [], "start");
    await decoded();
    button().querySelector("svg").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(audio.master()).toBe(0);
    expect(button().getAttribute("aria-pressed")).toBe("true");
    expect(button().innerHTML).toBe(new DOMParser().parseFromString(getSoundIconHtml(true), "text/html").body.innerHTML);
    button().click();
    expect(audio.master()).toBe(1);
    expect(onMuted.mock.calls).toEqual([[true], [false]]);
  });

  it("starts muted when set before the first sound", async () => {
    const { audio, player } = setup();
    player.setMuted(true);
    player.update([{ id: "rain" }], [], "start");
    await decoded();
    expect(audio.master()).toBe(0);
    expect(audio.playing()).toEqual(["rain"]);
  });

  it("leaves focus in the reply field", () => {
    setup();
    const press = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    button().dispatchEvent(press);
    expect(press.defaultPrevented).toBe(true);
  });

  it("is added before Restart, relabelled and removed", () => {
    const { player } = setup();
    player.setButton(null);
    expect(button()).toBeNull();
    player.setMuted(true);
    player.setButton("Stumm <schalten>");
    expect(button().nextElementSibling.id).toBe("restart");
    expect(button().getAttribute("aria-label")).toBe("Stumm <schalten>");
    expect(button().getAttribute("aria-pressed")).toBe("true");
    player.setButton("Mute");
    expect(document.querySelectorAll("#sound")).toHaveLength(1);
  });
});
