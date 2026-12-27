import { getSoundVolume } from "@models";

describe("getSoundVolume", () => {
  it("is 100 when absent", () => {
    expect(getSoundVolume({})).toBe(100);
  });

  it.each([0, 200])("keeps a volume of %p", (volume) => {
    expect(getSoundVolume({ volume })).toBe(volume);
  });

  it.each([-1, 201, NaN, "60"])("reads %p from a malformed file as 100", (volume) => {
    expect(getSoundVolume({ volume: volume as number })).toBe(100);
  });
});
