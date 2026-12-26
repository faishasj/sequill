import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  fillReleaseNotes,
  formatChanges,
  getListedPullRequests,
  isUnlistedBranch,
} from "../../../scripts/release-notes";

const pull = (number: number) => `https://github.com/faishasj/sequill/pull/${number}`;

const generated = [
  "## What's Changed",
  `* Add audio nodes by @faishasj in ${pull(5)}`,
  `* Tidy the CI config by @faishasj in ${pull(6)}`,
  `* Fix a typo in the docs by @reader in ${pull(55)}`,
  "",
  "## New Contributors",
  `* @reader made their first contribution in ${pull(55)}`,
  "",
  "**Full Changelog**: https://github.com/faishasj/sequill/compare/v1.0.0...v1.1.0",
].join("\n");

describe("isUnlistedBranch", () => {
  it("leaves out chore and docs branches", () => {
    expect(isUnlistedBranch("chore/release-notes-template")).toBe(true);
    expect(isUnlistedBranch("docs/install")).toBe(true);
  });

  it("lists other branches", () => {
    expect(isUnlistedBranch("feat/audio")).toBe(false);
    expect(isUnlistedBranch("fix/chore-list")).toBe(false);
    expect(isUnlistedBranch("patch-1")).toBe(false);
  });
});

describe("getListedPullRequests", () => {
  it("reads the numbers from the What's Changed list only", () => {
    expect(getListedPullRequests(generated)).toEqual([5, 6, 55]);
    expect(getListedPullRequests(`## New Contributors\n* @reader made their first contribution in ${pull(7)}`)).toEqual([]);
  });

  it("is empty when nothing was merged", () => {
    expect(getListedPullRequests("**Full Changelog**: https://github.com/faishasj/sequill/compare/v1.0.0...v1.0.1")).toEqual([]);
  });
});

describe("formatChanges", () => {
  it("lists the pull requests without the What's Changed heading", () => {
    expect(formatChanges(generated, new Set()).split("\n").slice(0, 3)).toEqual([
      `* Add audio nodes by @faishasj in ${pull(5)}`,
      `* Tidy the CI config by @faishasj in ${pull(6)}`,
      `* Fix a typo in the docs by @reader in ${pull(55)}`,
    ]);
  });

  it("leaves out unlisted pull requests but keeps their authors' credit", () => {
    const changes = formatChanges(generated, new Set([6, 55]));
    expect(changes).toContain(pull(5));
    expect(changes).not.toContain(pull(6));
    expect(changes).toContain(`* @reader made their first contribution in ${pull(55)}`);
    expect(changes).not.toContain("Fix a typo");
  });

  it("does not mistake one number for another that starts with it", () => {
    expect(formatChanges(generated, new Set([5]))).toContain(pull(55));
  });

  it("moves the other headings down a level", () => {
    const changes = formatChanges(generated, new Set());
    expect(changes).toContain("### New Contributors");
    expect(changes).not.toMatch(/^## /m);
  });
});

describe("fillReleaseNotes", () => {
  const template = readFileSync(join(__dirname, "../../../.github/release-notes.md"), "utf8");

  it("fills the version into every installer name and puts the changes under What's new", () => {
    const notes = fillReleaseNotes(template, "1.1.0", "* Add audio nodes");
    expect(notes).not.toContain("{{");
    expect(notes).toContain("`Sequill-1.1.0-arm64.dmg`");
    expect(notes).toContain("`Sequill-1.1.0.Setup.exe`");
    expect(notes).toContain("`sequill-1.1.0-1.x86_64.rpm`");
    expect(notes.indexOf("* Add audio nodes")).toBeGreaterThan(notes.indexOf("## What's new"));
    expect(notes.indexOf("* Add audio nodes")).toBeLessThan(notes.indexOf("## Download"));
  });

  it("keeps dollar signs in the changes as written", () => {
    expect(fillReleaseNotes("{{changes}}", "1.1.0", "* Show $& and $1 in scripts")).toBe("* Show $& and $1 in scripts");
  });
});
