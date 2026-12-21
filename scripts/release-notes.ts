/**
 * Writes the notes for a draft release: .github/release-notes.md with the version filled in and
 * GitHub's generated list of merged pull requests in place of {{changes}}.
 *
 * Usage (in the release workflow, with GITHUB_REF_NAME and GITHUB_REPOSITORY set):
 *   node scripts/release-notes.ts <output file>
 *
 * Node runs this file by stripping its types, without ts-node or npm ci, so it can only use
 * TypeScript that Node can strip: no enums, namespaces, parameter properties or path aliases.
 */

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const WHATS_CHANGED = "## What's Changed";
const PULL_REQUEST_URL = /\/pull\/(\d+)$/;
const UNLISTED_BRANCH = /^(chore|docs)\//;

export function isUnlistedBranch(branch: string): boolean {
  return UNLISTED_BRANCH.test(branch);
}

interface GeneratedLine {
  text: string;
  pullRequest?: number;
}

/** Each line of GitHub's generated notes, with its pull request number when it is in What's Changed. */
function parseGenerated(generated: string): GeneratedLine[] {
  let inWhatsChanged = false;
  return generated.split("\n").map((text) => {
    if (text.startsWith("## ")) inWhatsChanged = text === WHATS_CHANGED;
    const match = inWhatsChanged ? PULL_REQUEST_URL.exec(text) : null;
    return match ? { text, pullRequest: Number(match[1]) } : { text };
  });
}

export function getListedPullRequests(generated: string): number[] {
  return parseGenerated(generated).flatMap(({ pullRequest }) => (pullRequest === undefined ? [] : [pullRequest]));
}

/**
 * Drops the What's Changed heading and the unlisted pull requests from that list, and moves the
 * remaining headings down a level to sit under What's new.
 */
export function formatChanges(generated: string, unlisted: ReadonlySet<number>): string {
  return parseGenerated(generated)
    .filter(({ text, pullRequest }) => text !== WHATS_CHANGED && (pullRequest === undefined || !unlisted.has(pullRequest)))
    .map(({ text }) => (text.startsWith("## ") ? `#${text}` : text))
    .join("\n")
    .trim();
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
