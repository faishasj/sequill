/**
 * @jest-environment jsdom
 */
import "fake-indexeddb/auto";
import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import JSZip from "jszip";
import * as idb from "../../web/idb";
import * as storedText from "../../web/stored-text";
import { downloadFile, pickFile, readAsDataUrl, readAsText } from "../../web/files";
import { fireMenuAction } from "../../web/menu-events";
import { isBrowserStoryKey } from "../../web/story-store";
import { USER_DATA_KEY } from "../../web/page-appearance";
import { createWebMenuAPI } from "../../web/web-api";
import { COLOR_TOKENS } from "../../color-mode";
import { initialUserData, normalizeUserData } from "../../store/slices/user-data-slice";

jest.mock("../../web/files", () => ({
  ...jest.requireActual("../../web/files"),
  pickFile: jest.fn(),
  readAsText: jest.fn(),
  readAsDataUrl: jest.fn(),
  downloadFile: jest.fn(),
}));

(globalThis as unknown as { SEQUILL_VERSION: string }).SEQUILL_VERSION = "1.2.3";

// jsdom lacks structuredClone, which browsers have and IndexedDB stores values with.
if (typeof globalThis.structuredClone === "undefined") {
  const v8 = jest.requireActual("v8");
  globalThis.structuredClone = <T>(value: T): T => v8.deserialize(v8.serialize(value));
}

const mocked = <T extends (...args: never[]) => unknown>(fn: T) => fn as unknown as jest.Mock;

/**
 * Simulate Web Locks: requests wait unless `ifAvailable`; callbacks hold locks until settled. Deleting
 * from `held` simulates closing a tab.
 */
type LockCallback = (lock: { name: string } | null) => unknown;
const held = new Set<string>();
const waiting = new Map<string, (() => void)[]>();
const fakeLocks = {
  request: (name: string, options: { ifAvailable?: boolean } | LockCallback, maybeCallback?: LockCallback) => {
    const [{ ifAvailable = false }, callback] =
      typeof options === "function" ? [{}, options] : [options, maybeCallback as LockCallback];
    if (held.has(name) && ifAvailable) return Promise.resolve(callback(null));
    const acquire = (): Promise<unknown> => {
      held.add(name);
      return Promise.resolve(callback({ name })).finally(() => {
        held.delete(name);
        waiting.get(name)?.shift()?.();
      });
    };
    if (!held.has(name)) return acquire();
    return new Promise((resolve) => waiting.set(name, [...(waiting.get(name) ?? []), () => resolve(acquire())]));
  },
  query: async () => ({ held: [...held].map((name) => ({ name })) }),
};
Object.defineProperty(navigator, "locks", { value: fakeLocks, configurable: true });

const openTab = () => {
  sessionStorage.clear();
  return createWebMenuAPI();
};

let api: ReturnType<typeof createWebMenuAPI>;

beforeEach(async () => {
  await idb.closeIdb();
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
  held.clear();
  waiting.clear();
  jest.clearAllMocks();
  api = openTab();
});

type UserData = Parameters<typeof api.saveUserData>[0];
const textOf = (read: Awaited<ReturnType<typeof api.openStoryByPath>>) =>
  "storyJson" in read ? read.storyJson : null;
const recent = (filePath: string, modifiedAt: string) => ({ filePath, modifiedAt, createdAt: modifiedAt });

describe("user data", () => {
  it("reads none before the first save", async () => {
    expect(await api.fetchUserData()).toEqual([null, false]);
  });

  it("reads back what it saved, from localStorage", async () => {
    const data = { autosave: false, recentFiles: [] } as unknown as UserData;
    expect(await api.saveUserData(data)).toBe(true);
    expect(JSON.parse(localStorage.getItem(USER_DATA_KEY) ?? "null")).toEqual(data);
    expect(await api.fetchUserData()).toEqual([data, true]);
  });

  it("keeps stories another tab added to Recent when this tab saves its own list", async () => {
    const other = openTab();
    const { filePath: a } = (await api.saveStory("{}")) as { filePath: string };
    const { filePath: b } = (await other.saveStory("{}")) as { filePath: string };
    await api.saveUserData({ recentFiles: [recent(a, "2026-01-01")] } as unknown as UserData);
    // The other tab still holds the list from before this tab's save.
    await other.saveUserData({ recentFiles: [recent(b, "2026-01-02")] } as unknown as UserData);
    const [stored] = await api.fetchUserData();
    expect(stored?.recentFiles.map((file) => file.filePath)).toEqual([b, a]);
  });

  it("drops a story another tab listed once it's deleted", async () => {
    const { filePath: a } = (await api.saveStory("{}")) as { filePath: string };
    await api.saveUserData({ recentFiles: [recent(a, "2026-01-01")] } as unknown as UserData);
    await api.deleteStory?.(a);
    await api.saveUserData({ recentFiles: [] } as unknown as UserData);
    const [stored] = await api.fetchUserData();
    expect(stored?.recentFiles).toEqual([]);
  });

  it("never brings back a story another tab deleted, from a list it still holds", async () => {
    const other = openTab();
    const { filePath: a } = (await api.saveStory("{}")) as { filePath: string };
    const { filePath: b } = (await api.saveStory("{}")) as { filePath: string };
    await other.deleteStory?.(a);
    await api.saveUserData({ recentFiles: [recent(a, "2026-01-01"), recent(b, "2026-01-02")] } as unknown as UserData);
    const [stored] = await api.fetchUserData();
    expect(stored?.recentFiles.map((file) => file.filePath)).toEqual([b]);
  });

  it("keeps both tabs' new stories when they save their lists at once", async () => {
    const other = openTab();
    const { filePath: a } = (await api.saveStory("{}")) as { filePath: string };
    const { filePath: b } = (await other.saveStory("{}")) as { filePath: string };
    await Promise.all([
      api.saveUserData({ recentFiles: [recent(a, "2026-01-01")] } as unknown as UserData),
      other.saveUserData({ recentFiles: [recent(b, "2026-01-02")] } as unknown as UserData),
    ]);
    const [stored] = await api.fetchUserData();
    expect(stored?.recentFiles.map((file) => file.filePath)).toEqual([b, a]);
  });

  const asHeld = (data: unknown) =>
    ({ ...initialUserData, ...normalizeUserData((data ?? {}) as Partial<UserData>) }) as UserData;

  it("doesn't put back settings or stars another tab changed since this tab last read", async () => {
    const { filePath: a } = (await api.saveStory("{}")) as { filePath: string };
    await api.saveUserData(asHeld({ uiScale: "default", recentFiles: [recent(a, "2026-01-01")] }));
    const other = openTab();
    const [read] = await other.fetchUserData();
    const [mine] = await api.fetchUserData();
    await other.saveUserData({
      ...asHeld(read),
      uiScale: "large",
      recentFiles: [{ ...recent(a, "2026-01-01"), starred: true }],
    });
    // This tab still holds the data from before the other tab's save, and changes one setting.
    await api.saveUserData({ ...asHeld(mine), autosave: false });
    const [stored] = await api.fetchUserData();
    expect(stored).toMatchObject({
      uiScale: "large",
      autosave: false,
      recentFiles: [{ ...recent(a, "2026-01-01"), starred: true }],
    });
  });

  it("never counts a default the editor filled in as a change over another tab's setting", async () => {
    const { filePath: a } = (await api.saveStory("{}")) as { filePath: string };
    // Stored before Autosave existed: the editor fills it in as on.
    localStorage.setItem(USER_DATA_KEY, JSON.stringify({ recentFiles: [recent(a, "2026-01-01")] }));
    const other = openTab();
    const [read] = await other.fetchUserData();
    const [mine] = await api.fetchUserData();
    await api.saveUserData({ ...asHeld(mine), autosave: false });
    // The other tab stars the story, holding Autosave as on only because it filled it in.
    await other.saveUserData({ ...asHeld(read), recentFiles: [{ ...recent(a, "2026-01-01"), starred: true }] });
    const [stored] = await openTab().fetchUserData();
    expect(stored).toMatchObject({ autosave: false, recentFiles: [{ ...recent(a, "2026-01-01"), starred: true }] });
  });

  it("applies this tab's overlapping saves in turn, so a star taken off stays off", async () => {
    const { filePath: a } = (await api.saveStory("{}")) as { filePath: string };
    await api.saveUserData({ recentFiles: [recent(a, "2026-01-01")] } as unknown as UserData);
    await Promise.all([
      api.saveUserData({ recentFiles: [{ ...recent(a, "2026-01-01"), starred: true }] } as unknown as UserData),
      api.saveUserData({ recentFiles: [recent(a, "2026-01-01")] } as unknown as UserData),
    ]);
    const [stored] = await openTab().fetchUserData();
    expect(stored?.recentFiles).toEqual([recent(a, "2026-01-01")]);
  });

  it("measures a save asked for while a read is under way against what the tab held before it", async () => {
    await api.saveUserData({ uiScale: 1, autosave: true, recentFiles: [] } as unknown as UserData);
    const other = openTab();
    const [read] = await other.fetchUserData();
    await other.saveUserData({ ...read, uiScale: 2 } as unknown as UserData);
    // Save while a Welcome-triggered read is in flight.
    const reading = api.fetchUserData();
    await api.saveUserData({ uiScale: 1, autosave: false, recentFiles: [] } as unknown as UserData);
    await reading;
    const [stored] = await openTab().fetchUserData();
    expect(stored).toEqual({ uiScale: 2, autosave: false, recentFiles: [] });
  });

  it("reads and saves user data when the browser's stories can't be listed, dropping nothing", async () => {
    const { filePath: a } = (await api.saveStory("{}")) as { filePath: string };
    await api.saveUserData({ autosave: true, recentFiles: [recent(a, "2026-01-01")] } as unknown as UserData);
    await idb.closeIdb();
    const open = jest.spyOn(globalThis.indexedDB, "open").mockImplementation(() => {
      throw new DOMException("blocked", "InvalidStateError");
    });
    const error = jest.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      const tab = openTab();
      const [read] = await tab.fetchUserData();
      expect(read?.recentFiles).toEqual([recent(a, "2026-01-01")]);
      expect(await tab.saveUserData({ ...read, autosave: false } as unknown as UserData)).toBe(true);
      expect(JSON.parse(localStorage.getItem(USER_DATA_KEY) ?? "null")).toEqual({
        autosave: false,
        recentFiles: [recent(a, "2026-01-01")],
      });
    } finally {
      open.mockRestore();
      error.mockRestore();
    }
  });

  /** Makes localStorage refuse writes until the returned function is called. */
  const refuseWrites = () => {
    const setItem = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    const error = jest.spyOn(console, "error").mockImplementation(() => undefined);
    return () => {
      setItem.mockRestore();
      error.mockRestore();
    };
  };

  it("keeps a change whose write failed for the next save, beside other tabs' changes", async () => {
    await api.saveUserData({ uiScale: 1, autosave: true, colorMode: "dark", recentFiles: [] } as unknown as UserData);
    const allow = refuseWrites();
    expect(await api.saveUserData({ uiScale: 2, autosave: true, colorMode: "dark", recentFiles: [] } as unknown as UserData)).toBe(false);
    allow();
    const other = openTab();
    const [read] = await other.fetchUserData();
    await other.saveUserData({ ...read, colorMode: "light" } as unknown as UserData);
    await api.saveUserData({ uiScale: 2, autosave: false, colorMode: "dark", recentFiles: [] } as unknown as UserData);
    const [stored] = await openTab().fetchUserData();
    expect(stored).toEqual({ uiScale: 2, autosave: false, colorMode: "light", recentFiles: [] });
  });

  it("reads back a change whose write failed, and stores it once a write lands", async () => {
    await api.saveUserData({ uiScale: 1, recentFiles: [] } as unknown as UserData);
    const allow = refuseWrites();
    await api.saveUserData({ uiScale: 2, recentFiles: [] } as unknown as UserData);
    allow();
    const [read] = await api.fetchUserData();
    expect(read).toEqual({ uiScale: 2, recentFiles: [] });
    expect(JSON.parse(localStorage.getItem(USER_DATA_KEY) ?? "null")).toEqual({ uiScale: 2, recentFiles: [] });
  });

  it("keeps a story Recent lost when listing it couldn't be written back", async () => {
    const { filePath: a } = (await api.saveStory('{"title":"The Lighthouse"}')) as { filePath: string };
    await api.saveUserData({ autosave: true, recentFiles: [] } as unknown as UserData);
    const tab = openTab();
    const allow = refuseWrites();
    const [read] = await tab.fetchUserData();
    allow();
    expect(read?.recentFiles.map((file) => file.filePath)).toEqual([a]);
    await tab.saveUserData({ ...read, autosave: false } as unknown as UserData);
    const stored = JSON.parse(localStorage.getItem(USER_DATA_KEY) ?? "null");
    expect(stored.autosave).toBe(false);
    expect(stored.recentFiles.map((file: { filePath: string }) => file.filePath)).toEqual([a]);
  });

  it("still lists the browser's stories when the stored user data can't be read or written", async () => {
    const { filePath: a } = (await api.saveStory('{"title":"Kept"}')) as { filePath: string };
    localStorage.setItem(USER_DATA_KEY, "{not json");
    const setItem = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    const error = jest.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      const [stored] = await openTab().fetchUserData();
      expect(stored?.recentFiles.map((file) => file.filePath)).toEqual([a]);
    } finally {
      setItem.mockRestore();
      error.mockRestore();
    }
  });

  it("lists a story the browser holds that Recent lost, and writes the list back", async () => {
    const { filePath: a } = (await api.saveStory('{"title":"The Lighthouse"}')) as { filePath: string };
    await api.saveUserData({ autosave: true, recentFiles: [] } as unknown as UserData);
    const [stored] = await openTab().fetchUserData();
    expect(stored?.recentFiles).toEqual([
      { filePath: a, title: "The Lighthouse", modifiedAt: expect.any(String), createdAt: expect.any(String) },
    ]);
    expect(JSON.parse(localStorage.getItem(USER_DATA_KEY) ?? "null").recentFiles).toEqual(stored?.recentFiles);
  });
});

describe("stories", () => {
  it("saves a new story under a fresh browser key, and again under the same key", async () => {
    const first = await api.saveStory('{"title":"A"}');
    expect("filePath" in first! && isBrowserStoryKey(first.filePath)).toBe(true);
    const key = (first as { filePath: string }).filePath;
    expect(await api.saveStory('{"title":"B"}', key)).toEqual({ filePath: key });
    expect(await api.openStoryByPath(key)).toEqual({ storyJson: '{"title":"B"}', filePath: key });
  });

  it("keeps Save as under a new key, leaving the original", async () => {
    const { filePath: key } = (await api.saveStory('{"title":"A"}')) as { filePath: string };
    const { filePath: copy } = (await api.saveStoryAs('{"title":"A copy"}')) as { filePath: string };
    expect(copy).not.toBe(key);
    expect(textOf(await api.openStoryByPath(key))).toBe('{"title":"A"}');
  });

  it("autosaves to the story's key", async () => {
    const { filePath: key } = (await api.saveStory("{}")) as { filePath: string };
    expect(await api.autosaveStory('{"title":"Later"}', key)).toBeNull();
    expect(textOf(await api.openStoryByPath(key))).toBe('{"title":"Later"}');
  });

  it("can't autosave synchronously on close, so closing asks", () => {
    expect(api.autosaveStoryOnClose("{}", "browser:x")).toEqual(expect.any(String));
  });

  it("refuses a write over changes another tab saved since, so neither is lost silently", async () => {
    const { filePath: key } = (await api.saveStory('{"title":"A"}')) as { filePath: string };
    const other = openTab();
    await other.openStoryByPath(key);
    expect(await other.autosaveStory('{"title":"Other"}', key)).toBeNull();
    expect(await api.autosaveStory('{"title":"Stale"}', key)).toMatch(/^another tab changed or deleted it/);
    expect(textOf(await other.openStoryByPath(key))).toBe('{"title":"Other"}');
    expect(await api.saveStoryAs('{"title":"Stale"}')).toEqual({ filePath: expect.any(String) });
  });

  it("writes overlapping saves of one story in turn, each over the revision the last left", async () => {
    const { filePath: key } = (await api.saveStory('{"title":"A"}')) as { filePath: string };
    const saves = await Promise.all([
      api.saveStory('{"title":"B"}', key),
      api.autosaveStory('{"title":"C"}', key),
      api.saveStory('{"title":"D"}', key),
    ]);
    expect(saves).toEqual([{ filePath: key }, null, { filePath: key }]);
    expect(textOf(await api.openStoryByPath(key))).toBe('{"title":"D"}');
  });

  it("opens a story after this tab's write of it, so the next write expects the revision it left", async () => {
    const { filePath: key } = (await api.saveStory('{"title":"A"}')) as { filePath: string };
    const writing = api.autosaveStory('{"title":"B"}', key);
    expect(textOf(await api.openStoryByPath(key))).toBe('{"title":"B"}');
    expect(await writing).toBeNull();
    expect(await api.autosaveStory('{"title":"C"}', key)).toBeNull();
  });

  it("refuses a late write of a story this tab deleted, rather than bringing it back", async () => {
    const { filePath: key } = (await api.saveStory('{"title":"A"}')) as { filePath: string };
    expect(await api.deleteStory?.(key)).toBeNull();
    expect(await api.autosaveStory('{"title":"Late"}', key)).toMatch(/^another tab changed or deleted it/);
    expect(await api.openStoryByPath(key)).toEqual({ filePath: key, missing: true });
  });

  it("opens nothing for a deleted story", async () => {
    const { filePath: key } = (await api.saveStory("{}")) as { filePath: string };
    expect(await api.deleteStory?.(key)).toBeNull();
    expect(await api.openStoryByPath(key)).toEqual({ filePath: key, missing: true });
  });

  const STORY = '{"title":"Imported","nodes":[],"paths":[],"variables":[]}';

  it("imports a picked .sequill file, storing it only once the editor keeps it", async () => {
    mocked(pickFile).mockResolvedValue(new File([STORY], "imported.sequill"));
    mocked(readAsText).mockResolvedValue(STORY);
    const opened = (await api.openStory()) as { storyJson: string; filePath: string };
    expect(opened.storyJson).toBe(STORY);
    expect(isBrowserStoryKey(opened.filePath)).toBe(true);
    expect(await api.openStoryByPath(opened.filePath)).toEqual({ filePath: opened.filePath, missing: true });
    expect(await api.keepOpenedStory?.(opened.filePath)).toBeNull();
    expect(textOf(await api.openStoryByPath(opened.filePath))).toBe(STORY);
  });

  it("stores nothing for an import the editor turned down", async () => {
    mocked(pickFile).mockResolvedValue(new File([STORY], "imported.sequill"));
    mocked(readAsText).mockResolvedValue(STORY);
    const turnedDown = (await api.openStory()) as { filePath: string };
    expect(await api.openStoryByPath(turnedDown.filePath)).toEqual({ filePath: turnedDown.filePath, missing: true });
  });

  it("keeps an earlier pick when a later one comes back first", async () => {
    mocked(pickFile).mockResolvedValue(new File([STORY], "imported.sequill"));
    mocked(readAsText).mockResolvedValue(STORY);
    const first = (await api.openStory()) as { filePath: string };
    const second = (await api.openStory()) as { filePath: string };
    expect(await api.keepOpenedStory?.(second.filePath)).toBeNull();
    expect(await api.keepOpenedStory?.(first.filePath)).toBeNull();
    expect(textOf(await api.openStoryByPath(first.filePath))).toBe(STORY);
    expect(textOf(await api.openStoryByPath(second.filePath))).toBe(STORY);
  });

  it("says why it can't keep a pick it no longer holds", async () => {
    mocked(pickFile).mockResolvedValue(new File([STORY], "imported.sequill"));
    mocked(readAsText).mockResolvedValue(STORY);
    const oldest = (await api.openStory()) as { filePath: string };
    for (let i = 0; i < 5; i++) await api.openStory();
    expect(await api.keepOpenedStory?.(oldest.filePath)).toMatch(/no longer waiting/);
    expect(await api.openStoryByPath(oldest.filePath)).toEqual({ filePath: oldest.filePath, missing: true });
    const kept = (await api.openStory()) as { filePath: string };
    expect(await api.keepOpenedStory?.(kept.filePath)).toBeNull();
    expect(await api.keepOpenedStory?.(kept.filePath)).toMatch(/no longer waiting/);
  });

  it("opens nothing when the picker is cancelled", async () => {
    mocked(pickFile).mockResolvedValue(null);
    expect(await api.openStory()).toBeNull();
  });

  it("says why a file that isn't a story can't be opened", async () => {
    mocked(pickFile).mockResolvedValue(new File(["nope"], "nope.sequill"));
    const brokenNode = '{"title":"Broken","nodes":[null],"paths":[],"variables":[]}';
    for (const text of ["nope", "[]", '{"title":"No nodes"}', brokenNode]) {
      mocked(readAsText).mockResolvedValue(text);
      expect(await api.openStory()).toEqual({ filePath: "nope.sequill", error: "it isn't a Sequill story" });
    }
  });

  it("names a picked file it couldn't read by its own name", async () => {
    mocked(pickFile).mockResolvedValue(new File(["{}"], "locked.sequill"));
    mocked(readAsText).mockRejectedValue(new DOMException("denied", "NotReadableError"));
    const error = jest.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      expect(await api.openStory()).toEqual({ filePath: "locked.sequill", error: expect.any(String) });
    } finally {
      error.mockRestore();
    }
  });

  it("says why a stored story couldn't be read", async () => {
    const { filePath: key } = (await api.saveStory('{"title":"A"}')) as { filePath: string };
    await idb.closeIdb();
    const open = jest.spyOn(globalThis.indexedDB, "open").mockImplementation(() => {
      throw new DOMException("blocked", "InvalidStateError");
    });
    const error = jest.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      expect(await api.openStoryByPath(key)).toEqual({ filePath: key, error: expect.any(String) });
    } finally {
      open.mockRestore();
      error.mockRestore();
    }
  });

  it("downloads a story as a .sequill file named after its title", () => {
    api.downloadStory?.('{"title":"The Lighthouse"}', "The Lighthouse");
    expect(downloadFile).toHaveBeenCalledWith(
      "The Lighthouse.sequill",
      '{"title":"The Lighthouse"}',
      "application/json",
    );
  });
});

describe("recovery", () => {
  it("writes, reads and clears the recovery copy", async () => {
    expect(await api.readRecovery()).toBeNull();
    expect(await api.writeRecovery('{"story":1}')).toBeNull();
    expect(await api.readRecovery()).toBe('{"story":1}');
    await api.clearRecovery();
    expect(await api.readRecovery()).toBeNull();
  });

  it("fails the recovery calls, rather than waiting forever, when the tab's lock can't be requested", async () => {
    const request = jest
      .spyOn(fakeLocks, "request")
      .mockImplementation(() => Promise.reject(new DOMException("not allowed", "SecurityError")));
    try {
      const tab = openTab();
      await expect(tab.readRecovery()).rejects.toThrow("not allowed");
      expect(await tab.writeRecovery('{"story":"draft"}')).toEqual(expect.any(String));
    } finally {
      request.mockRestore();
    }
  });

  it("keeps each tab's copy its own while both are open", async () => {
    const other = openTab();
    await api.writeRecovery('{"story":"mine"}');
    await other.writeRecovery('{"story":"theirs"}');
    await other.clearRecovery();
    expect(await api.readRecovery()).toBe('{"story":"mine"}');
    expect(await openTab().readRecovery()).toBeNull();
  });

  it("offers a closed tab's copy to the next tab, once", async () => {
    await api.writeRecovery('{"story":"left behind"}');
    held.clear(); // the tab closes
    const next = openTab();
    expect(await next.readRecovery()).toBe('{"story":"left behind"}');
    expect(await openTab().readRecovery()).toBeNull();
    await next.clearRecovery();
    expect(await next.readRecovery()).toBeNull();
  });

  it("keeps a copy too large for one string, and offers it to the next tab", async () => {
    const { structuredClone: clone, Blob: DomBlob } = globalThis;
    const { MessageChannel, receiveMessageOnPort } = jest.requireActual("node:worker_threads");
    globalThis.Blob = jest.requireActual("node:buffer").Blob;
    globalThis.structuredClone = <T>(value: T): T => {
      const { port1, port2 } = new MessageChannel();
      port1.postMessage(value);
      const { message } = receiveMessageOnPort(port2);
      port1.close();
      return message;
    };
    try {
      const large = JSON.stringify({ story: "a".repeat(storedText.MAX_STORED_STRING) });
      expect(await api.writeRecovery(large)).toBeNull();
      const [key] = await idb.idbKeys("app");
      expect((await idb.idbGet<{ json: unknown }>("app", key))?.json).toBeInstanceOf(Blob);
      expect((await api.readRecovery()) === large).toBe(true);
      held.clear(); // the tab closes
      const next = openTab();
      expect((await next.readRecovery()) === large).toBe(true);
      expect((await next.readRecovery()) === large).toBe(true);
    } finally {
      globalThis.structuredClone = clone;
      globalThis.Blob = DomBlob;
    }
  });

  describe.each([
    ["record", (): jest.SpyInstance => jest.spyOn(idb, "idbGet")],
    ["text", (): jest.SpyInstance => jest.spyOn(storedText, "readStoredText")],
  ])("when a copy's %s can't be read", (_, spyOnRead) => {
    const failReads = async (count: number, act: () => Promise<void>) => {
      const log = jest.spyOn(console, "error").mockImplementation(() => undefined);
      const read = spyOnRead();
      for (let i = 0; i < count; i++) read.mockRejectedValueOnce(new DOMException("gone", "NotReadableError"));
      try {
        await act();
      } finally {
        read.mockRestore();
        log.mockRestore();
      }
    };

    it("passes over it for one another tab left behind", async () => {
      const copies = ['{"story":"first"}', '{"story":"mine"}', '{"story":"second"}'];
      await openTab().writeRecovery(copies[0]);
      await openTab().writeRecovery(copies[2]);
      await openTab().writeRecovery(copies[1]);
      held.clear(); // the tabs close
      const reloaded = createWebMenuAPI();
      await failReads(2, async () => {
        expect([copies[0], copies[2]]).toContain(await reloaded.readRecovery());
      });
      const offered: (string | null)[] = [];
      for (const tab of [reloaded, openTab(), openTab()]) offered.push(await tab.readRecovery());
      expect(offered.sort()).toEqual(copies);
    });

    it("keeps the tab's own through a later write and clear, with no other to take", async () => {
      await api.writeRecovery('{"story":"mine"}');
      held.clear(); // the tab reloads
      const reloaded = createWebMenuAPI();
      await failReads(1, async () => expect(await reloaded.readRecovery()).toBeNull());
      await reloaded.writeRecovery('{"story":"new"}');
      expect(await reloaded.readRecovery()).toBe('{"story":"new"}');
      await reloaded.clearRecovery();
      expect(await openTab().readRecovery()).toBe('{"story":"mine"}');
    });

    it("keeps the tab's own through a later write and clear, with another taken over", async () => {
      await openTab().writeRecovery('{"story":"left behind"}');
      await openTab().writeRecovery('{"story":"mine"}');
      held.clear(); // both tabs close, and the second reopens
      const reloaded = createWebMenuAPI();
      await failReads(1, async () => expect(await reloaded.readRecovery()).toBe('{"story":"left behind"}'));
      await reloaded.writeRecovery('{"story":"edited"}');
      expect(await reloaded.readRecovery()).toBe('{"story":"edited"}');
      await reloaded.clearRecovery();
      expect(await openTab().readRecovery()).toBe('{"story":"mine"}');
      expect(await idb.idbKeys("app")).toHaveLength(1);
    });

    it("keeps the tab's own from a write made while it's still being read", async () => {
      await api.writeRecovery('{"story":"mine"}');
      held.clear(); // the tab reloads
      const reloaded = createWebMenuAPI();
      await failReads(1, async () => {
        await Promise.all([reloaded.readRecovery(), reloaded.writeRecovery('{"story":"new"}')]);
      });
      expect(await openTab().readRecovery()).toBe('{"story":"mine"}');
      expect(await reloaded.readRecovery()).toBe('{"story":"new"}');
    });
  });

  it("starts a fresh session when it can't read its own copy or look for others", async () => {
    await api.writeRecovery('{"story":"mine"}');
    held.clear(); // the tab reloads
    const log = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const lost = new DOMException("lost", "UnknownError");
    const reads = [jest.spyOn(idb, "idbGet"), jest.spyOn(idb, "idbKeys")].map((spy: jest.SpyInstance) =>
      spy.mockRejectedValueOnce(lost),
    );
    const reloaded = createWebMenuAPI();
    expect(await reloaded.readRecovery()).toBeNull();
    [...reads, log].forEach((spy) => spy.mockRestore());
    await reloaded.writeRecovery('{"story":"new"}');
    await reloaded.clearRecovery();
    expect(await openTab().readRecovery()).toBe('{"story":"mine"}');
  });

  it("offers a closed tab's copy to one tab until it's discarded, even with no room to write", async () => {
    await api.writeRecovery('{"story":"left behind"}');
    held.clear(); // the tab closes
    const put = jest.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    try {
      const next = openTab();
      expect(await next.readRecovery()).toBe('{"story":"left behind"}');
      expect(await openTab().readRecovery()).toBeNull();
      await next.clearRecovery();
      expect(await next.readRecovery()).toBeNull();
      expect(await openTab().readRecovery()).toBeNull();
    } finally {
      put.mockRestore();
    }
  });

  it("keeps a copy it took over after a reload", async () => {
    await api.writeRecovery('{"story":"left behind"}');
    held.clear(); // the tab closes
    await openTab().readRecovery();
    held.clear(); // the next tab reloads
    const reloaded = createWebMenuAPI();
    expect(await reloaded.readRecovery()).toBe('{"story":"left behind"}');
    await reloaded.writeRecovery('{"story":"edited"}');
    held.clear(); // it reloads again
    expect(await createWebMenuAPI().readRecovery()).toBe('{"story":"edited"}');
    expect(await idb.idbKeys("app")).toHaveLength(1);
  });

  it("leaves a copy whose tab reopened, and takes the next one left behind", async () => {
    await api.writeRecovery('{"story":"first"}');
    const other = openTab();
    await other.writeRecovery('{"story":"second"}');
    held.clear(); // both tabs close
    // The second reloads: sessionStorage still holds its session, which it takes back.
    const reloaded = createWebMenuAPI();
    expect(await reloaded.readRecovery()).toBe('{"story":"second"}');
    expect(await openTab().readRecovery()).toBe('{"story":"first"}');
    expect(await reloaded.readRecovery()).toBe('{"story":"second"}');
  });

  it("restores a draft over the revision it was based on, after the tab reloads", async () => {
    const { filePath: key } = (await api.saveStory('{"title":"A"}')) as { filePath: string };
    await api.writeRecovery(JSON.stringify({ v: 1, story: {}, filePath: key }));
    held.clear(); // the tab reloads
    const reloaded = createWebMenuAPI();
    expect(JSON.parse((await reloaded.readRecovery()) ?? "null")?.filePath).toBe(key);
    expect(await reloaded.autosaveStory('{"title":"Restored"}', key)).toBeNull();
  });

  it("still finds a conflict when another tab saved the story after the draft", async () => {
    const { filePath: key } = (await api.saveStory('{"title":"A"}')) as { filePath: string };
    await api.writeRecovery(JSON.stringify({ v: 1, story: {}, filePath: key }));
    const other = openTab();
    await other.openStoryByPath(key);
    await other.saveStory('{"title":"Other"}', key);
    held.clear();
    const reloaded = openTab();
    await reloaded.readRecovery();
    expect(await reloaded.autosaveStory('{"title":"Restored"}', key)).toMatch(/^another tab changed or deleted it/);
  });

  it("gives a duplicated tab its own session", async () => {
    await api.writeRecovery('{"story":"original"}');
    // A duplicated tab copies sessionStorage, so it starts with the original's session.
    const duplicate = createWebMenuAPI();
    expect(await duplicate.readRecovery()).toBeNull();
    await duplicate.clearRecovery();
    expect(await api.readRecovery()).toBe('{"story":"original"}');
  });
});

describe("exportStory", () => {
  const files = { html: "<p>", js: "player", themeCss: "theme" };

  it("downloads one HTML file", async () => {
    expect(await api.exportStory(files, "The Lighthouse", "html")).toEqual({ filePath: "The Lighthouse.html" });
    expect(downloadFile).toHaveBeenCalledWith("The Lighthouse.html", "<p>", "text/html");
  });

  it("downloads a ZIP laid out as the desktop app writes it", async () => {
    expect(await api.exportStory(files, "The Lighthouse", "zip")).toEqual({ filePath: "The Lighthouse.zip" });
    const [name, blob, type] = mocked(downloadFile).mock.calls[0];
    expect([name, type]).toEqual(["The Lighthouse.zip", "application/zip"]);
    const zip = await JSZip.loadAsync(blob as Blob);
    expect(Object.keys(zip.files).filter((path) => !zip.files[path].dir).sort()).toEqual([
      "css/theme.css",
      "index.html",
      "js/index.js",
    ]);
    expect(await zip.file("index.html")!.async("string")).toBe("<p>");
  });
});

describe("exporting images", () => {
  it("writes them into the ZIP as files", async () => {
    const images = [
      { path: "images/hall.png", content: "aGFsbA==", base64: true },
      { path: "images/map.svg", content: "<svg/>" },
    ];
    await api.exportStory({ html: "<p>", images }, "The Lighthouse", "zip");
    const zip = await JSZip.loadAsync(mocked(downloadFile).mock.lastCall[1] as Blob);
    expect(await zip.file("images/hall.png")!.async("string")).toBe("hall");
    expect(await zip.file("images/map.svg")!.async("string")).toBe("<svg/>");
  });
});

describe("selectImageFile", () => {
  it("reads a picked image's name and data", async () => {
    mocked(pickFile).mockResolvedValue(new File(["x"], "a.png", { type: "image/png" }));
    mocked(readAsDataUrl).mockResolvedValue("data:image/png;base64,eA==");
    expect(await api.selectImageFile()).toEqual({ name: "a.png", data: "data:image/png;base64,eA==" });
  });
});

describe("selectSoundFile", () => {
  it("reads a picked sound under the type of its extension, whatever the browser calls it", async () => {
    mocked(pickFile).mockResolvedValue(new File(["x"], "Rain.OGG", { type: "video/ogg" }));
    mocked(readAsDataUrl).mockResolvedValue("data:video/ogg;base64,eA==");
    expect(await api.selectSoundFile()).toEqual({ name: "Rain.OGG", data: "data:audio/ogg;base64,eA==" });
    expect(pickFile).toHaveBeenLastCalledWith(".mp3,.m4a,.ogg,.wav");
  });

  it("says why a file can't be read", async () => {
    mocked(pickFile).mockResolvedValue(new File(["x"], "rain.mp3"));
    mocked(readAsDataUrl).mockRejectedValueOnce(new Error("the file changed"));
    expect(await api.selectSoundFile()).toEqual({ name: "rain.mp3", error: "the file changed" });
  });

  it("returns a file it can't use without data, and null when none is picked", async () => {
    mocked(pickFile).mockResolvedValueOnce(new File(["x"], "notes.txt", { type: "text/plain" }));
    mocked(readAsDataUrl).mockResolvedValue("data:text/plain;base64,eA==");
    expect(await api.selectSoundFile()).toEqual({ name: "notes.txt", data: "" });
    mocked(pickFile).mockResolvedValueOnce(null);
    expect(await api.selectSoundFile()).toBeNull();
  });
});

describe("picking a file", () => {
  it("names it before reading it, and nothing when cancelled", async () => {
    const onPicked = jest.fn();
    mocked(pickFile).mockResolvedValueOnce(new File(["12345"], "storm.sequill"));
    mocked(readAsText).mockImplementationOnce(async () => {
      expect(onPicked).toHaveBeenCalledWith("storm.sequill", 5);
      return "[]";
    });
    await api.openStory(onPicked);
    mocked(pickFile).mockResolvedValueOnce(new File(["123"], "bell.mp3"));
    mocked(readAsDataUrl).mockResolvedValueOnce("data:audio/mpeg;base64,AAAA");
    await api.selectSoundFile(onPicked);
    expect(onPicked).toHaveBeenLastCalledWith("bell.mp3", 3);
    mocked(pickFile).mockResolvedValue(null);
    await api.openStory(onPicked);
    await api.selectSoundFile(onPicked);
    expect(onPicked).toHaveBeenCalledTimes(2);
  });

  it("needs no choosing where to save", async () => {
    const onPicked = jest.fn();
    await api.saveStory("{}", undefined, onPicked);
    await api.saveStoryAs("{}", onPicked);
    expect(onPicked).toHaveBeenCalledTimes(2);
  });
});

describe("readMeaningModel", () => {
  afterEach(() => {
    delete (globalThis as { fetch?: unknown }).fetch;
  });

  it("fetches a known model from the site's models folder", async () => {
    const bytes = new Uint8Array([1, 2, 3]);
    const fetch = jest.fn().mockResolvedValue({ ok: true, arrayBuffer: async () => bytes.buffer });
    globalThis.fetch = fetch;
    expect(await api.readMeaningModel("potion-base-8M")).toEqual(bytes);
    expect(fetch.mock.calls[0][0]).toMatch(/^\/models\/.+\.bin$/);
  });

  it("reports how much has been read", async () => {
    const chunks = [new Uint8Array([1, 2]), new Uint8Array([3])];
    const read = async () => (chunks.length ? { done: false, value: chunks.shift() } : { done: true });
    globalThis.fetch = jest.fn().mockResolvedValue({ ok: true, body: { getReader: () => ({ read }) } });
    const progress: number[] = [];
    expect(await api.readMeaningModel("potion-base-8M", (bytes) => progress.push(bytes))).toEqual(
      new Uint8Array([1, 2, 3]),
    );
    expect(progress).toEqual([2, 3]);
  });

  it("reads null for an unknown model or a failed fetch", async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({ ok: false });
    expect(await api.readMeaningModel("potion-base-8M")).toBeNull();
    expect(await api.readMeaningModel("nope")).toBeNull();
  });
});

describe("menu events", () => {
  it("passes the in-page menu's actions to the editor's listeners", () => {
    const onSave = jest.fn();
    const onExample = jest.fn();
    const stop = api.onSave(onSave);
    api.onOpenExample(onExample);
    fireMenuAction("save");
    fireMenuAction("openExample", "phosphor");
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onExample).toHaveBeenCalledWith("phosphor");
    stop();
    expect(fireMenuAction("save")).toBe(false);
  });
});

describe("Open recent", () => {
  it("hands the chosen story over once, as the latest request", async () => {
    const onOpenFile = jest.fn();
    const stop = api.onOpenFile(onOpenFile);
    fireMenuAction("openRecent", "browser:storm");
    fireMenuAction("openRecent", "browser:gale");
    expect(onOpenFile).toHaveBeenCalledTimes(2);
    expect(await api.takeFileToOpen()).toEqual({ filePath: "browser:gale", request: 2 });
    expect(await api.takeFileToOpen()).toBeNull();
    stop();
    expect(fireMenuAction("openRecent", "browser:storm")).toBe(false);
  });
});

describe("the rest of the bridge", () => {
  it("reports the build's version", async () => {
    expect(await api.getVersion()).toBe("1.2.3");
  });

  it("resolves the language from the browser's", async () => {
    const info = await api.getLanguageInfo();
    expect(info.systemLanguages).toEqual([...navigator.languages]);
    expect(["en-US", "en-GB"]).toContain(info.locale);
  });

  it("paints the page and its theme colour in the editor's colour mode", () => {
    document.head.innerHTML = '<meta name="theme-color" content="#000000">';
    api.setColorMode("light");
    expect(document.documentElement.style.backgroundColor).toBe("rgb(245, 244, 240)");
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute("content")).toBe(
      COLOR_TOKENS.light.chrome,
    );
  });

  it("never reveals a download", async () => {
    expect(await api.revealFile("The Lighthouse.zip")).toBe(false);
  });
});
