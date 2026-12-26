import { getSoundVolume } from "@models";

describe("getSoundVolume", () => {
  it("is 100 when absent", () => {
    expect(getSoundVolume({})).toBe(100);
  });

  it("keeps a volume of 0", () => {
    expect(getSoundVolume({ volume: 0 })).toBe(0);
  });

  it.each([-1, 101, NaN, "60"])("reads %p from a malformed file as 100", (volume) => {
    expect(getSoundVolume({ volume: volume as number })).toBe(100);
  });
});
