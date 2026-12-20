import { t } from "@i18n";
export interface ScriptCompletions {
  from: number;
  options: { label: string; detail?: string }[];
}

/** `sequill` members: the signature as written, then what it does in the editor's language. */
const members = () => [
  { label: "define", detail: `(name, fn) ${t("hooks.script.define")}` },
  { label: "on", detail: '("render" | "entry", fn)' },
  { label: "get", detail: `(name) ${t("hooks.script.get")}` },
  { label: "set", detail: "(name, value)" },
  { label: "reply", detail: `(text) ${t("hooks.script.reply")}` },
  { label: "random", detail: `() ${t("hooks.script.random")}` },
];

const events = () => [
  { label: "render", detail: t("hooks.script.render") },
  { label: "entry", detail: t("hooks.script.entry") },
];

/**
 * `sequill` members after `sequill.`, event names inside `sequill.on("`, and variable names inside
 * `sequill.get("` or `sequill.set("`, for the text before the cursor.
 */
export const getScriptCompletions = (textBefore: string, variableNames: string[]): ScriptCompletions | null => {
  const member = /\bsequill\s*\.\s*([\w$]*)$/.exec(textBefore);
  if (member) return { from: textBefore.length - member[1].length, options: members() };
  const argument = /\bsequill\s*\.\s*(on|get|set)\s*\(\s*["'`]([\w$]*)$/.exec(textBefore);
  if (!argument) return null;
  const options =
    argument[1] === "on" ? events() : variableNames.map((name) => ({ label: name, detail: t("hooks.script.variable") }));
  return { from: textBefore.length - argument[2].length, options };
};
