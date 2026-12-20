import { getRangeSelection } from "@utils";

const IDS = ["a", "b", "c", "d", "e"];

describe("getRangeSelection", () => {
  it("selects from the anchor down to the target", () => {
    expect(getRangeSelection(IDS, "b", "d")).toEqual(["b", "c", "d"]);
  });

  it("selects from the anchor up to the target, in list order", () => {
    expect(getRangeSelection(IDS, "d", "b")).toEqual(["b", "c", "d"]);
  });

  it("selects only the target when it is the anchor", () => {
    expect(getRangeSelection(IDS, "c", "c")).toEqual(["c"]);
  });

  it("spans the whole list between its ends", () => {
    expect(getRangeSelection(IDS, "e", "a")).toEqual(IDS);
  });

  it("selects only the target without an anchor", () => {
    expect(getRangeSelection(IDS, null, "c")).toEqual(["c"]);
  });

  it("selects only the target when the anchor is not in the list", () => {
    expect(getRangeSelection(IDS, "z", "c")).toEqual(["c"]);
  });

  it("selects only the target when the target is not in the list", () => {
    expect(getRangeSelection(IDS, "b", "z")).toEqual(["z"]);
  });

  it("skips ids absent from the list, such as filtered-out rows", () => {
    expect(getRangeSelection(["a", "c", "e"], "a", "e")).toEqual(["a", "c", "e"]);
  });
});
