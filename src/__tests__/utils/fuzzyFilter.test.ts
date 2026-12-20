import { fuzzyFilter, fuzzyScore } from "@utils";

describe("fuzzyScore", () => {
  it("scores an empty query as a match", () => {
    expect(fuzzyScore("  ", "Anything")).toBe(0);
  });

  it("ignores case", () => {
    expect(fuzzyScore("RUN", "run story")).not.toBeNull();
  });

  it("matches an in-order subsequence", () => {
    expect(fuzzyScore("adnd", "Add node")).not.toBeNull();
  });

  it("rejects letters out of order or missing", () => {
    expect(fuzzyScore("dna", "Add node")).toBeNull();
    expect(fuzzyScore("xyz", "Add node")).toBeNull();
  });

  it("ranks prefix > word start > mid-word substring > subsequence", () => {
    const prefix = fuzzyScore("fork", "Fork node")!;
    const wordStart = fuzzyScore("fork", "Add fork node")!;
    const midWord = fuzzyScore("ork", "Add fork node")!;
    const subsequence = fuzzyScore("afn", "Add fork node")!;

    expect(prefix).toBeGreaterThan(wordStart);
    expect(wordStart).toBeGreaterThan(midWord);
    expect(midWord).toBeGreaterThan(subsequence);
  });
});

describe("fuzzyFilter", () => {
  const items = ["Toggle sidebar", "Show Explorer", "Export story…", "Run story"];

  it("returns every item in order for an empty query", () => {
    expect(fuzzyFilter("", items, (s) => s)).toEqual(items);
  });

  it("drops non-matches and puts the best match first", () => {
    expect(fuzzyFilter("ex", items, (s) => s)).toEqual(["Export story…", "Show Explorer"]);
  });

  it("keeps original order between equal scores", () => {
    expect(fuzzyFilter("story", ["Run story", "Fix story"], (s) => s)).toEqual([
      "Run story",
      "Fix story",
    ]);
  });

  it("filters on derived text", () => {
    const nodes = [{ id: 1, name: "Shore" }, { id: 2, name: "Cave" }];
    expect(fuzzyFilter("cav", nodes, (n) => n.name).map((n) => n.id)).toEqual([2]);
  });
});
