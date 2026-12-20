import { createStoryFileWrites } from "@utils";

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const landed = (error: string | null) => !error;

describe("createStoryFileWrites", () => {
  it("knows a write of another version is landing until it lands", async () => {
    const writes = createStoryFileWrites();
    const save = deferred<string | null>();
    const writing = writes.write("/a.sequill", 1, "B", () => save.promise, landed);
    expect(writes.landingOther("/a.sequill", "A")).toBe(true);
    expect(writes.landingOther("/a.sequill", "B")).toBe(false);
    expect(writes.landingOther("/b.sequill", "A")).toBe(false);
    save.resolve(null);
    await writing;
    await Promise.resolve();
    expect(writes.landingOther("/a.sequill", "A")).toBe(false);
  });

  it("settles on what the last write to land put in the file, after waiting for it", async () => {
    const writes = createStoryFileWrites();
    const first = deferred<string | null>();
    const second = deferred<string | null>();
    void writes.write("/a.sequill", 1, "B", () => first.promise, landed);
    void writes.write("/a.sequill", 1, "C", () => second.promise, landed);
    const settled = writes.settled("/a.sequill", 1, "A");
    first.resolve(null);
    second.resolve(null);
    expect(await settled).toBe("C");
  });

  it("settles on what was saved on record when nothing landed for that load", async () => {
    const writes = createStoryFileWrites();
    const failed = deferred<string | null>();
    void writes.write("/a.sequill", 1, "B", () => failed.promise, landed);
    failed.resolve("permission denied");
    expect(await writes.settled("/a.sequill", 1, "A")).toBe("A");
    // A write from an earlier load of the file says nothing about this one.
    await writes.write("/a.sequill", 1, "C", async (): Promise<string | null> => null, landed);
    expect(await writes.settled("/a.sequill", 2, "A")).toBe("A");
    expect(await writes.settled(null, 1, "A")).toBe("A");
  });

  it("counts a rejected write as landed without changing the file", async () => {
    const writes = createStoryFileWrites();
    const save = deferred<string | null>();
    const writing = writes.write("/a.sequill", 1, "B", () => save.promise, landed);
    save.reject(new Error("gone"));
    await expect(writing).rejects.toThrow("gone");
    expect(await writes.settled("/a.sequill", 1, "A")).toBe("A");
    expect(writes.landingOther("/a.sequill", "A")).toBe(false);
  });

  it("takes a save noted another way as what the file holds", async () => {
    const writes = createStoryFileWrites();
    writes.note("/b.sequill", 1, "D");
    expect(await writes.settled("/b.sequill", 1, "A")).toBe("D");
  });

  it("keeps only the latest load's file contents, and forgets them once released", async () => {
    const writes = createStoryFileWrites();
    writes.note("/a.sequill", 1, "B");
    writes.note("/b.sequill", 2, "C");
    // An earlier load's write landing late never replaces a later load's.
    writes.note("/b.sequill", 1, "old");
    expect(await writes.settled("/a.sequill", 1, "A")).toBe("A");
    expect(await writes.settled("/b.sequill", 2, "A")).toBe("C");
    writes.release(2);
    expect(await writes.settled("/b.sequill", 2, "A")).toBe("A");
  });
});
