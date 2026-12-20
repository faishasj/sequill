import { t } from "@i18n";
import { VARIABLE_TYPE } from "@models";
import { PAGE_IDS, PAGE_STATES, StoryHooks } from "./pageHooks";
import { RESERVED_TAGS } from "./nodeAttributes";

export interface HookCompletion {
  label: string;
  detail?: string;
  type: "class" | "constant" | "variable" | "property";
}

export interface HookCompletions {
  from: number;
  options: HookCompletion[];
}

/** In a declaration once the unfinished statement reads `name:`; a selector otherwise. */
const inDeclaration = (textBefore: string) => {
  const statement = textBefore.slice(Math.max(...["{", "}", ";"].map((c) => textBefore.lastIndexOf(c))) + 1);
  return /^\s*[\w-]+\s*:/.test(statement);
};

const inComment = (textBefore: string) => textBefore.lastIndexOf("/*") > textBefore.lastIndexOf("*/");

const attributeValue = (name: string) => new RegExp(`\\[\\s*${name}\\s*[~|^$*]?=\\s*["']?([\\w-]*)$`);
const ANCHOR_VALUE = attributeValue("data-anchor");
const TAGS_VALUE = attributeValue("data-tags");
const STATE_VALUE = attributeValue("data-state");
const VARIABLE_ATTRIBUTE = /\[\s*data-var-([\w-]*)$/;
const ATTRIBUTE = /\[\s*([\w-]*)$/;
const CLASS = /\.(-?[\w-]*)$/;
const ID = /#([\w-]*)$/;
const PROPERTY = /var\(\s*(--[\w-]*)$/;

export const getHookCompletions = (textBefore: string, hooks: StoryHooks): HookCompletions | null => {
  if (inComment(textBefore)) return null;
  const end = textBefore.length;
  const at = (m: RegExpMatchArray, options: HookCompletion[]): HookCompletions | null =>
    options.length ? { from: end - m[1].length, options } : null;
  const numbers = hooks.variables.filter((v) => v.type === VARIABLE_TYPE.NUMBER);

  if (inDeclaration(textBefore)) {
    const m = textBefore.match(PROPERTY);
    return m && at(m, numbers.map((v) => ({ label: `--var-${v.name}`, detail: t("hooks.completions.numberVariable"), type: "variable" })));
  }

  let m = textBefore.match(ANCHOR_VALUE);
  if (m) return at(m, hooks.anchors.map((label) => ({ label, detail: t("hooks.completions.anchor"), type: "constant" })));
  m = textBefore.match(TAGS_VALUE);
  if (m) return at(m, hooks.nodeTags.map((label) => ({ label, detail: t("hooks.completions.nodeTag"), type: "constant" })));
  m = textBefore.match(STATE_VALUE);
  if (m) return at(m, PAGE_STATES.map((label) => ({ label, detail: t("hooks.completions.pageState"), type: "constant" })));
  m = textBefore.match(VARIABLE_ATTRIBUTE);
  if (m) return at(m, hooks.variables.map((v) => ({ label: v.name, detail: t("hooks.completions.variable"), type: "variable" })));
  m = textBefore.match(ATTRIBUTE);
  if (m) {
    return at(m, [
      { label: "data-anchor", detail: t("hooks.completions.nodeAnchor"), type: "property" },
      { label: "data-tags", detail: t("hooks.completions.nodeTags"), type: "property" },
      { label: "data-state", detail: t("hooks.completions.pageState"), type: "property" },
      ...hooks.variables.map<HookCompletion>((v) => ({ label: `data-var-${v.name}`, detail: t("hooks.completions.variable"), type: "property" })),
    ]);
  }
  m = textBefore.match(CLASS);
  if (m) {
    return at(m, [
      ...hooks.tags.map<HookCompletion>((label) => ({ label, detail: t("hooks.completions.tag"), type: "class" })),
      ...RESERVED_TAGS.map<HookCompletion>((label) => ({ label, detail: t("hooks.completions.page"), type: "class" })),
    ]);
  }
  m = textBefore.match(ID);
  if (m) return at(m, PAGE_IDS.map((label) => ({ label, detail: t("hooks.completions.page"), type: "constant" })));
  return null;
};
