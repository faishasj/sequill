import { t } from "@i18n";
export interface ScriptCompletions {
  from: number;
  options: { label: string; displayLabel?: string; detail?: string }[];
}

/** `sequill` members: the signature as written, then what it does in the editor's language. */
const members = () => [
  { label: "define", detail: `(name, fn) ${t("hooks.script.define")}` },
  { label: "on", detail: '("render" | "entry", fn)' },
  { label: "get", detail: `(name) ${t("hooks.script.get")}` },
  { label: "set", detail: "(name, value)" },
  { label: "reply", detail: `(text) ${t("hooks.script.reply")}` },
  { label: "play", detail: `(sound) ${t("hooks.script.play")}` },
  { label: "playMusic", detail: `(sound) ${t("hooks.script.playMusic")}` },
  { label: "stopMusic", detail: `(sound?) ${t("hooks.script.stopMusic")}` },
  { label: "setMusicVolume", detail: `(sound, volume) ${t("hooks.script.setMusicVolume")}` },
  { label: "random", detail: `() ${t("hooks.script.random")}` },
];

const events = () => [
  { label: "render", detail: t("hooks.script.render") },
  { label: "entry", detail: t("hooks.script.entry") },
];

const escapeString = (text: string, quote: string) =>
  text.replace(quote === "`" ? /[\\`]|\$(?={)/g : quote === '"' ? /[\\"]/g : /[\\']/g, "\\$&");

/**
 * `sequill` members after `sequill.`, and event, variable or sound names inside the quotes of a call that
 * takes one, for the text before the cursor.
 */
export const getScriptCompletions = (
  textBefore: string,
  variableNames: string[],
  soundNames: string[],
): ScriptCompletions | null => {
  const member = /\bsequill\s*\.\s*([\w$]*)$/.exec(textBefore);
  if (member) return { from: textBefore.length - member[1].length, options: members() };
  const sound = /\bsequill\s*\.\s*(?:play|playMusic|stopMusic|setMusicVolume)\s*\(\s*(["'`])((?:(?!\1)[^\\\n]|\\.)*)$/.exec(textBefore);
  if (sound) {
    const [, quote, typed] = sound;
    return {
      from: textBefore.length - typed.length,
      options: soundNames.map((name) => {
        const label = escapeString(name, quote);
        return { label, ...(label !== name && { displayLabel: name }), detail: t("hooks.script.sound") };
      }),
    };
  }
  const argument = /\bsequill\s*\.\s*(on|get|set)\s*\(\s*["'`]([\w$]*)$/.exec(textBefore);
  if (!argument) return null;
  const options =
    argument[1] === "on" ? events() : variableNames.map((name) => ({ label: name, detail: t("hooks.script.variable") }));
  return { from: textBefore.length - argument[2].length, options };
};
