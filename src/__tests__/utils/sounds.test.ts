import {
  formatDuration,
  formatFileSize,
  fromSoundDraft,
  getNewSoundName,
  getSoundDuration,
  toSoundDraft,
} from "@utils";
import { sound } from "../fixtures/storyBuilder";

describe("fromSoundDraft", () => {
  const sounds = [sound("rain", { name: "Rain", volume: 60 }), sound("door", { name: "Door" })];

  it("gives back the sound it came from, leaving a full volume out", () => {
    expect(fromSoundDraft(toSoundDraft(sounds[0]), sounds)).toEqual({ sound: sounds[0] });
    expect(toSoundDraft(sounds[1]).volume).toBe(100);
    expect(fromSoundDraft(toSoundDraft(sounds[1]), sounds)).toEqual({ sound: { ...sounds[1], volume: undefined } });
  });

  it("trims the name and needs one no other sound has", () => {
    const draft = toSoundDraft(sounds[0]);
    expect(fromSoundDraft({ ...draft, name: " Storm " }, sounds)).toMatchObject({ sound: { name: "Storm" } });
    expect(fromSoundDraft({ ...draft, name: "  " }, sounds)).toEqual({ error: "Sound name cannot be empty." });
    expect(fromSoundDraft({ ...draft, name: "Door " }, sounds)).toEqual({
      error: "Another sound already uses this name.",
    });
  });
});

describe("getNewSoundName", () => {
  it("is the file's name without its extension, numbered when taken", () => {
    expect(getNewSoundName("rain.loop.mp3", [])).toBe("rain.loop");
    expect(getNewSoundName("rain.mp3", [{ name: "rain" }, { name: "rain 2" }])).toBe("rain 3");
    expect(getNewSoundName(".mp3", [])).toBe("Sound");
  });
});

describe("formatDuration and formatFileSize", () => {
  it.each([
    [0.2, "0:01"],
    [59.6, "1:00"],
    [168, "2:48"],
  ])("shows %p seconds as %s", (seconds, text) => {
    expect(formatDuration(seconds)).toBe(text);
  });

  it.each([
    [300, "1 kB"],
    [340_000, "340 kB"],
    [2_740_000, "2.7 MB"],
    [37_200_000, "37 MB"],
  ])("shows %p bytes as %s", (bytes, text) => {
    expect(formatFileSize(bytes)).toBe(text);
  });
});

describe("getSoundDuration", () => {
  const decodeAudioData = jest.fn();
  beforeEach(() => {
    Object.assign(globalThis, { OfflineAudioContext: jest.fn(() => ({ decodeAudioData })) });
  });
  afterEach(() => Reflect.deleteProperty(globalThis, "OfflineAudioContext"));

  it("decodes the file", async () => {
    decodeAudioData.mockResolvedValue({ duration: 2.5 });
    expect(await getSoundDuration(`data:audio/mpeg;base64,${btoa("rain")}`)).toBe(2.5);
    expect(new TextDecoder().decode(decodeAudioData.mock.calls[0][0])).toBe("rain");
  });

  it("is null for a file that can't be played", async () => {
    decodeAudioData.mockRejectedValue(new Error("Unable to decode"));
    expect(await getSoundDuration("data:audio/mpeg;base64,eA==")).toBeNull();
  });
});
