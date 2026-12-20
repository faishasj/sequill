import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { createChosenFiles, getPermittedPath } from "../chosen-files";

let dir: string;
let file: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "sequill-chosen-"));
  file = path.join(dir, "chosen-files.json");
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

afterEach(async () => {
  await settle();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe("createChosenFiles", () => {
  it("knows only the files added", () => {
    const chosen = createChosenFiles(file, false);
    chosen.add("/home/reader/Cave");
    expect(chosen.has("/home/reader/Cave")).toBe(true);
    expect(chosen.has("/home/reader/../reader/Cave")).toBe(true);
    expect(chosen.has("/home/reader/Other")).toBe(false);
  });

  it("remembers files across runs", async () => {
    createChosenFiles(file, false).add("/home/reader/Cave");
    await settle();
    expect(createChosenFiles(file, false).has("/home/reader/Cave")).toBe(true);
  });

  it("matches Windows paths whatever their case", () => {
    const chosen = createChosenFiles(file, true);
    chosen.add("\\\\nas\\stories\\Cave.sequill");
    expect(chosen.has("\\\\NAS\\Stories\\cave.SEQUILL")).toBe(true);
  });

  it("keeps the latest files up to its limit", () => {
    const chosen = createChosenFiles(file, false, 2);
    chosen.add("/a");
    chosen.add("/b");
    chosen.add("/a");
    chosen.add("/c");
    expect(chosen.has("/a")).toBe(true);
    expect(chosen.has("/c")).toBe(true);
    expect(chosen.has("/b")).toBe(false);
  });

  it("starts empty when the saved list is unreadable", () => {
    fs.writeFileSync(file, "not json");
    expect(createChosenFiles(file, false).has("/a")).toBe(false);
    fs.writeFileSync(file, JSON.stringify({ "/a": true }));
    expect(createChosenFiles(file, false).has("/a")).toBe(false);
  });
});

describe("getPermittedPath", () => {
  it("permits local story files and chosen files, resolved", () => {
    const chosen = createChosenFiles(file, false);
    chosen.add("/home/reader/Cave");
    expect(getPermittedPath("/home/reader/stories/../Tower.sequill", chosen, false)).toBe("/home/reader/Tower.sequill");
    expect(getPermittedPath("/home/reader/Cave", chosen, false)).toBe("/home/reader/Cave");
    expect(getPermittedPath("/home/reader/.bashrc", chosen, false)).toBeNull();
    expect(getPermittedPath("Tower.sequill", chosen, false)).toBeNull();
    expect(getPermittedPath(undefined, chosen, false)).toBeNull();
  });

  it("needs a choice for Windows shares", () => {
    const chosen = createChosenFiles(file, true);
    expect(getPermittedPath("\\\\nas\\stories\\Cave.sequill", chosen, true)).toBeNull();
    chosen.add("\\\\nas\\stories\\Cave.sequill");
    expect(getPermittedPath("\\\\NAS\\stories\\Cave.sequill", chosen, true)).toBe("\\\\NAS\\stories\\Cave.sequill");
  });

  const linkIt = process.platform === "win32" ? it.skip : it;

  linkIt("never reaches another file through a link followed by ..", () => {
    fs.mkdirSync(path.join(dir, "elsewhere", "inner"), { recursive: true });
    fs.symlinkSync(path.join(dir, "elsewhere", "inner"), path.join(dir, "link"));
    const given = `${dir}/link/../Cave`;
    // The OS follows the link before `..`, so the path as given is another file.
    fs.writeFileSync(given, "elsewhere");
    expect(fs.readFileSync(path.join(dir, "elsewhere", "Cave"), "utf-8")).toBe("elsewhere");

    const chosen = createChosenFiles(file, false);
    chosen.add(path.join(dir, "Cave"));
    const permitted = getPermittedPath(given, chosen, false);
    expect(permitted).toBe(path.join(dir, "Cave"));
    fs.writeFileSync(permitted as string, "story");
    expect(fs.readFileSync(path.join(dir, "Cave"), "utf-8")).toBe("story");
    expect(fs.readFileSync(path.join(dir, "elsewhere", "Cave"), "utf-8")).toBe("elsewhere");
  });
});
