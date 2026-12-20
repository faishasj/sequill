import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import {
  appendErrorLog,
  beginSession,
  endSession,
  ErrorReport,
  getIssueOs,
  getIssueUrl,
  IssueContext,
  MAX_ISSUE_URL_LENGTH,
  MAX_MESSAGE_LENGTH,
  parseErrorLog,
  readErrorLog,
  reportsSince,
  scrubPaths,
  toErrorReport,
} from "../crash-reports";

let dir: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "sequill-crash-reports-"));
});

afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

const report = (message: string, time = "2026-12-20T10:00:00.000Z", stack?: string): ErrorReport => ({
  time,
  process: "renderer",
  message,
  version: "1.0.0",
  ...(stack ? { stack } : {}),
});

describe("scrubPaths", () => {
  it("writes a macOS or Linux home folder as ~", () => {
    expect(scrubPaths("at /Users/ada/Stories/cave.sequill", "/Users/ada", "darwin")).toBe(
      "at ~/Stories/cave.sequill",
    );
    expect(scrubPaths("/home/ada/a and /home/ada/b", "/home/ada/", "linux")).toBe("~/a and ~/b");
  });

  it("matches a Windows home folder in any case and with either slash", () => {
    const home = "C:\\Users\\Ada";
    expect(scrubPaths("C:\\users\\ada\\AppData\\x.js", home, "win32")).toBe("~\\AppData\\x.js");
    expect(scrubPaths("file:///C:/Users/Ada/AppData/x.js", home, "win32")).toBe("file:///~/AppData/x.js");
  });

  it("matches a Windows home folder escaped in JSON", () => {
    const message = JSON.stringify({ path: "C:\\Users\\Ada\\Stories\\cave.sequill" });
    expect(scrubPaths(message, "C:\\Users\\Ada", "win32")).toBe('{"path":"~\\\\Stories\\\\cave.sequill"}');
  });

  it("matches a home folder URL-encoded in a file URL", () => {
    expect(scrubPaths("file:///Users/Ada%20Lovelace/x.js", "/Users/Ada Lovelace", "darwin")).toBe("file://~/x.js");
  });

  it("keeps case on macOS and Linux, and leaves text alone without a home folder", () => {
    expect(scrubPaths("/users/ada/x", "/Users/ada", "darwin")).toBe("/users/ada/x");
    expect(scrubPaths("/x", "/", "linux")).toBe("/x");
    expect(scrubPaths("/x", "", "linux")).toBe("/x");
  });
});

describe("toErrorReport", () => {
  const now = new Date("2026-12-20T10:00:00.000Z");

  it("takes a message and stack, scrubbed", () => {
    expect(
      toErrorReport({ message: "Oops in /home/ada", stack: "at /home/ada/x.js:1" }, "renderer", "1.0.0", "/home/ada", now),
    ).toEqual({
      time: "2026-12-20T10:00:00.000Z",
      process: "renderer",
      message: "Oops in ~",
      stack: "at ~/x.js:1",
      version: "1.0.0",
    });
  });

  it("refuses anything without a message", () => {
    expect(toErrorReport(null, "renderer", "1.0.0", "/home/ada", now)).toBeNull();
    expect(toErrorReport("Oops", "renderer", "1.0.0", "/home/ada", now)).toBeNull();
    expect(toErrorReport({ message: 3 }, "renderer", "1.0.0", "/home/ada", now)).toBeNull();
  });

  it("cuts a long message and drops a stack that isn't text", () => {
    const result = toErrorReport({ message: "x".repeat(5000), stack: 7 }, "renderer", "1.0.0", "/h", now);
    expect(result?.message).toHaveLength(MAX_MESSAGE_LENGTH + 1);
    expect(result?.message.endsWith("…")).toBe(true);
    expect(result).not.toHaveProperty("stack");
  });
});

describe("the error log", () => {
  it("appends reports a line each and reads them back in order", () => {
    const file = path.join(dir, "logs", "errors.log");
    appendErrorLog(file, report("first"));
    appendErrorLog(file, report("second", "2026-12-20T10:01:00.000Z", "at x"));
    expect(readErrorLog(file).map((r) => r.message)).toEqual(["first", "second"]);
    expect(readErrorLog(file)[1].stack).toBe("at x");
  });

  it("drops the older half once it would pass its limit", () => {
    const file = path.join(dir, "errors.log");
    const lineBytes = Buffer.byteLength(`${JSON.stringify(report("message 0"))}\n`);
    for (let i = 0; i < 10; i++) appendErrorLog(file, report(`message ${i}`), lineBytes * 10);
    appendErrorLog(file, report("message 10"), lineBytes * 10);
    expect(readErrorLog(file).map((r) => r.message)).toEqual([
      "message 5",
      "message 6",
      "message 7",
      "message 8",
      "message 9",
      "message 10",
    ]);
  });

  it("skips lines that aren't reports and reads a missing log as empty", () => {
    expect(parseErrorLog(`not json\n{"message":"no time"}\n${JSON.stringify(report("ok"))}\n`)).toEqual([report("ok")]);
    expect(readErrorLog(path.join(dir, "missing.log"))).toEqual([]);
  });

  it("never throws when the log can't be written", () => {
    const file = path.join(dir, "blocked");
    fs.writeFileSync(file, "");
    expect(() => appendErrorLog(path.join(file, "errors.log"), report("x"))).not.toThrow();
  });

  it("picks the reports logged since a time", () => {
    const reports = [report("old", "2026-12-19T00:00:00.000Z"), report("new", "2026-12-20T00:00:00.000Z")];
    expect(reportsSince(reports, "2026-12-19T12:00:00.000Z").map((r) => r.message)).toEqual(["new"]);
  });
});

describe("sessions", () => {
  it("reports nothing after a normal quit", () => {
    const file = path.join(dir, "session.json");
    expect(beginSession(file, "1.0.0", new Date("2026-12-20T09:00:00.000Z"))).toBeNull();
    endSession(file);
    expect(beginSession(file, "1.0.0")).toBeNull();
  });

  it("returns the last run when it never ended, then records this one", () => {
    const file = path.join(dir, "session.json");
    beginSession(file, "0.9.0", new Date("2026-12-20T09:00:00.000Z"));
    expect(beginSession(file, "1.0.0", new Date("2026-12-20T10:00:00.000Z"))).toEqual({
      startedAt: "2026-12-20T09:00:00.000Z",
      version: "0.9.0",
    });
    expect(JSON.parse(fs.readFileSync(file, "utf-8"))).toEqual({
      startedAt: "2026-12-20T10:00:00.000Z",
      version: "1.0.0",
    });
  });

  it("counts an unreadable marker as a run that never ended", () => {
    const file = path.join(dir, "session.json");
    fs.writeFileSync(file, "{");
    expect(beginSession(file, "1.0.0")).toEqual({ startedAt: "", version: "" });
  });
});

describe("getIssueOs", () => {
  it("names the bug report form's options", () => {
    expect(getIssueOs("darwin")).toBe("macOS");
    expect(getIssueOs("win32")).toBe("Windows");
    expect(getIssueOs("linux")).toBe("Linux");
  });
});

describe("getIssueUrl", () => {
  const context: IssueContext = {
    repo: "faishasj/sequill",
    version: "1.0.0",
    os: "macOS",
    platform: "macOS 15.2 (arm64), Electron 45.8.2",
  };
  const params = (url: string) => new URL(url).searchParams;

  it("fills in the bug report form by its field ids", () => {
    const url = getIssueUrl(context, [report("TypeError: x is undefined", undefined, "at a\nat b")], "Sequill quit unexpectedly.");
    expect(url.startsWith("https://github.com/faishasj/sequill/issues/new?")).toBe(true);
    const query = params(url);
    expect(query.get("template")).toBe("bug_report.yml");
    expect(query.get("title")).toBe("TypeError: x is undefined");
    expect(query.get("what-happened")).toBe("Sequill quit unexpectedly.");
    expect(query.get("version")).toBe("1.0.0");
    expect(query.get("os")).toBe("macOS");
    expect(query.get("more")).toBe(
      "macOS 15.2 (arm64), Electron 45.8.2\n\n```\n" +
        "[2026-12-20T10:00:00.000Z] renderer (1.0.0): TypeError: x is undefined\nat a\nat b\n```",
    );
  });

  it("doesn't repeat a message that starts the stack", () => {
    const more = params(getIssueUrl(context, [report("Error: Boom", undefined, "Error: Boom\n    at a")])).get("more");
    expect(more).toContain("renderer (1.0.0):\nError: Boom\n    at a\n```");
  });

  it("leaves out the title, summary and errors when there are none", () => {
    const query = params(getIssueUrl(context, []));
    expect(query.has("title")).toBe(false);
    expect(query.has("what-happened")).toBe(false);
    expect(query.get("more")).toBe(context.platform);
  });

  it("keeps a code fence in an error from closing the block", () => {
    const more = params(getIssueUrl(context, [report("a ``` b")])).get("more");
    expect(more?.match(/```/g)).toHaveLength(2);
  });

  it("drops the oldest errors, then cuts the stack, to stay under GitHub's limit", () => {
    const long = "at somewhere.js:1:1\n".repeat(400);
    const reports = [report("first", undefined, long), report("second", undefined, long), report("last", undefined, long)];
    const url = getIssueUrl(context, reports);
    expect(url.length).toBeLessThanOrEqual(MAX_ISSUE_URL_LENGTH);
    const more = params(url).get("more") ?? "";
    expect(more).not.toContain("first");
    expect(more).not.toContain("second");
    expect(more).toContain("last");
    expect(more).toContain("…");
  });
});
