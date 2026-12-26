import { t } from "@i18n";
import { BUILT_IN_FUNCTIONS } from "../lib/runtime";
import { checkScriptSyntax } from "./checkScriptSyntax";
import { getScriptFunctions } from "./getScriptFunctions";
import { getScriptStrings } from "./getScriptStrings";

export interface ScriptProblem {
  from: number;
  to: number;
  /** 1-based. */
  line: number;
  message: string;
  severity: "error" | "warning";
}

const lineAt = (script: string, offset: number) => script.slice(0, offset).split("\n").length;

/** Syntax errors, then definitions shadowing built-ins, then calls naming unknown sounds; never execute scripts. */
export const getScriptProblems = (script: string | undefined, soundNames: string[]): ScriptProblem[] => {
  if (!script?.trim()) return [];
  const problems: ScriptProblem[] = [];
  const syntaxError = checkScriptSyntax(script);
  if (syntaxError) {
    const at = Math.min(syntaxError.at, Math.max(script.length - 1, 0));
    problems.push({
      from: at,
      to: Math.min(at + 1, script.length),
      line: lineAt(script, at),
      message: t("scriptProblems.syntaxError", { message: syntaxError.message }),
      severity: "error",
    });
  }
  getScriptFunctions(script)
    .filter((f) => BUILT_IN_FUNCTIONS.includes(f.name))
    .forEach((f) => {
      const from = script.split("\n").slice(0, f.line - 1).join("\n").length + (f.line > 1 ? 1 : 0);
      problems.push({
        from,
        to: from + script.split("\n")[f.line - 1].length,
        line: f.line,
        message: t("scriptProblems.builtIn", { name: f.name }),
        severity: "warning",
      });
    });
  getScriptStrings(script)
    ?.filter((s) => s.isSoundName && !soundNames.includes(s.value))
    .forEach(({ value, from, to }) =>
      problems.push({
        from,
        to,
        line: lineAt(script, from),
        message: t("scriptProblems.unknownSound", { name: value }),
        severity: "warning",
      }),
    );
  return problems;
};
