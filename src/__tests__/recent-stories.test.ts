import * as path from "path";
import { readRecentStories } from "../recent-stories";

const home = path.resolve("/home/me");
const file = (...names: string[]) => path.join(home, ...names);

describe("readRecentStories", () => {
  it("lists stories in order, by title or else file name", () => {
    const recentFiles = [
      { filePath: file("storm.sequill"), title: "Storm" },
      { filePath: file("gale.sequill") },
      { filePath: file("calm.sequill"), title: " " },
    ];
    expect(readRecentStories({ recentFiles }, home)).toEqual([
      { filePath: file("storm.sequill"), title: "Storm" },
      { filePath: file("gale.sequill"), title: "gale" },
      { filePath: file("calm.sequill"), title: "calm" },
    ]);
  });

  it("adds the path to stories that share a title", () => {
    const elsewhere = path.resolve("/shared/storm.sequill");
    const recentFiles = [
      { filePath: file("drafts", "storm.sequill"), title: "Storm" },
      { filePath: elsewhere, title: "Storm" },
      { filePath: file("gale.sequill"), title: "Gale" },
    ];
    expect(readRecentStories({ recentFiles }, home).map((story) => story.title)).toEqual([
      `Storm (${path.join("~", "drafts", "storm.sequill")})`,
      `Storm (${elsewhere})`,
      "Gale",
    ]);
  });

  it("skips entries it can't read", () => {
    const recentFiles = [null, "old.sequill", { title: "No path" }, { filePath: file("a.sequill"), title: 3 }];
    expect(readRecentStories({ recentFiles }, home)).toEqual([{ filePath: file("a.sequill"), title: "a" }]);
    for (const data of [null, "text", {}, { recentFiles: "none" }]) expect(readRecentStories(data, home)).toEqual([]);
  });
});
