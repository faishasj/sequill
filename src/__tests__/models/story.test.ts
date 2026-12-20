import { getListFormat, getMapFormat, getNumberFormat, ListFormat, NumberFormat, withFormatPart } from "@models";

const list = (format: ListFormat) => format;
const number = (format: NumberFormat) => format;

describe("getListFormat", () => {
  it("fills in a comma and a space, the separator before the last item, and nothing for an empty list", () => {
    expect(getListFormat()).toEqual({ separator: ", ", lastSeparator: ", ", empty: "" });
    expect(getListFormat({ separator: " / " })).toEqual({ separator: " / ", lastSeparator: " / ", empty: "" });
  });

  it("keeps the parts the story sets", () => {
    expect(getListFormat({ lastSeparator: " and ", empty: "nothing" })).toEqual({
      separator: ", ",
      lastSeparator: " and ",
      empty: "nothing",
    });
  });
});

describe("getNumberFormat", () => {
  it("leaves decimals absent, adds no thousands separator and uses a dot by default", () => {
    expect(getNumberFormat()).toEqual({ thousands: "", decimalMark: "." });
  });

  it("keeps the parts the story sets, decimals as a whole number from 0 to 10", () => {
    expect(getNumberFormat({ decimals: 2, thousands: ".", decimalMark: "," })).toEqual({
      decimals: 2,
      thousands: ".",
      decimalMark: ",",
    });
    expect(getNumberFormat({ decimals: 12 }).decimals).toBe(10);
    expect(getNumberFormat({ decimals: -1 }).decimals).toBe(0);
    expect(getNumberFormat({ decimals: 1.6 }).decimals).toBe(2);
  });
});

describe("getMapFormat", () => {
  it("fills in a colon after each key, a comma between entries and nothing for an empty map", () => {
    expect(getMapFormat()).toEqual({ keySeparator: ": ", separator: ", ", empty: "" });
    expect(getMapFormat({ separator: "; " })).toEqual({ keySeparator: ": ", separator: "; ", empty: "" });
  });
});

describe("withFormatPart", () => {
  it("sets a part, keeping the others", () => {
    expect(withFormatPart(undefined, "lastSeparator", " and ")).toEqual({ lastSeparator: " and " });
    expect(withFormatPart(list({ lastSeparator: " and " }), "empty", "nothing")).toEqual({
      lastSeparator: " and ",
      empty: "nothing",
    });
  });

  it("keeps spaces as typed", () => {
    expect(withFormatPart(undefined, "separator", " ")).toEqual({ separator: " " });
  });

  it("sets and drops a number part", () => {
    expect(withFormatPart(number({ thousands: "," }), "decimals", 2)).toEqual({ thousands: ",", decimals: 2 });
    expect(withFormatPart(number({ decimals: 2 }), "decimals", undefined)).toBeUndefined();
    expect(withFormatPart(undefined, "decimals", 0)).toEqual({ decimals: 0 });
  });

  it("drops a blank part, and the whole format once every part is blank", () => {
    expect(withFormatPart(list({ separator: "; ", empty: "none" }), "empty", "")).toEqual({ separator: "; " });
    expect(withFormatPart(list({ separator: "; " }), "separator", "")).toBeUndefined();
  });
});
