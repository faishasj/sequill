import { t } from "@i18n";
import { Node, PROSE_MAGIC_VARIABLES, Variable, VARIABLE_TYPE } from "@models";
import { getCloseName } from "./getCloseName";
import { PAGE_IDS, PAGE_STATES, getStoryHooks } from "./pageHooks";
import { RESERVED_TAGS } from "./nodeAttributes";

export type CssHookKind = "class" | "anchor" | "tag" | "state" | "variable" | "property";

export interface CssHookRef {
  kind: CssHookKind;
  name: string;
  from: number;
  to: number;
  /** An attribute value under the `i` flag (`[data-tags~="cave" i]`), which matches in any case. */
  ignoreCase?: true;
}

export interface CssHookProblem {
  from: number;
  to: number;
  /** 1-based. */
  line: number;
  message: string;
}

interface Segment {
  from: number;
  text: string;
  prelude: boolean;
}

/** Same length as `text`, so offsets still hold. */
const blank = (text: string) => text.replace(/[^\n]/g, " ");

/** Comments blanked; strings kept, since attribute selectors read them. */
const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?(\*\/|$)/g, blank);

const STRING = /"(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?/g;
const URL = /url\([^)]*\)?/gi;

/** `@scope (.a) to (.b)` holds selectors; its keyword is blanked so only they are read. */
const SCOPE = /^(\s*)@scope\b/i;

/** Splits at `{`, `}` and `;` outside strings; at-rule preludes are dropped, except `@scope`'s selectors. */
const getSegments = (css: string): Segment[] => {
  const segments: Segment[] = [];
  let start = 0;
  let quote = "";
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote || c === "\n") quote = "";
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === "{" || c === "}" || c === ";") {
      const text = css.slice(start, i);
      if (!text.trimStart().startsWith("@")) segments.push({ from: start, text, prelude: c === "{" });
      else if (c === "{" && SCOPE.test(text)) segments.push({ from: start, text: text.replace(SCOPE, blank), prelude: true });
      start = i + 1;
    }
  }
  const rest = css.slice(start);
  if (rest.trim() && !rest.trimStart().startsWith("@")) {
    // Unclosed, as while typing: a declaration once it reads `name:`.
    segments.push({ from: start, text: rest, prelude: !/^\s*[\w-]+\s*:/.test(rest) });
  }
  return segments;
};

/** An escape: up to six hex digits and one whitespace after them, or any other character. */
const ESCAPE = String.raw`\\(?:[0-9a-fA-F]{1,6}[ \t\n\r\f]?|[^\n\r\f0-9a-fA-F])`;
/** A character of an identifier, escapes and non-ASCII included, so a name is read whole. */
const NAME_CHAR = String.raw`(?:[\w-]|[^\x00-\x7F]|${ESCAPE})`;
const NAME = String.raw`(?:--|-?(?:[A-Za-z_]|[^\x00-\x7F]|${ESCAPE}))${NAME_CHAR}*`;

/** An identifier or string as the page reads it, escapes decoded. */
const unescape = (text: string) =>
  text.replace(new RegExp(ESCAPE, "g"), (escape) => {
    const hex = escape.slice(1).trim();
    if (!/^[0-9a-fA-F]+$/.test(hex)) return escape.slice(1);
    const code = parseInt(hex, 16);
    return code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff) ? "\ufffd" : String.fromCodePoint(code);
  });

/** 1 space, 2 name, 3 space, 4 operator, 5 space, 6/7 quoted value, 8 bare value, 9 flag. */
const ATTRIBUTE = new RegExp(
  String.raw`\[(\s*)(${NAME_CHAR}+)(\s*)(?:([~|^$*]?=)(\s*)(?:"((?:[^"\\]|\\.)*)"?|'((?:[^'\\]|\\.)*)'?|([^\s\]"']+))(?:\s*\b([iIsS])\s*(?=\]))?)?[^\]]*\]?`,
  "g",
);
/** A word of an attribute value: whitespace splits words unless an escape holds it. */
const WORD = new RegExp(String.raw`(?:${ESCAPE}|[^\s\\])+`, "g");
const CLASS = new RegExp(String.raw`\.(${NAME})`, "g");
const PROPERTY = new RegExp(String.raw`var\(\s*--var-(${NAME_CHAR}+)`, "g");
const ATTR = new RegExp(String.raw`attr\(\s*data-var-(${NAME_CHAR}+)`, "gi");
const VAR_PREFIX = "data-var-";

const VALUE_KINDS = new Map<string, CssHookKind>([
  ["class", "class"],
  ["data-anchor", "anchor"],
  ["data-tags", "tag"],
  ["data-state", "state"],
]);

interface Attribute {
  name: string;
  rawName: string;
  nameAt: number;
  operator: string;
  /** As written, without its quotes; absent without a value. */
  value?: string;
  valueAt: number;
  ignoreCase: boolean;
}

const attributes = ({ text, from }: Segment): Attribute[] =>
  Array.from(text.matchAll(ATTRIBUTE), (m) => {
    const [, space1, rawName, space2 = "", operator = "", space3 = ""] = m;
    const nameAt = from + m.index + 1 + space1.length;
    const quoted = m[6] ?? m[7];
    const valueAt =
      nameAt + rawName.length + space2.length + operator.length + space3.length + (quoted !== undefined ? 1 : 0);
    const ignoreCase = m[9]?.toLowerCase() === "i";
    return { name: unescape(rawName).toLowerCase(), rawName, nameAt, operator, value: quoted ?? m[8], valueAt, ignoreCase };
  });

const preludeHooks = (segment: Segment): CssHookRef[] => {
  const refs: CssHookRef[] = [];
  for (const { name, rawName, nameAt, operator, value, valueAt, ignoreCase } of attributes(segment)) {
    if (name.startsWith(VAR_PREFIX) && name.length > VAR_PREFIX.length) {
      // The prefix is plain text in any real stylesheet; read the variable's name as written.
      const at = nameAt + VAR_PREFIX.length;
      const variable = unescape(rawName.slice(VAR_PREFIX.length));
      refs.push({ kind: "variable", name: variable, from: at, to: nameAt + rawName.length });
      continue;
    }
    const kind = VALUE_KINDS.get(name);
    // Only exact and word matches name whole values; ^= *= $= |= match parts.
    if (!kind || (operator !== "=" && operator !== "~=") || !value) continue;
    // `[data-tags="a b"]` names both tags.
    for (const word of value.matchAll(WORD)) {
      const at = valueAt + word.index;
      refs.push({ kind, name: unescape(word[0]), from: at, to: at + word[0].length, ...(ignoreCase && { ignoreCase }) });
    }
  }
  const classes = segment.text.replace(ATTRIBUTE, blank).replace(STRING, blank);
  for (const m of classes.matchAll(CLASS)) {
    const at = segment.from + m.index + 1;
    refs.push({ kind: "class", name: unescape(m[1]), from: at, to: at + m[1].length });
  }
  return refs;
};

const declarationHooks = (segment: Segment): CssHookRef[] => {
  const text = segment.text.replace(URL, blank).replace(STRING, blank);
  const hooks = (pattern: RegExp, kind: CssHookKind) =>
    Array.from(text.matchAll(pattern), (m) => {
      const at = segment.from + m.index + m[0].length - m[1].length;
      return { kind, name: unescape(m[1]), from: at, to: at + m[1].length };
    });
  // `content: attr(data-var-hp)` reads the variable's attribute.
  return [...hooks(PROPERTY, "property"), ...hooks(ATTR, "variable")];
};

/** Every page hook custom CSS names, in source order. A scanner, not a parser: invalid CSS still gives its hooks. */
export const getCssHooks = (css: string): CssHookRef[] =>
  getSegments(withoutComments(css))
    .flatMap((segment) => (segment.prelude ? preludeHooks(segment) : declarationHooks(segment)))
    .sort((a, b) => a.from - b.from);

const names = (ref: CssHookRef, name: string, ignoreCase: CssHookKind[] = []): boolean =>
  ref.name === name ||
  ((ref.ignoreCase || ignoreCase.includes(ref.kind)) && ref.name.toLowerCase() === name.toLowerCase());

/** Rename matching hooks without changing other CSS; attribute names match case-insensitively. */
export const renameCssHook = (
  css: string,
  kinds: CssHookKind[],
  from: string,
  to: string,
  ignoreCase: CssHookKind[] = [],
): string =>
  getCssHooks(css)
    .filter(
      (hook) =>
        kinds.includes(hook.kind) &&
        names(hook, from, ignoreCase),
    )
    .reverse()
    .reduce((text, hook) => text.slice(0, hook.from) + to + text.slice(hook.to), css);

/** With the `i` flag, resolve the uniquely matching story tag; otherwise retain the word. */
const tagOf = (word: string, ignoreCase: boolean, tags: readonly string[]): string => {
  if (!ignoreCase) return word;
  const matches = tags.filter((tag) => tag.toLowerCase() === word.toLowerCase());
  return matches.length === 1 ? matches[0] : word;
};

/**
 * Re-sort exact class attribute values after renaming a tag so the selector still matches normalized
 * prose classes. Leave non-exact values to `renameCssHook`.
 */
export const renameClassValues = (css: string, from: string, to: string, tags: readonly string[]): string => {
  const values = getSegments(withoutComments(css))
    .filter((segment) => segment.prelude)
    .flatMap(attributes)
    .filter((attribute) => attribute.name === "class" && attribute.operator === "=" && attribute.value);
  return values.reverse().reduce((text, { value = "", valueAt, ignoreCase }) => {
    const words = Array.from(value.matchAll(WORD), ([raw]) => {
      const name = unescape(raw);
      return { raw, name, tag: tagOf(name, ignoreCase, tags) };
    });
    const isPageClass = (name: string) =>
      RESERVED_TAGS.some((tag) => tag === name || (ignoreCase && tag.toLowerCase() === name.toLowerCase()));
    const isProse =
      words.some((word) => word.tag === from) &&
      !words.some((word) => isPageClass(word.name)) &&
      words.every((word, i) => i === 0 || words[i - 1].tag < word.tag);
    if (!isProse) return text;
    const renamed = new Map<string, string>();
    for (const word of words) {
      const tag = word.tag === from ? to : word.tag;
      if (!renamed.has(tag)) renamed.set(tag, word.tag === from ? to : word.raw);
    }
    const sorted = [...renamed.keys()].sort().map((tag) => renamed.get(tag));
    return text.slice(0, valueAt) + sorted.join(" ") + text.slice(valueAt + value.length);
  }, css);
};

/**
 * Remove duplicate words from exact tag/class attribute values; case-insensitive matches are duplicates
 * only if they identify the same story tag.
 */
export const dedupeCssTag = (css: string, tag: string, tags: readonly string[] = []): string => {
  // A class after a `.` is a selector of its own, never a word of a value.
  const isWord = (hook: CssHookRef) => hook.kind === "tag" || (hook.kind === "class" && css[hook.from - 1] !== ".");
  const words = getCssHooks(css).filter(
    (hook) => isWord(hook) && tagOf(hook.name, !!hook.ignoreCase, tags) === tag,
  );
  // Words of one value are split only by spaces and other words, never by quotes or brackets.
  const repeats = words.filter((hook, i) => i > 0 && /^[^"'[\]]*$/.test(css.slice(words[i - 1].to, hook.from)));
  return repeats
    .reverse()
    .reduce((text, hook) => text.slice(0, hook.from).replace(/\s+$/, "") + text.slice(hook.to), css);
};

const lineAt = (css: string, offset: number) => css.slice(0, offset).split("\n").length;

export const getCssHookProblems = (
  css: string | undefined,
  story: { nodes: Node[]; variables: Variable[] },
): CssHookProblem[] => {
  if (!css?.trim()) return [];
  const hooks = getStoryHooks(story);
  const classes = [...hooks.tags, ...RESERVED_TAGS];

  const find = (list: string[], ref: CssHookRef) => list.find((name) => names(ref, name, ["variable"]));

  const suggest = (message: string, ref: CssHookRef, list: string[], hook?: string) => {
    if (hook) return t("problems.useInstead", { message, hook });
    const name = getCloseName(ref.name, list);
    return name ? t("problems.didYouMean", { message, name }) : message;
  };

  const anchorHook = (ref: CssHookRef) => {
    const anchor = find(hooks.anchors, ref);
    return anchor && `[data-anchor="${anchor}"]`;
  };

  const variableMessage = (ref: CssHookRef): string | null => {
    const pageNames = hooks.variables.map((v) => v.name);
    if (find(pageNames, ref)) return null;
    const { name } = ref;
    const variable = story.variables.find((v) => !v.isMagic && v.name === name);
    if (variable?.type === VARIABLE_TYPE.MAP) return t("cssProblems.mapNotOnPage", { name });
    if (variable) return t("cssProblems.unreadableName", { name });
    if (PROSE_MAGIC_VARIABLES.some((v) => v.name === name)) return t("cssProblems.builtInVariable", { name });
    return suggest(t("cssProblems.noVariable", { name }), ref, pageNames);
  };

  const messageFor = (ref: CssHookRef): string | null => {
    const { name } = ref;
    switch (ref.kind) {
      case "class": {
        if (find(classes, ref)) return null;
        const id = find(PAGE_IDS, ref);
        return suggest(t("cssProblems.noTag", { name }), ref, classes, anchorHook(ref) ?? (id && `#${id}`));
      }
      case "tag": {
        if (find(hooks.nodeTags, ref)) return null;
        const textTag = find(hooks.tags, ref);
        return textTag
          ? t("cssProblems.selectText", { message: t("cssProblems.onlyTextTag", { name }), hook: `.${textTag}` })
          : suggest(t("cssProblems.noNodeTag", { name }), ref, hooks.nodeTags, anchorHook(ref));
      }
      case "anchor": {
        if (find(hooks.anchors, ref)) return null;
        const message = t("cssProblems.noAnchor", { name });
        const nodeTag = find(hooks.nodeTags, ref);
        if (nodeTag) return t("problems.useInstead", { message, hook: `[data-tags~="${nodeTag}"]` });
        const textTag = find(hooks.tags, ref);
        if (textTag) return t("cssProblems.selectText", { message, hook: `.${textTag}` });
        return suggest(message, ref, hooks.anchors);
      }
      case "state":
        return find(PAGE_STATES, ref)
          ? null
          : t("cssProblems.notState", {
              name,
              states: PAGE_STATES.slice(0, -1).join(", "),
              last: PAGE_STATES[PAGE_STATES.length - 1],
            });
      case "variable":
        return variableMessage(ref);
      case "property": {
        const missing = variableMessage(ref);
        if (missing) return missing;
        return hooks.variables.find((v) => v.name === name)?.type === VARIABLE_TYPE.NUMBER
          ? null
          : t("problems.useInstead", { message: t("cssProblems.notNumber", { name }), hook: `[data-var-${name}="…"]` });
      }
    }
  };

  return getCssHooks(css).flatMap((ref) => {
    const message = messageFor(ref);
    return message ? [{ from: ref.from, to: ref.to, line: lineAt(css, ref.from), message }] : [];
  });
};
