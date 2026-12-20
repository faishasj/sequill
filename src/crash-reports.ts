import * as fs from "fs";
import * as path from "path";

/** Crash reports are stored locally in the app's logs folder. Nothing is sent automatically. */

export interface ErrorReport {
  time: string;
  /** Which process it came from: `main`, `renderer`, or the kind of child process that died. */
  process: string;
  message: string;
  stack?: string;
  version: string;
}

export interface CrashNotice {
  /** `quit`: the last run ended without quitting normally. `window`: the editor's process died and was reopened. */
  kind: "quit" | "window";
  /** The errors logged in the run that crashed, oldest first. */
  errors: ErrorReport[];
}

export type ReportSource = CrashNotice["kind"] | "error";

/** A run of Sequill, recorded while it runs and removed when it quits normally. */
export interface Session {
  startedAt: string;
  version: string;
}

export const ERROR_LOG_FILE = "errors.log";
export const SESSION_FILE = "session.json";
export const CRASH_DUMPS_FOLDER = "Crashpad";

/** The log's size limit: past it, the older half of the log is dropped. */
export const MAX_LOG_BYTES = 1_000_000;

export const MAX_MESSAGE_LENGTH = 2000;
export const MAX_STACK_LENGTH = 8000;

/** GitHub refuses longer new-issue URLs; this leaves room under its limit. */
export const MAX_ISSUE_URL_LENGTH = 7500;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Redacts the home directory in raw, URL-encoded and JSON-escaped paths; case-insensitive on Windows. */
export const scrubPaths = (text: string, home: string, platform: string = process.platform): string => {
  if (!home || home === "/" || home === "\\") return text;
  const trimmed = home.replace(/[\\/]+$/, "");
  const forward = trimmed.replace(/\\/g, "/");
  const variants = [...new Set([trimmed, forward, encodeURI(forward), JSON.stringify(trimmed).slice(1, -1)])].sort((a, b) => b.length - a.length);
  const pattern = new RegExp(variants.map(escapeRegExp).join("|"), platform === "win32" ? "gi" : "g");
  return text.replace(pattern, "~");
};

const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)}…` : text);

/** An error from another process as one for the log, or null when it isn't one; scrubbed and cut to size. */
export const toErrorReport = (
  error: unknown,
  process: string,
  version: string,
  home: string,
  now: Date = new Date(),
): ErrorReport | null => {
  if (!isObject(error) || typeof error.message !== "string") return null;
  const report: ErrorReport = {
    time: now.toISOString(),
    process,
    message: cut(scrubPaths(error.message, home), MAX_MESSAGE_LENGTH),
    version,
  };
  if (typeof error.stack === "string" && error.stack) {
    report.stack = cut(scrubPaths(error.stack, home), MAX_STACK_LENGTH);
  }
  return report;
};

const isErrorReport = (value: unknown): value is ErrorReport =>
  isObject(value) &&
  typeof value.time === "string" &&
  typeof value.process === "string" &&
  typeof value.message === "string" &&
  typeof value.version === "string" &&
  (value.stack === undefined || typeof value.stack === "string");

/** The reports in a log's text, oldest first; lines that aren't one are skipped. */
export const parseErrorLog = (text: string): ErrorReport[] =>
  text.split("\n").flatMap((line) => {
    if (!line.trim()) return [];
    try {
      const value: unknown = JSON.parse(line);
      return isErrorReport(value) ? [value] : [];
    } catch {
      return [];
    }
  });

/** The reports in the log file, oldest first; none when it's missing or unreadable. */
export const readErrorLog = (file: string): ErrorReport[] => {
  try {
    return parseErrorLog(fs.readFileSync(file, "utf-8"));
  } catch {
    return [];
  }
};

/** Write synchronously in case the process is about to die. Logging must not throw. */
export const appendErrorLog = (file: string, report: ErrorReport, maxBytes: number = MAX_LOG_BYTES): void => {
  const line = `${JSON.stringify(report)}\n`;
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    let size = 0;
    try {
      size = fs.statSync(file).size;
    } catch {
      // No log yet.
    }
    if (size + Buffer.byteLength(line) > maxBytes) {
      const lines = fs.readFileSync(file, "utf-8").split("\n").filter(Boolean);
      const kept = lines.slice(Math.ceil(lines.length / 2));
      fs.writeFileSync(file, kept.map((kept) => `${kept}\n`).join("") + line, "utf-8");
    } else {
      fs.appendFileSync(file, line, "utf-8");
    }
  } catch {
    // Nowhere left to report it.
  }
};

const readSession = (file: string): Session | null => {
  try {
    const value: unknown = JSON.parse(fs.readFileSync(file, "utf-8"));
    if (isObject(value) && typeof value.startedAt === "string" && typeof value.version === "string") {
      return { startedAt: value.startedAt, version: value.version };
    }
  } catch {
    // Missing or unreadable: no session to speak of.
  }
  return null;
};

/** Returns the previous session if the app did not quit normally. */
export const beginSession = (file: string, version: string, now: Date = new Date()): Session | null => {
  const previous = fs.existsSync(file) ? readSession(file) ?? { startedAt: "", version: "" } : null;
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ startedAt: now.toISOString(), version }), "utf-8");
  } catch {
    // Without a marker, the next launch can't tell; the log still has what was reported.
  }
  return previous;
};

export const endSession = (file: string): void => {
  try {
    fs.rmSync(file, { force: true });
  } catch {
    // The next launch reports an unexpected quit; nothing worse.
  }
};

export const reportsSince = (reports: ErrorReport[], startedAt: string): ErrorReport[] =>
  reports.filter((report) => report.time >= startedAt);

export interface IssueContext {
  repo: string;
  version: string;
  /** The bug report form's OS option: `macOS`, `Windows` or `Linux`. */
  os: string;
  /** The platform in more detail (version, architecture, Electron), for the report's details. */
  platform: string;
}

export const getIssueOs = (platform: string): string =>
  platform === "darwin" ? "macOS" : platform === "win32" ? "Windows" : "Linux";

/** One report in a bug report: when, where and what, then the stack, which often repeats the message first. */
const formatReport = (report: ErrorReport): string => {
  const heading = `[${report.time}] ${report.process} (${report.version})`;
  if (report.stack?.startsWith(report.message)) return `${heading}:\n${report.stack}`;
  return [`${heading}: ${report.message}`, report.stack].filter(Boolean).join("\n");
};

/** Drop oldest errors, then truncate the final stack, until the report fits. */
const formatDetails = (platform: string, reports: ErrorReport[], fits: (details: string) => boolean): string => {
  const build = (shown: ErrorReport[]) =>
    shown.length === 0
      ? platform
      : `${platform}\n\n\`\`\`\n${shown.map(formatReport).join("\n\n").replace(/```/g, "'''")}\n\`\`\``;
  let shown = reports;
  while (shown.length > 1 && !fits(build(shown))) shown = shown.slice(1);
  if (shown.length === 1 && !fits(build(shown))) {
    const [last] = shown;
    let stack = last.stack ?? "";
    while (stack && !fits(build([{ ...last, stack }]))) stack = stack.slice(0, Math.floor(stack.length / 2));
    shown = [{ ...last, stack: stack ? `${stack}…` : undefined }];
    if (!fits(build(shown))) shown = [];
  }
  return build(shown);
};

/** Pre-fills the issue template's field IDs. The user reviews and submits the report. */
export const getIssueUrl = (context: IssueContext, reports: ErrorReport[], summary?: string): string => {
  const latest = reports[reports.length - 1];
  const params = (details: string) => {
    const query = new URLSearchParams({ template: "bug_report.yml" });
    if (latest) query.set("title", cut(latest.message.split("\n")[0], 100));
    if (summary) query.set("what-happened", summary);
    query.set("version", context.version);
    query.set("os", context.os);
    query.set("more", details);
    return `https://github.com/${context.repo}/issues/new?${query.toString()}`;
  };
  return params(formatDetails(context.platform, reports, (details) => params(details).length <= MAX_ISSUE_URL_LENGTH));
};
