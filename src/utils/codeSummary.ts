import { getScriptFunctions } from "./getScriptFunctions";
import { t } from "@i18n";

/** Lines of `code` up to its last non-blank one; 0 when it's blank. */
const countLines = (code: string | undefined): number =>
  code?.trim() ? code.trimEnd().split("\n").length : 0;

export const getCssSummary = (css: string | undefined): string => {
  const lines = countLines(css);
  return lines ? t("counts.lines", { count: lines }) : "";
};

/** Summarise functions if present, otherwise non-blank lines. Blank scripts have no summary. */
export const getScriptSummary = (script: string | undefined): string => {
  const lines = countLines(script);
  if (!lines) return "";
  const functions = new Set(getScriptFunctions(script).map((f) => f.name)).size;
  return functions ? t("counts.functions", { count: functions }) : t("counts.lines", { count: lines });
};
