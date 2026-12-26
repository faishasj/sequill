import { getSoundBytes, isSoundData, toSoundFile } from "../sound-files";

describe("toSoundFile", () => {
  it.each([
    ["rain.mp3", "audio/mpeg"],
    ["rain.M4A", "audio/mp4"],
    ["night.rain.ogg", "audio/ogg"],
    ["rain.wav", "audio/wav"],
  ])("types %s by its extension", (name, type) => {
    expect(toSoundFile(name, "AAAA")).toEqual({ name, data: `data:${type};base64,AAAA` });
  });

  it.each(["rain.txt", "rain", "mp3.html"])("refuses %s", (name) => {
    expect(toSoundFile(name, "AAAA")).toBeNull();
  });
});

describe("isSoundData", () => {
  it("accepts what toSoundFile writes", () => {
    expect(isSoundData(toSoundFile("rain.mp3", "AAAA").data)).toBe(true);
  });

  it.each([undefined, "", "https://example.com/rain.mp3", "data:text/html;base64,AAAA", "data:audio/mpeg,AAAA"])(
    "refuses %p",
    (data) => {
      expect(isSoundData(data)).toBe(false);
    },
  );
});

describe("getSoundBytes", () => {
  it.each([1, 2, 3, 4, 100])("is the size of a %i-byte file", (size) => {
    const base64 = Buffer.alloc(size).toString("base64");
    expect(getSoundBytes(toSoundFile("rain.mp3", base64).data)).toBe(size);
  });

  it.each([undefined, null, 5, "", "rain.mp3"])("is 0 for %p, which isn't a sound", (data) => {
    expect(getSoundBytes(data)).toBe(0);
  });
});
