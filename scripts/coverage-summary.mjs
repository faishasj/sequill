import { readFileSync } from "node:fs";

const { total } = JSON.parse(readFileSync("coverage/coverage-summary.json", "utf8"));
const reportUrl = process.env.COVERAGE_REPORT_URL;

const rows = [
  ["Lines", total.lines],
  ["Statements", total.statements],
  ["Branches", total.branches],
  ["Functions", total.functions],
].map(([name, { covered, total: count, pct }]) =>
  `| ${name} | ${pct}% | ${covered.toLocaleString("en-US")} / ${count.toLocaleString("en-US")} |`,
);

const lines = ["## Coverage", "", "| | Coverage | Covered |", "| --- | ---: | ---: |", ...rows];
if (reportUrl) lines.push("", `[Download the HTML report](${reportUrl})`);

console.log(lines.join("\n"));
