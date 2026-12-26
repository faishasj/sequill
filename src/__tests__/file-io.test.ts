import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import {
  describeReadError,
  describeWriteError,
  isMissingFileError,
  readSoundFile,
  writeFileAtomic,
  writeFileAtomicSync,
} from "../file-io";

let dir: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "sequill-file-io-"));
});

afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

const writers = [
  ["writeFileAtomic", writeFileAtomic],
  ["writeFileAtomicSync", writeFileAtomicSync],
] as const;

describe.each(writers)("%s", (_name, write) => {
  it("creates the file", async () => {
    const file = path.join(dir, "story.sequill");
    await write(file, "{}");
    expect(fs.readFileSync(file, "utf-8")).toBe("{}");
  });

  it("replaces an existing file and leaves no temp file beside it", async () => {
    const file = path.join(dir, "story.sequill");
    fs.writeFileSync(file, "old");
    await write(file, "new");
    expect(fs.readFileSync(file, "utf-8")).toBe("new");
    expect(fs.readdirSync(dir)).toEqual(["story.sequill"]);
  });

  it("keeps the old file whole when the write fails", async () => {
    // The target is a folder, so the rename over it fails after the temp file is written.
    const target = path.join(dir, "story.sequill");
    fs.mkdirSync(target);
    fs.writeFileSync(path.join(target, "inside"), "kept");

    await expect(async () => write(target, "new")).rejects.toThrow();
    expect(fs.readFileSync(path.join(target, "inside"), "utf-8")).toBe("kept");
    expect(fs.readdirSync(dir)).toEqual(["story.sequill"]);
  });

  it("fails when the folder doesn't exist", async () => {
    await expect(async () =>
      write(path.join(dir, "missing", "story.sequill"), "{}"),
    ).rejects.toMatchObject({ code: "ENOENT" });
  });
});

describe("writeFileAtomic called again before a write finishes", () => {
  afterEach(() => jest.restoreAllMocks());

  it("writes in the order it was called, within the same millisecond", async () => {
    jest.spyOn(Date, "now").mockReturnValue(1_700_000_000_000);
    const file = path.join(dir, "userData.json");
    await Promise.all(["one", "two", "three"].map((data) => writeFileAtomic(file, data)));
    expect(fs.readFileSync(file, "utf-8")).toBe("three");
    expect(fs.readdirSync(dir)).toEqual(["userData.json"]);
  });

  it("carries on after a write that fails", async () => {
    const file = path.join(dir, "userData.json");
    const writeFile = jest.spyOn(fs.promises, "writeFile").mockRejectedValueOnce(new Error("busy"));
    const results = await Promise.allSettled([writeFileAtomic(file, "one"), writeFileAtomic(file, "two")]);
    expect(results.map((result) => result.status)).toEqual(["rejected", "fulfilled"]);
    expect(writeFile).toHaveBeenCalledTimes(2);
    expect(fs.readFileSync(file, "utf-8")).toBe("two");
    expect(fs.readdirSync(dir)).toEqual(["userData.json"]);
  });
});

describe("writeFileAtomicSync while writeFileAtomic is still writing", () => {
  it("drops queued writes, which hold older data", async () => {
    const file = path.join(dir, "story.sequill");
    const writes = [writeFileAtomic(file, "one"), writeFileAtomic(file, "two")];
    writeFileAtomicSync(file, "closing");
    await Promise.all(writes);
    expect(fs.readFileSync(file, "utf-8")).toBe("closing");
    expect(fs.readdirSync(dir)).toEqual(["story.sequill"]);
  });

  it("drops a write whose temp file is already written", async () => {
    const file = path.join(dir, "story.sequill");
    const writeFile = fs.promises.writeFile;
    jest.spyOn(fs.promises, "writeFile").mockImplementationOnce(async (...args) => {
      await writeFile(...args);
      writeFileAtomicSync(file, "closing");
    });
    await writeFileAtomic(file, "older");
    jest.restoreAllMocks();
    expect(fs.readFileSync(file, "utf-8")).toBe("closing");
    expect(fs.readdirSync(dir)).toEqual(["story.sequill"]);
  });

  it("writes what's asked for after it", async () => {
    const file = path.join(dir, "story.sequill");
    writeFileAtomicSync(file, "closing");
    await writeFileAtomic(file, "reopened");
    expect(fs.readFileSync(file, "utf-8")).toBe("reopened");
  });
});

describe("writeFileAtomic with bytes", () => {
  it("writes them as they are", async () => {
    const file = path.join(dir, "story.zip");
    await writeFileAtomic(file, new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0xff]));
    expect([...fs.readFileSync(file)]).toEqual([0x50, 0x4b, 0x03, 0x04, 0xff]);
  });
});

describe("describeWriteError", () => {
  const errno = (code: string) => Object.assign(new Error(`${code}: raw`), { code });

  it("names common failures in words", () => {
    expect(describeWriteError(errno("ENOENT"))).toBe("its folder no longer exists");
    expect(describeWriteError(errno("EACCES"))).toBe("permission denied");
    expect(describeWriteError(errno("EPERM"))).toBe("permission denied");
    expect(describeWriteError(errno("EROFS"))).toBe("the disk is read-only");
    expect(describeWriteError(errno("ENOSPC"))).toBe("the disk is full");
  });

  it("falls back to the error's message", () => {
    expect(describeWriteError(errno("EIO"))).toBe("EIO: raw");
    expect(describeWriteError("boom")).toBe("boom");
  });
});

describe("describeReadError", () => {
  const errno = (code: string) => Object.assign(new Error(`${code}: raw`), { code });

  it("names common failures in words", () => {
    expect(describeReadError(errno("EACCES"))).toBe("permission denied");
    expect(describeReadError(errno("EPERM"))).toBe("permission denied");
    expect(describeReadError(errno("EISDIR"))).toBe("it's a folder");
  });

  it("falls back to the error's message", () => {
    expect(describeReadError(errno("EIO"))).toBe("EIO: raw");
    expect(describeReadError("boom")).toBe("boom");
  });
});

describe("isMissingFileError", () => {
  const errno = (code: string) => Object.assign(new Error(code), { code });

  it("holds when nothing is at the path", () => {
    expect(isMissingFileError(errno("ENOENT"))).toBe(true);
    expect(isMissingFileError(errno("ENOTDIR"))).toBe(true);
  });

  it("doesn't hold for other failures", () => {
    expect(isMissingFileError(errno("EACCES"))).toBe(false);
    expect(isMissingFileError(errno("EISDIR"))).toBe(false);
    expect(isMissingFileError(null)).toBe(false);
  });
});

describe("readSoundFile", () => {
  it("reads a sound, and leaves out the data of any other file", async () => {
    fs.writeFileSync(path.join(dir, "rain.mp3"), "x");
    fs.writeFileSync(path.join(dir, "notes.txt"), "x");
    expect(await readSoundFile(path.join(dir, "rain.mp3"))).toEqual({ name: "rain.mp3", data: "data:audio/mpeg;base64,eA==" });
    expect(await readSoundFile(path.join(dir, "notes.txt"))).toEqual({ name: "notes.txt", data: "" });
  });

  it("says why a file can't be read", async () => {
    jest.spyOn(console, "error").mockImplementationOnce(() => undefined);
    fs.mkdirSync(path.join(dir, "folder.mp3"));
    expect(await readSoundFile(path.join(dir, "folder.mp3"))).toEqual({ name: "folder.mp3", error: "it's a folder" });
  });
});
