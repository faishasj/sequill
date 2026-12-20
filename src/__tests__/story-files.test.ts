import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import {
  findStoryPath,
  getRegPath,
  getWindowsAssociation,
  getWindowsDisassociation,
  isNetworkPath,
  isSameFile,
  isStoryPath,
  readStoryFile,
} from "../story-files";

describe("findStoryPath", () => {
  // Paths are built with the platform's own path module, as findStoryPath resolves them, so the
  // suite passes on Windows too.
  const home = path.resolve("/home/me");
  const cwd = path.join(home, "stories");

  it("finds a double-clicked story after the executable", () => {
    const story = path.join(home, "ferry.SEQUILL");
    expect(findStoryPath([path.resolve("/usr/bin/sequill"), story], cwd)).toBe(story);
  });

  it("skips flags and other files, and takes the last story", () => {
    expect(
      findStoryPath(["electron", ".", "--allow-file-access-from-files", "--x=a.sequill", "a.sequill", "b.sequill"], cwd),
    ).toBe(path.join(cwd, "b.sequill"));
    expect(findStoryPath(["electron", ".", "notes.txt"], cwd)).toBeNull();
    expect(findStoryPath([], cwd)).toBeNull();
  });

  it("resolves a relative path against the folder the launch ran in", () => {
    expect(findStoryPath(["sequill", path.join("..", "ferry.sequill")], path.join(home, "drafts"))).toBe(
      path.join(home, "ferry.sequill"),
    );
  });
});

describe("getWindowsAssociation", () => {
  const app = "C:\\Users\\me\\AppData\\Local\\sequill\\app-1.0.0";
  const commands = getWindowsAssociation(`${app}\\Sequill.exe`, `${app}\\resources`);

  it("opens story files with Squirrel's stub, which outlives updates", () => {
    expect(commands).toContainEqual([
      "add",
      "HKCU\\Software\\Classes\\Sequill.Story\\shell\\open\\command",
      "/ve",
      "/d",
      '"C:\\Users\\me\\AppData\\Local\\sequill\\Sequill.exe" "%1"',
      "/f",
    ]);
  });

  it("names the type and shows this version's document icon", () => {
    expect(commands).toContainEqual(["add", "HKCU\\Software\\Classes\\.sequill", "/ve", "/d", "Sequill.Story", "/f"]);
    expect(commands).toContainEqual(["add", "HKCU\\Software\\Classes\\Sequill.Story", "/ve", "/d", "Sequill story", "/f"]);
    expect(commands).toContainEqual([
      "add",
      "HKCU\\Software\\Classes\\Sequill.Story\\DefaultIcon",
      "/ve",
      "/d",
      `"${app}\\resources\\document.ico"`,
      "/f",
    ]);
  });

  it("forgets both keys on uninstall", () => {
    expect(getWindowsDisassociation()).toEqual([
      ["delete", "HKCU\\Software\\Classes\\.sequill", "/f"],
      ["delete", "HKCU\\Software\\Classes\\Sequill.Story", "/f"],
    ]);
  });
});

describe("isSameFile", () => {
  let dir: string;
  beforeEach(async () => {
    dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "sequill-same-"));
  });
  afterEach(async () => {
    await fs.promises.rm(dir, { recursive: true, force: true });
  });

  it("matches a file by any path to it, through a symlink", async () => {
    const story = path.join(dir, "ferry.sequill");
    await fs.promises.writeFile(story, "{}");
    expect(await isSameFile(story, path.join(dir, ".", "ferry.sequill"))).toBe(true);
    const link = path.join(dir, "link.sequill");
    try {
      await fs.promises.symlink(story, link);
    } catch {
      return; // Windows without the right to make symlinks
    }
    expect(await isSameFile(link, story)).toBe(true);
  });

  it("tells different files apart, and compares paths it can't read as written", async () => {
    const a = path.join(dir, "a.sequill");
    const b = path.join(dir, "b.sequill");
    await fs.promises.writeFile(a, "{}");
    await fs.promises.writeFile(b, "{}");
    expect(await isSameFile(a, b)).toBe(false);
    expect(await isSameFile(a, path.join(dir, "missing.sequill"))).toBe(false);
    expect(await isSameFile(path.join(dir, "gone.sequill"), path.join(dir, "gone.sequill"))).toBe(true);
  });
});

describe("readStoryFile", () => {
  let dir: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "sequill-read-"));
    jest.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
    jest.restoreAllMocks();
  });

  it("reads the file's text", async () => {
    const file = path.join(dir, "story.sequill");
    fs.writeFileSync(file, "{}");
    expect(await readStoryFile(file)).toEqual({ filePath: file, storyJson: "{}" });
  });

  it("says a file that isn't there is missing", async () => {
    const file = path.join(dir, "gone.sequill");
    expect(await readStoryFile(file)).toEqual({ filePath: file, missing: true });
    const underFile = path.join(dir, "story.sequill", "inner.sequill");
    fs.writeFileSync(path.join(dir, "story.sequill"), "{}");
    expect(await readStoryFile(underFile)).toEqual({ filePath: underFile, missing: true });
  });

  it("says why a file that's there can't be read", async () => {
    const folder = path.join(dir, "folder.sequill");
    fs.mkdirSync(folder);
    expect(await readStoryFile(folder)).toEqual({ filePath: folder, error: "it's a folder" });
  });
});

describe("isNetworkPath", () => {
  it.each([
    "\\\\nas\\stories\\Cave.sequill",
    "//nas/stories/Cave.sequill",
    "\\\\localhost\\c$\\Cave.sequill",
    "\\\\?\\UNC\\nas\\stories\\Cave.sequill",
    "\\\\?\\C:\\Cave.sequill",
    "\\\\.\\pipe\\Cave.sequill",
  ])("treats %s as a network or device path on Windows", (filePath) => {
    expect(isNetworkPath(filePath, true)).toBe(true);
    expect(isStoryPath(filePath, true)).toBe(false);
  });

  it("allows local Windows paths", () => {
    expect(isNetworkPath("C:\\Users\\reader\\Cave.sequill", true)).toBe(false);
    expect(isStoryPath("C:\\Users\\reader\\Cave.sequill", true)).toBe(true);
    expect(isStoryPath("C:Cave.sequill", true)).toBe(false);
  });

  it("has no network paths elsewhere", () => {
    expect(isNetworkPath("//home/reader/Cave.sequill", false)).toBe(false);
  });
});

describe("isStoryPath", () => {
  const home = path.resolve("/home/reader");

  it("accepts absolute paths to .sequill files", () => {
    expect(isStoryPath(path.join(home, "Cave.sequill"))).toBe(true);
    expect(isStoryPath(path.join(home, "CAVE.SEQUILL"))).toBe(true);
  });

  it("refuses other files, relative paths and non-strings", () => {
    expect(isStoryPath(path.join(home, ".bashrc"))).toBe(false);
    expect(isStoryPath(path.join(home, "Cave.sequill.sh"))).toBe(false);
    expect(isStoryPath(path.join(home, "sequill"))).toBe(false);
    expect(isStoryPath("Cave.sequill")).toBe(false);
    expect(isStoryPath(undefined)).toBe(false);
    expect(isStoryPath(42)).toBe(false);
  });
});

describe("getRegPath", () => {
  it("names reg.exe in System32", () => {
    expect(getRegPath("D:\\Windows")).toBe("D:\\Windows\\System32\\reg.exe");
    expect(getRegPath(undefined)).toBe("C:\\Windows\\System32\\reg.exe");
  });
});
