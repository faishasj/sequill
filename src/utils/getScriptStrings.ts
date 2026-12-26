import { checkScriptSyntax, ScriptToken } from "./checkScriptSyntax";

export interface ScriptString {
  value: string;
  from: number;
  to: number;
  /** Whether it's the whole sound name passed to a `sequill` call. */
  isSoundName: boolean;
}

const SOUND_CALL = /^sequill(\.|\?\.)(play|playMusic|stopMusic|setMusicVolume)\($/;

/** Every literal string in the script, escapes resolved; null when its syntax is wrong. */
export const getScriptStrings = (script: string | undefined): ScriptString[] | null => {
  const tokens: ScriptToken[] = [];
  if (checkScriptSyntax(script ?? "", tokens)) return null;
  const labelAt = (i: number) => tokens[i]?.type.label;
  const textAt = (i: number) => (labelAt(i) === "name" ? String(tokens[i].value) : labelAt(i));

  return tokens.flatMap((token, i) => {
    const isTemplate = labelAt(i) === "template" && labelAt(i - 1) === "`" && labelAt(i + 1) === "`";
    if (labelAt(i) !== "string" && !isTemplate) return [];
    const first = isTemplate ? i - 1 : i;
    const last = isTemplate ? i + 1 : i;
    const call = [4, 3, 2, 1].map((back) => textAt(first - back)).join("");
    return [
      {
        value: String(token.value),
        from: tokens[first].start,
        to: tokens[last].end,
        isSoundName: SOUND_CALL.test(call) && [",", ")"].includes(labelAt(last + 1)),
      },
    ];
  });
};
