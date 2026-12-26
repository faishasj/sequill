import {
  fileNameOf,
  openStoryFile,
  parseStoryFile,
  addRecentFile,
  recentTitle,
  formatRelativeTime,
  groupRecentStories,
  MAX_RECENT_FILES,
  removeRecentFile,
  setRecentStarred,
  setRecentTitle,
  storyDirectory,
  storyFileName,
  storyTitle,
} from "@utils";
import { RecentFile } from "../../store/slices/user-data-slice";

const file = (filePath: string, modifiedAt: string, title?: string): RecentFile => ({
  filePath,
  modifiedAt,
  createdAt: modifiedAt,
  title,
});

describe("storyFileName", () => {
  it("drops the folder and .sequill extension", () => {
    expect(storyFileName("/Users/ada/Stories/The Lighthouse.sequill")).toBe("The Lighthouse");
  });

  it("handles Windows paths", () => {
    expect(storyFileName("C:\\Stories\\cave.sequill")).toBe("cave");
  });

  it("keeps other extensions", () => {
    expect(storyFileName("/tmp/notes.json")).toBe("notes.json");
  });
});

describe("storyDirectory", () => {
  it("shortens a macOS home directory to ~", () => {
    expect(storyDirectory("/Users/ada/Stories/a.sequill")).toBe("~/Stories");
  });

  it("shortens a Linux home directory to ~", () => {
    expect(storyDirectory("/home/ada/a.sequill")).toBe("~");
  });

  it("leaves other paths alone", () => {
    expect(storyDirectory("/Volumes/USB/a.sequill")).toBe("/Volumes/USB");
  });
});

describe("stories kept in the browser", () => {
  const key = "browser:0f8e2c3a-0000-4000-8000-000000000000";

  it("names an untitled browser story rather than its key", () => {
    expect(storyFileName(key)).toBe("Untitled story");
    expect(storyFileName(key, "The Lighthouse")).toBe("The Lighthouse");
    expect(storyFileName("/x/cave.sequill", "Ignored")).toBe("cave");
    expect(storyTitle(file(key, "2026-01-01"))).toBe("Untitled story");
    expect(storyTitle(file(key, "2026-01-01", "The Lighthouse"))).toBe("The Lighthouse");
  });

  it("has no folder", () => {
    expect(storyDirectory(key)).toBe("");
  });

  it("goes by its title, else as untitled, where a file would go by its name", () => {
    expect(fileNameOf(key, "The Lighthouse")).toBe("The Lighthouse");
    expect(fileNameOf(key, " ")).toBe("Untitled story");
    expect(fileNameOf(key)).toBe("Untitled story");
    expect(fileNameOf("/x/The Lighthouse.sequill", "Ignored")).toBe("The Lighthouse.sequill");
  });

  it("names a story it can't open by its title", () => {
    expect(openStoryFile({ filePath: key, missing: true }, "The Lighthouse")).toEqual({
      error: "Couldn't find “The Lighthouse”: it may have been moved or deleted",
    });
  });
});

describe("storyTitle", () => {
  it("prefers the saved title", () => {
    expect(storyTitle(file("/x/a.sequill", "2026-01-01", "The Lighthouse"))).toBe("The Lighthouse");
  });

  it("falls back to the file name when the title is missing or empty", () => {
    expect(storyTitle(file("/x/cave.sequill", "2026-01-01"))).toBe("cave");
    expect(storyTitle(file("/x/cave.sequill", "2026-01-01", ""))).toBe("cave");
  });
});

describe("groupRecentStories", () => {
  const files = [
    file("/a", "2026-01-01T00:00:00Z"),
    { ...file("/s1", "2026-01-15T00:00:00Z"), starred: true },
    file("/c", "2026-03-01T00:00:00Z"),
    { ...file("/s2", "2026-04-01T00:00:00Z"), starred: true },
    file("/b", "2026-02-01T00:00:00Z"),
  ];

  it("splits starred stories from the rest, each newest first", () => {
    const { starred, recent } = groupRecentStories(files);
    expect(starred.map((f) => f.filePath)).toEqual(["/s2", "/s1"]);
    expect(recent.map((f) => f.filePath)).toEqual(["/c", "/b", "/a"]);
  });

  it("does not reorder the input", () => {
    groupRecentStories(files);
    expect(files[0].filePath).toBe("/a");
  });
});

describe("addRecentFile", () => {
  const now = "2026-05-01T00:00:00Z";

  it("adds a new story at the top", () => {
    const files = [file("/a", "2026-01-01T00:00:00Z")];
    expect(addRecentFile(files, "/b", "Bee", now)).toEqual([
      { filePath: "/b", title: "Bee", modifiedAt: now, createdAt: now, starred: undefined },
      files[0],
    ]);
  });

  it("keeps only a title that's text, since a file can hold anything there", () => {
    expect(addRecentFile([], "/b", { unexpected: "object" }, now)[0].title).toBeUndefined();
    expect(recentTitle(42)).toBeUndefined();
    expect(recentTitle("Bee")).toBe("Bee");
  });

  it("moves a story already listed to the top, keeping when it was added and its star", () => {
    const files = [
      file("/a", "2026-02-01T00:00:00Z"),
      { ...file("/b", "2026-01-01T00:00:00Z"), starred: true },
    ];
    const result = addRecentFile(files, "/b", "Bee", now);
    expect(result.map((f) => f.filePath)).toEqual(["/b", "/a"]);
    expect(result[0]).toEqual({
      filePath: "/b",
      title: "Bee",
      modifiedAt: now,
      createdAt: "2026-01-01T00:00:00Z",
      starred: true,
    });
  });

  it("drops the oldest unstarred stories past the limit, never a starred one", () => {
    const files = [
      ...Array.from({ length: MAX_RECENT_FILES }, (_, i) => file(`/f${i}`, "2026-01-01T00:00:00Z")),
      { ...file("/starred", "2025-01-01T00:00:00Z"), starred: true },
    ];
    const result = addRecentFile(files, "/new", undefined, now);
    expect(result).toHaveLength(MAX_RECENT_FILES + 1);
    expect(result[0].filePath).toBe("/new");
    expect(result.map((f) => f.filePath)).not.toContain(`/f${MAX_RECENT_FILES - 1}`);
    expect(result.map((f) => f.filePath)).toContain("/starred");
  });
});

describe("setRecentTitle", () => {
  const files = [{ ...file("/a", "2026-01-02", "Old"), starred: true }, file("/b", "2026-01-01")];

  it("renames a listed story in its place, keeping its star and times", () => {
    expect(setRecentTitle(files, "/a", "New")).toEqual([
      { ...file("/a", "2026-01-02", "New"), starred: true },
      file("/b", "2026-01-01"),
    ]);
  });

  it("gives back the same list when the title hasn't changed or the story isn't listed", () => {
    expect(setRecentTitle(files, "/a", "Old")).toBe(files);
    expect(setRecentTitle(files, "/c", "New")).toBe(files);
  });

  it("drops a title that isn't text", () => {
    expect(setRecentTitle(files, "/a", 42)[0]).toEqual({ ...file("/a", "2026-01-02"), starred: true });
  });
});

describe("setRecentStarred", () => {
  const files = [file("/a", "2026-01-01T00:00:00Z"), file("/b", "2026-01-01T00:00:00Z")];

  it("stars only the named story", () => {
    const result = setRecentStarred(files, "/b", true);
    expect(result[0].starred).toBeUndefined();
    expect(result[1].starred).toBe(true);
  });

  it("stores no flag once unstarred", () => {
    const result = setRecentStarred(setRecentStarred(files, "/b", true), "/b", false);
    expect(result[1].starred).toBeUndefined();
  });
});

describe("the recent list's limit", () => {
  const full = Array.from({ length: MAX_RECENT_FILES }, (_, i) =>
    file(`/f${i}`, `2026-01-${String(i + 1).padStart(2, "0")}T00:00:00Z`),
  );

  it("keeps a story unstarred past the limit and drops the oldest other unstarred one", () => {
    const files = [...full, { ...file("/old", "2025-01-01T00:00:00Z"), starred: true }];
    const result = setRecentStarred(files, "/old", false);
    expect(result).toHaveLength(MAX_RECENT_FILES);
    expect(result.map((f) => f.filePath)).toContain("/old");
    expect(result.map((f) => f.filePath)).not.toContain("/f0");
  });

  it("takes no unstarred story's place when acting on a starred one", () => {
    const files = [...full, { ...file("/starred", "2025-01-01T00:00:00Z"), starred: true }];
    const result = addRecentFile(files, "/starred", "Star", "2026-05-01T00:00:00Z");
    expect(result).toHaveLength(MAX_RECENT_FILES + 1);
    expect(result.filter((f) => !f.starred)).toHaveLength(MAX_RECENT_FILES);
  });

  it("drops nothing when starring", () => {
    expect(setRecentStarred(full, "/f0", true)).toHaveLength(MAX_RECENT_FILES);
  });
});

describe("removeRecentFile", () => {
  it("takes the story off the list", () => {
    const files = [file("/a", "2026-01-01T00:00:00Z"), file("/b", "2026-01-01T00:00:00Z")];
    expect(removeRecentFile(files, "/a").map((f) => f.filePath)).toEqual(["/b"]);
  });
});

describe("formatRelativeTime", () => {
  const now = new Date("2026-11-14T12:00:00Z");
  const ago = (seconds: number) => new Date(now.getTime() - seconds * 1000).toISOString();

  it.each([
    [10, "just now"],
    [5 * 60, "5 minutes ago"],
    [2 * 3600, "2 hours ago"],
    [26 * 3600, "yesterday"],
    [3 * 86400, "3 days ago"],
    [8 * 86400, "last week"],
    [45 * 86400, "last month"],
    [400 * 86400, "last year"],
  ])("%is ago → %s", (seconds, expected) => {
    expect(formatRelativeTime(ago(seconds), now)).toBe(expected);
  });
});

describe("parseStoryFile", () => {
  it("reads a story", () => {
    const json = '{"title": "Cave", "nodes": [], "paths": [], "variables": []}';
    expect(parseStoryFile(json)).toEqual(JSON.parse(json));
  });

  it("refuses text that isn't JSON", () => {
    expect(parseStoryFile("{ not json")).toBeNull();
  });

  it("refuses JSON that isn't a story", () => {
    expect(parseStoryFile("null")).toBeNull();
    expect(parseStoryFile("42")).toBeNull();
    expect(parseStoryFile("[]")).toBeNull();
    expect(parseStoryFile('{"nodes": "none", "paths": [], "variables": []}')).toBeNull();
    expect(parseStoryFile('{"nodes": [], "variables": []}')).toBeNull();
    expect(parseStoryFile('{"nodes": [], "paths": []}')).toBeNull();
  });

  it("refuses a story that normalizing throws on", () => {
    expect(parseStoryFile('{"nodes": [null], "paths": [], "variables": []}')).toBeNull();
  });

  it("normalizes the story as loading does", () => {
    const json = '{"title": {"unexpected": "object"}, "nodes": [], "paths": [], "variables": []}';
    expect(parseStoryFile(json)?.title).toBe("");
  });
});

describe("openStoryFile", () => {
  const filePath = "/Users/ada/Stories/The Lighthouse.sequill";
  const json = JSON.stringify({ title: "The Lighthouse", nodes: [], paths: [], variables: [] });

  it("gives the story a file holds", () => {
    expect(openStoryFile({ filePath, storyJson: json })).toEqual({
      story: expect.objectContaining({ title: "The Lighthouse" }),
    });
  });

  it("says a missing file may have been moved or deleted", () => {
    expect(openStoryFile({ filePath, missing: true })).toEqual({
      error: "Couldn't find “The Lighthouse.sequill”: it may have been moved or deleted",
    });
  });

  it("gives the reason a file couldn't be read", () => {
    expect(openStoryFile({ filePath, error: "permission denied" })).toEqual({
      error: "Couldn't open “The Lighthouse.sequill”: permission denied",
    });
  });

  it("says a file that holds no story isn't one", () => {
    expect(openStoryFile({ filePath, storyJson: "{}" })).toEqual({
      error: "Couldn't open “The Lighthouse.sequill”: it isn't a Sequill story",
    });
  });
});
