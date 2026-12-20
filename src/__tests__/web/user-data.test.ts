import { applyChanges, mergeRecentFiles, mergeUserData, reconcileRecentFiles } from "../../web/user-data";
import type { UserData } from "../../store/slices/user-data-slice";

const recent = (filePath: string, modifiedAt: string, extra: Record<string, unknown> = {}) => ({
  filePath,
  modifiedAt,
  createdAt: modifiedAt,
  ...extra,
});

const A = "browser:a";
const B = "browser:b";
const C = "browser:c";
const held = new Set([A, B, C]);

describe("applyChanges", () => {
  it("keeps what's stored where this tab changed nothing", () => {
    expect(applyChanges({ uiScale: 2 }, { uiScale: 1 }, { uiScale: 1 })).toEqual({ uiScale: 2 });
  });

  it("takes this tab's value where it changed one, and leaves the other keys as stored", () => {
    expect(applyChanges({ uiScale: 2, autosave: true }, { uiScale: 1, autosave: true }, { uiScale: 1, autosave: false }))
      .toEqual({ uiScale: 2, autosave: false });
  });

  it("merges objects key by key", () => {
    const base = { newNodes: { width: 200, height: 100 } };
    const stored = { newNodes: { width: 300, height: 100 } };
    const mine = { newNodes: { width: 200, height: 150 } };
    expect(applyChanges(stored, base, mine)).toEqual({ newNodes: { width: 300, height: 150 } });
  });

  it("merges objects two tabs each added where there was none", () => {
    const stored = { storyExports: { [A]: { format: "zip" } } };
    const mine = { storyExports: { [B]: { format: "html" } } };
    expect(applyChanges(stored, {}, mine)).toEqual({
      storyExports: { [A]: { format: "zip" }, [B]: { format: "html" } },
    });
  });

  it("drops a key this tab removed, and replaces lists whole", () => {
    expect(applyChanges({ a: 1, list: [1, 2] }, { a: 1, list: [1] }, { list: [3] })).toEqual({ list: [3] });
  });
});

describe("mergeRecentFiles", () => {
  it("adds this tab's new entries to what's stored, newest first", () => {
    const merged = mergeRecentFiles([], [recent(A, "2026-01-01")], [recent(B, "2026-01-02")], held);
    expect(merged.map((file) => file.filePath)).toEqual([B, A]);
  });

  it("keeps a star another tab gave an entry this tab left alone", () => {
    const base = [recent(A, "2026-01-01")];
    const stored = [recent(A, "2026-01-01", { starred: true })];
    expect(mergeRecentFiles(base, base, stored, held)).toEqual(stored);
  });

  it("applies only the fields this tab changed in an entry", () => {
    const base = [recent(A, "2026-01-01")];
    const stored = [recent(A, "2026-01-01", { starred: true })];
    const mine = [recent(A, "2026-01-03")];
    expect(mergeRecentFiles(base, mine, stored, held)).toEqual([
      recent(A, "2026-01-03", { starred: true }),
    ]);
  });

  it("removes the entries this tab removed, and only those", () => {
    const base = [recent(A, "2026-01-01"), recent(B, "2026-01-02")];
    const stored = [...base, recent(C, "2026-01-03")];
    const merged = mergeRecentFiles(base, [recent(B, "2026-01-02")], stored, held);
    expect(merged.map((file) => file.filePath)).toEqual([C, B]);
  });

  it("drops browser stories the browser no longer holds, from either list", () => {
    const merged = mergeRecentFiles([], [recent(A, "2026-01-01")], [recent(B, "2026-01-02")], new Set([B]));
    expect(merged.map((file) => file.filePath)).toEqual([B]);
  });

  it("keeps desktop paths whatever the browser holds", () => {
    expect(mergeRecentFiles([], [recent("/tmp/a.sequill", "2026-01-01")], [], new Set())).toHaveLength(1);
  });
});

describe("reconcileRecentFiles", () => {
  it("changes nothing when Recent lists exactly the stories the browser holds", () => {
    expect(reconcileRecentFiles([recent(A, "2026-01-01")], new Set([A]), [])).toBeNull();
  });

  it("drops a story the browser no longer holds", () => {
    expect(reconcileRecentFiles([recent(A, "2026-01-01"), recent(B, "2026-01-02")], new Set([A]), [])).toEqual([
      recent(A, "2026-01-01"),
    ]);
  });

  it("lists a story the browser holds that Recent lost, by its title and time", () => {
    const files = reconcileRecentFiles([recent(A, "2026-01-01")], held, [
      { key: B, title: "The Lighthouse", savedAt: "2026-01-02" },
    ]);
    expect(files).toEqual([recent(B, "2026-01-02", { title: "The Lighthouse" }), recent(A, "2026-01-01")]);
  });
});

describe("mergeUserData", () => {
  const data = (fields: Record<string, unknown>) => ({ recentFiles: [], ...fields }) as unknown as UserData;

  it("doesn't put back a setting another tab changed since this tab last read", () => {
    const base = { uiScale: 1, autosave: true, recentFiles: [] as unknown[] };
    const stored = { uiScale: 1, autosave: false, recentFiles: [recent(A, "2026-01-01")] };
    const merged = mergeUserData(base, data({ uiScale: 2, autosave: true }), stored, held);
    expect(merged).toEqual({ uiScale: 2, autosave: false, recentFiles: [recent(A, "2026-01-01")] });
  });

  it("takes all of this tab's data over what's stored before it has read any", () => {
    const merged = mergeUserData(null, data({ uiScale: 2, recentFiles: [recent(A, "2026-01-01")] }), {
      uiScale: 1,
      autosave: false,
      recentFiles: [recent(B, "2026-01-02")],
    }, held);
    expect(merged).toEqual({ uiScale: 2, autosave: false, recentFiles: [recent(B, "2026-01-02"), recent(A, "2026-01-01")] });
  });
});
