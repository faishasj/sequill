import { MessageKey, t } from "@i18n";
import { Node, Variable, VARIABLE_TYPE } from "@models";
import { getStoryTags, isCssIdentifier } from "./nodeAttributes";

/** Public CSS hooks; pageHooks.test.ts checks these against the self-contained player factories. */

export type PageHookGroup = "page" | "state" | "anchors" | "tags" | "variables";

export interface PageHook {
  group: PageHookGroup;
  selector: string;
  detail: string;
}

export const PAGE_IDS = [
  "container",
  "content",
  "title",
  "blurb",
  "sound",
  "restart",
  "stage",
  "output",
  "input",
  "textrow",
  "cursor",
  "text",
  "buttons",
];

/** `<body data-state>` values, in `RunState.inputMode` order. */
export const PAGE_STATES = ["text", "choice", "auto", "delay", "ended"];

const hook = (group: PageHookGroup, selector: string, key: MessageKey): PageHook => ({
  group,
  selector,
  get detail() {
    return t(key);
  },
});

export const PAGE_HOOKS: PageHook[] = [
  hook("page", ".node", "hooks.page.node"),
  hook("page", ".node.current", "hooks.page.current"),
  hook("page", ".typing", "hooks.page.typing"),
  hook("page", ".caret", "hooks.page.caret"),
  hook("page", ".previousResponse", "hooks.page.previousResponse"),
  hook("page", ".errorMessage", "hooks.page.errorMessage"),
  hook("page", "a.link", "hooks.page.link"),
  hook("page", "a.link[href]", "hooks.page.liveLink"),
  hook("page", "#buttons button", "hooks.page.button"),
  hook("page", "#text", "hooks.page.text"),
  hook("page", "#cursor", "hooks.page.cursor"),
  hook("page", "#title", "hooks.page.title"),
  hook("page", "#blurb", "hooks.page.blurb"),
  hook("page", "#restart", "hooks.page.restart"),
  hook("page", "#sound", "hooks.page.sound"),
  hook("page", "#output", "hooks.page.output"),
  hook("page", "#input", "hooks.page.input"),
  hook("page", "#textrow", "hooks.page.textrow"),
  hook("page", "#stage", "hooks.page.stage"),
  hook("page", "#content", "hooks.page.content"),
  hook("page", "#container", "hooks.page.container"),
  ...PAGE_STATES.map((state) => hook("state", `body[data-state="${state}"]`, `hooks.states.${state}` as MessageKey)),
];

/** Story variables written to `<body>` as `data-var-<name>`: not magic, not maps, named by a CSS identifier. */
export const getPageVariables = (variables: Variable[]): Variable[] =>
  variables.filter((v) => !v.isMagic && v.type !== VARIABLE_TYPE.MAP && isCssIdentifier(v.name));

/** The story's own hooks, sorted; `variables` keeps the story's order. */
export interface StoryHooks {
  anchors: string[];
  nodeTags: string[];
  tags: string[];
  variables: { name: string; type: VARIABLE_TYPE }[];
}

export const getStoryHooks = ({ nodes, variables }: { nodes: Node[]; variables: Variable[] }): StoryHooks => ({
  anchors: nodes
    .map((n) => n.data.anchor)
    .filter((a): a is string => !!a)
    .sort(),
  nodeTags: Array.from(new Set(nodes.flatMap((n) => n.data.tags ?? []))).sort(),
  tags: getStoryTags(nodes),
  variables: getPageVariables(variables).map((v) => ({ name: v.name, type: v.type })),
});

export const getStoryHookList = (hooks: StoryHooks): PageHook[] => [
  ...hooks.anchors.flatMap<PageHook>((anchor) => [
    { group: "anchors", selector: `.node[data-anchor="${anchor}"]`, detail: t("hooks.anchorText") },
    { group: "anchors", selector: `body[data-anchor="${anchor}"]`, detail: t("hooks.anchorPage") },
  ]),
  ...hooks.tags.flatMap<PageHook>((tag) => [
    { group: "tags", selector: `.${tag}`, detail: t("hooks.tagText") },
    ...(hooks.nodeTags.includes(tag)
      ? [{ group: "tags" as const, selector: `body[data-tags~="${tag}"]`, detail: t("hooks.tagPage") }]
      : []),
  ]),
  ...hooks.variables.flatMap<PageHook>((v) => [
    { group: "variables", selector: `body[data-var-${v.name}]`, detail: t("hooks.variablePage") },
    ...(v.type === VARIABLE_TYPE.NUMBER
      ? [{ group: "variables" as const, selector: `var(--var-${v.name})`, detail: t("hooks.variableValue") }]
      : []),
  ]),
];
