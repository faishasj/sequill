import "fake-indexeddb/auto";
import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { closeIdb, idbGet, idbKeys, idbMove, idbPut } from "../../web/idb";
import { MAX_STORED_STRING } from "../../web/stored-text";
import {
  deleteBrowserStory,
  describeStorageError,
  listBrowserStoryKeys,
  isBrowserStoryKey,
  newBrowserStoryKey,
  readBrowserStory,
  readBrowserStoryInfo,
  StoredStory,
  StoryConflictError,
  writeBrowserStory,
} from "../../web/story-store";

beforeEach(async () => {
  await closeIdb();
  globalThis.indexedDB = new IDBFactory();
});

describe("browser story keys", () => {
  it("makes a fresh key each time, which reads as a browser key", () => {
    const a = newBrowserStoryKey();
    const b = newBrowserStoryKey();
    expect(a).not.toBe(b);
    expect(isBrowserStoryKey(a)).toBe(true);
  });

  it("tells a file path from a browser key", () => {
    expect(isBrowserStoryKey("/Users/ada/The Lighthouse.sequill")).toBe(false);
    expect(isBrowserStoryKey("C:\\Stories\\browser.sequill")).toBe(false);
  });
});

describe("browser stories", () => {
  it("opens the database again once the browser closes the connection", async () => {
    const opened: IDBDatabase[] = [];
    const open = indexedDB.open.bind(indexedDB);
    jest.spyOn(indexedDB, "open").mockImplementation((...args) => {
      const request = open(...args);
      request.addEventListener("success", () => opened.push(request.result));
      return request;
    });
    const key = newBrowserStoryKey();
    await writeBrowserStory(key, '{"title":"A"}', null);
    // As when the user clears site data: the browser closes the connection and fires `close`.
    const [db] = opened;
    db.close();
    db.onclose?.call(db, new Event("close"));
    expect(await readBrowserStory(key)).toEqual({ json: '{"title":"A"}', rev: 1 });
    expect(opened).toHaveLength(2);
  });

  it("reads back what was written, with its revision", async () => {
    const key = newBrowserStoryKey();
    expect(await writeBrowserStory(key, '{"title":"A"}', null)).toBe(1);
    expect(await readBrowserStory(key)).toEqual({ json: '{"title":"A"}', rev: 1 });
  });

  it("writes over the revision it was given, counting up", async () => {
    const key = newBrowserStoryKey();
    await writeBrowserStory(key, '{"title":"A"}', null);
    expect(await writeBrowserStory(key, '{"title":"B"}', 1)).toBe(2);
    expect(await readBrowserStory(key)).toEqual({ json: '{"title":"B"}', rev: 2 });
    expect(await idbKeys("stories")).toEqual([key]);
  });

  it("refuses to write over a revision another tab wrote since", async () => {
    const key = newBrowserStoryKey();
    await writeBrowserStory(key, '{"title":"A"}', null);
    await writeBrowserStory(key, '{"title":"B"}', 1);
    await expect(writeBrowserStory(key, '{"title":"stale"}', 1)).rejects.toBeInstanceOf(StoryConflictError);
    expect((await readBrowserStory(key))?.json).toBe('{"title":"B"}');
  });

  it("refuses a new story's write over one that exists, and a write to a story deleted since", async () => {
    const key = newBrowserStoryKey();
    await writeBrowserStory(key, "{}", null);
    expect(await listBrowserStoryKeys()).toEqual(new Set([key]));
    await expect(writeBrowserStory(key, "{}", null)).rejects.toBeInstanceOf(StoryConflictError);
    await deleteBrowserStory(key);
    await expect(writeBrowserStory(key, "{}", 1)).rejects.toBeInstanceOf(StoryConflictError);
    expect(await listBrowserStoryKeys()).toEqual(new Set());
  });

  it("reads a story saved before revisions as revision 0", async () => {
    const key = newBrowserStoryKey();
    await idbPut("stories", key, { json: "{}", savedAt: "2026-01-01T00:00:00.000Z" });
    expect(await readBrowserStory(key)).toEqual({ json: "{}", rev: 0 });
    expect(await writeBrowserStory(key, '{"a":1}', 0)).toBe(1);
  });

  it("stores a story too large for one string as a Blob, and as a string again once it's smaller", async () => {
    const key = newBrowserStoryKey();
    const large = JSON.stringify({ title: "“Grande”", sound: "a".repeat(MAX_STORED_STRING) });
    await writeBrowserStory(key, large, null);
    expect((await idbGet<StoredStory>("stories", key))?.json).toBeInstanceOf(Blob);
    const read = await readBrowserStory(key);
    expect(read?.rev).toBe(1);
    expect(read?.json === large).toBe(true);
    expect((await readBrowserStoryInfo(key))?.title).toBe("“Grande”");
    await expect(writeBrowserStory(key, "{}", null)).rejects.toBeInstanceOf(StoryConflictError);
    await writeBrowserStory(key, "{}", 1);
    expect((await idbGet<StoredStory>("stories", key))?.json).toBe("{}");
  });

  it("rejects with the browser's own error when it refuses the story, keeping the last version", async () => {
    const key = newBrowserStoryKey();
    await writeBrowserStory(key, '{"title":"A"}', null);
    const refusal = new DOMException("BlobURLs are not yet supported.", "DataCloneError");
    const put = jest.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
      throw refusal;
    });
    try {
      await expect(writeBrowserStory(key, '{"title":"B"}', 1)).rejects.toBe(refusal);
    } finally {
      put.mockRestore();
    }
    expect(await readBrowserStory(key)).toEqual({ json: '{"title":"A"}', rev: 1 });
  });

  it("rejects with the browser's own error when it refuses a move, keeping the record", async () => {
    await idbPut("app", "from", "draft");
    const refusal = new DOMException("full", "QuotaExceededError");
    const put = jest.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
      throw refusal;
    });
    try {
      await expect(idbMove("app", "from", "to")).rejects.toBe(refusal);
    } finally {
      put.mockRestore();
    }
    expect(await idbKeys("app")).toEqual(["from"]);
  });

  it("reads null for a story it doesn't hold or a key that isn't a browser key", async () => {
    expect(await readBrowserStory(newBrowserStoryKey())).toBeNull();
    expect(await readBrowserStory("/tmp/a.sequill")).toBeNull();
  });

  it("deletes a story", async () => {
    const key = newBrowserStoryKey();
    const kept = newBrowserStoryKey();
    await writeBrowserStory(key, "{}", null);
    await writeBrowserStory(kept, "{}", null);
    await deleteBrowserStory(key);
    expect(await readBrowserStory(key)).toBeNull();
    expect(await idbKeys("stories")).toEqual([kept]);
  });
});

describe("describeStorageError", () => {
  it("says the browser is full when the quota runs out", () => {
    const error = Object.assign(new Error("quota"), { name: "QuotaExceededError" });
    expect(describeStorageError(error)).toBe("the browser has no room left for it");
  });

  it.each([
    ["UnknownError", "The serialized keys and/or value are too large (size=179463210 bytes, max=133169152 bytes)."],
    ["DataCloneError", "BlobURLs are not yet supported."],
  ])("says the story is too large when the browser refuses it with a %s", (name, message) => {
    expect(describeStorageError(new DOMException(message, name))).toBe(
      "it's too large for this browser to keep",
    );
  });

  it("says another tab changed the story", () => {
    expect(describeStorageError(new StoryConflictError())).toMatch(/^another tab changed or deleted it/);
  });

  it("gives any other error's message", () => {
    expect(describeStorageError(new Error("The database connection is closing."))).toBe(
      "The database connection is closing.",
    );
    expect(describeStorageError("broken")).toBe("broken");
  });
});
