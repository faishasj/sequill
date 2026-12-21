/**
 * Writes the notes for a draft release: .github/release-notes.md with the version filled in and
 * GitHub's generated list of merged pull requests in place of {{changes}}.
 *
 * Usage (in the release workflow, with GITHUB_REF_NAME and GITHUB_REPOSITORY set):
 *   node scripts/release-notes.ts <output file>
 */

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const WHATS_CHANGED = "## What's Changed";
const PULL_REQUEST_URL = /\/pull\/(\d+)$/;
const UNLISTED_BRANCH = /^(chore|docs)\//;

export function isUnlistedBranch(branch: string): boolean {
  return UNLISTED_BRANCH.test(branch);
}

function getPullRequestNumber(line: string): number | undefined {
  const match = PULL_REQUEST_URL.exec(line);
  return match ? Number(match[1]) : undefined;
}

/** The pull requests in the generated notes' What's Changed list. */
export function getListedPullRequests(generated: string): number[] {
  const numbers: number[] = [];
  let inWhatsChanged = false;
  for (const line of generated.split("\n")) {
    if (line.startsWith("## ")) inWhatsChanged = line === WHATS_CHANGED;
    const number = inWhatsChanged ? getPullRequestNumber(line) : undefined;
    if (number !== undefined) numbers.push(number);
  }
  return numbers;
}

/**
 * Drops the What's Changed heading and the unlisted pull requests from that list, and moves the
 * remaining headings down a level to sit under What's new.
 */
export function formatChanges(generated: string, unlisted: ReadonlySet<number>): string {
  const lines: string[] = [];
  let inWhatsChanged = false;
  for (const line of generated.split("\n")) {
    if (line.startsWith("## ")) {
      inWhatsChanged = line === WHATS_CHANGED;
      if (!inWhatsChanged) lines.push(`#${line}`);
      continue;
    }
    const number = inWhatsChanged ? getPullRequestNumber(line) : undefined;
    if (number === undefined || !unlisted.has(number)) lines.push(line);
  }
  return lines.join("\n").trim();
}

export function fillReleaseNotes(template: string, version: string, changes: string): string {
  return template.replaceAll("{{version}}", () => version).replace("{{changes}}", () => changes);
}

function gh(...args: string[]): string {
  return execFileSync("gh", args, { encoding: "utf8" }).trim();
}

function writeReleaseNotes(output: string): void {
  const tag = process.env.GITHUB_REF_NAME;
  const repository = process.env.GITHUB_REPOSITORY;
  if (!tag || !repository) throw new Error("GITHUB_REF_NAME and GITHUB_REPOSITORY must be set");

  const generated = gh("api", `repos/${repository}/releases/generate-notes`, "-f", `tag_name=${tag}`, "--jq", ".body");
  const unlisted = new Set(
    getListedPullRequests(generated).filter((number) =>
      isUnlistedBranch(gh("api", `repos/${repository}/pulls/${number}`, "--jq", ".head.ref")),
    ),
  );
  const template = readFileSync(".github/release-notes.md", "utf8");
  writeFileSync(output, fillReleaseNotes(template, tag.replace(/^v/, ""), formatChanges(generated, unlisted)));
}

if (process.argv[1]?.endsWith("release-notes.ts")) {
  const output = process.argv[2];
  if (!output) throw new Error("Usage: node scripts/release-notes.ts <output file>");
  writeReleaseNotes(output);
}
