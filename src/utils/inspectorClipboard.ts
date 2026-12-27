import {
  ActionGroup,
  Condition,
  LastNodeVariable,
  NextNodeVariable,
  Node,
  NodeButton,
  NodeData,
  Path,
  PATH_TYPE,
  ResponseVariable,
  Variable,
} from "@models";
import { getContentLinks, getNodeChoices } from "./getNodeChoices";
import { getProseResolver, ProseReference, ProseResolver } from "./highlightVariables";
import { isContentless, isPathless } from "./nodeRoles";
import { getVariableRename, renameActions, renameConditions } from "./renameVariable";

const PLACEHOLDER = /\{\{(.*?)\}\}/g;
const NODE_VARIABLE_IDS = [LastNodeVariable.id, NextNodeVariable.id];

export type ActionContext = "onEnter" | "onExit";

export interface CopiedFrom {
  nodeId: string;
  buttons: NodeButton[];
  links: NodeButton[];
  variables: Variable[];
}

export type InspectorClipboard = CopiedFrom & { source: string } &
  ({ kind: "paths"; paths: Path[] } | { kind: "actions"; context: ActionContext; groups: ActionGroup[] });

/** What `response` holds: a choice's ID, a typed reply or a link's ID, or the text of the last response. */
const getResponseKind = (data: NodeData, context: ActionContext | "paths"): "choice" | "reply" | "last" => {
  if (context === "onEnter" || isContentless(data)) return "last";
  if (data.pathType === PATH_TYPE.BUTTON) return "choice";
  return data.pathType === PATH_TYPE.TEXT ? "reply" : "last";
};

const getReferences = (value: unknown, resolve: ProseResolver): ProseReference[] =>
  typeof value === "string"
    ? Array.from(value.matchAll(PLACEHOLDER), ([, ref]) => resolve(ref)).filter((reference) => !!reference)
    : [];

const getSelectedIds = (conditions: Condition[]): string[] =>
  conditions.flatMap((c) => (c.variable === ResponseVariable.id && typeof c.value === "string" ? [c.value] : []));

interface Target {
  node: Node;
  context: ActionContext | "paths";
  variables: Variable[];
}

/** A duplicated node keeps its choices' IDs, so an ID alone only identifies a choice on the node it was copied from. */
const isSameChoice = (copied: NodeButton, own: NodeButton, from: CopiedFrom, node: Node) =>
  copied.id === own.id && (from.nodeId === node.id || copied.label === own.label);

/** A link's text can hold variables but a choice's label can't, so such a link can't become a choice. */
const canPasteConditions = (conditions: Condition[], from: CopiedFrom, { node, context, variables }: Target): boolean => {
  if (getResponseKind(node.data, context) !== "choice") return true;
  const selected = getSelectedIds(conditions);
  const rename = getVariableRename(from.variables, variables);
  const resolve = getProseResolver(variables);
  const choices = getNodeChoices(node.data);
  return from.links
    .filter(({ id }) => selected.includes(id))
    .map(({ id, label }) => ({ id, label: rename(label) }))
    .every(
      (link) =>
        !getReferences(link.label, resolve).length ||
        choices.some((c) => c.label === link.label || isSameChoice(link, c, from, node)),
    );
};

/** Paths can't cross graphs, so only those with a target on this node's graph. */
export const getPastablePaths = (
  paths: Path[],
  from: CopiedFrom,
  node: Node,
  nodes: Node[],
  variables: Variable[],
): Path[] => {
  if (isPathless(node.data)) return [];
  const graph = new Set(
    nodes.filter((n) => (n.data.portalMembership ?? null) === (node.data.portalMembership ?? null)).map((n) => n.id),
  );
  return paths.filter(
    (p) =>
      graph.has(p.target) && canPasteConditions(p.data?.conditions ?? [], from, { node, context: "paths", variables }),
  );
};

/** On enter and On exit read different nodes from these variables, so what uses them only fits its own section. */
const usesNodeVariables = (groups: ActionGroup[], variables: Variable[]): boolean => {
  const resolve = getProseResolver(variables);
  const isNodeVariable = (id?: string) => NODE_VARIABLE_IDS.includes(id);
  const readsNode = (value: unknown) =>
    getReferences(value, resolve).some((r) => isNodeVariable(r.variable.id) || isNodeVariable(r.keyVariable?.id));
  return groups.some(
    ({ conditions = [], actions }) =>
      conditions.some((c) => isNodeVariable(c.variable) || [c.value, c.key].some(readsNode)) ||
      actions.some((a) => [a.value, a.key, a.to].some(readsNode)),
  );
};

export const canPasteActions = (
  clipboard: Extract<InspectorClipboard, { kind: "actions" }>,
  node: Node,
  context: ActionContext,
  variables: Variable[],
): boolean =>
  !(context === "onExit" && isPathless(node.data)) &&
  (context === clipboard.context || !usesNodeVariables(clipboard.groups, clipboard.variables)) &&
  clipboard.groups.every((g) => canPasteConditions(g.conditions ?? [], clipboard, { node, context, variables }));

const createConditionPaster = (
  conditions: Condition[],
  from: CopiedFrom,
  { node, context, variables }: Target,
  taken: string[] = [],
) => {
  const kind = getResponseKind(node.data, context);
  const choices = kind === "reply" ? getContentLinks(node.data.content) : getNodeChoices(node.data);
  const rename = getVariableRename(from.variables, variables);
  const resolve = getProseResolver(variables);
  const selected = getSelectedIds(conditions);
  const copied = [...from.buttons, ...from.links.map(({ id, label }) => ({ id, label: rename(label) }))].filter(
    ({ id }) => selected.includes(id),
  );
  const matches = new Map<string, NodeButton>();
  const added: NodeButton[] = [];

  const findByLabel = (label: string): NodeButton | undefined => {
    const labelled = choices.filter((c) => c.label === label);
    const matched = [...matches.values()];
    const free = labelled.filter((c) => !matched.includes(c));
    const own = free.find((c) => !taken.includes(c.id)) ?? free[0];
    if (own || kind !== "choice") return own;
    if (labelled.length && getReferences(label, resolve).length) return labelled[0];
    const button = { id: crypto.randomUUID(), label };
    added.push(button);
    return button;
  };

  if (kind !== "last") {
    copied.forEach((choice) => {
      const same = choices.find((c) => isSameChoice(choice, c, from, node));
      if (same) matches.set(choice.id, same);
    });
    copied.forEach(({ id, label }) => {
      const match = matches.get(id) ?? findByLabel(label);
      if (match) matches.set(id, match);
    });
  }

  const pasteResponse = (condition: Condition): Condition => {
    const { choice: _choice, ...rest } = condition;
    const { value } = condition;
    if (condition.variable !== ResponseVariable.id || typeof value !== "string") return condition;
    const label = copied.find((c) => c.id === value)?.label;
    const match = matches.get(value);
    if (match) return kind === "reply" ? { ...rest, value: match.id, choice: true } : { ...rest, value: match.id };
    if (label !== undefined) return { ...rest, value: label };
    if (kind === "reply") return condition;
    const typed = kind === "choice" && [...choices, ...added].find((c) => c.label === value);
    return typed ? { ...rest, value: typed.id } : rest;
  };

  return {
    added,
    paste: (pasted: Condition[]): Condition[] =>
      renameConditions(pasted, rename).map((c) => ({ ...pasteResponse(c), id: crypto.randomUUID() })),
  };
};

const withChoices = (data: NodeData, added: NodeButton[]): NodeData =>
  added.length
    ? { ...data, pathOptions: { ...data.pathOptions, buttons: [...(data.pathOptions?.buttons ?? []), ...added] } }
    : data;

/** A path without conditions always holds, so conditional copies go above the first one. */
export const pastePaths = (
  copied: Path[],
  from: CopiedFrom,
  node: Node,
  outgoing: Path[],
  variables: Variable[],
): { data: NodeData; paths: Path[]; order: string[]; addedChoices: NodeButton[] } => {
  const { added, paste } = createConditionPaster(
    copied.flatMap((p) => p.data?.conditions ?? []),
    from,
    { node, context: "paths", variables },
    getSelectedIds(outgoing.flatMap((p) => p.data?.conditions ?? [])),
  );
  const paths = copied.map(({ selected: _selected, ...p }) => ({
    ...p,
    id: crypto.randomUUID(),
    source: node.id,
    data: { ...p.data, conditions: paste(p.data?.conditions ?? []) },
  }));
  const isConditional = (p: Path) => !!p.data?.conditions?.length;
  const fallback = outgoing.findIndex((p) => !isConditional(p));
  const end = fallback === -1 ? outgoing.length : fallback;
  const above = fallback === -1 ? paths : paths.filter(isConditional);
  const below = fallback === -1 ? [] : paths.filter((p) => !isConditional(p));
  return {
    data: withChoices(node.data, added),
    paths,
    order: [...outgoing.slice(0, end), ...above, ...outgoing.slice(end), ...below].map((p) => p.id),
    addedChoices: added,
  };
};

export const pasteActions = (
  copied: ActionGroup[],
  from: CopiedFrom,
  node: Node,
  context: ActionContext,
  variables: Variable[],
): { data: NodeData; groups: ActionGroup[]; addedChoices: NodeButton[] } => {
  const { added, paste } = createConditionPaster(
    copied.flatMap((g) => g.conditions ?? []),
    from,
    { node, context, variables },
  );
  const rename = getVariableRename(from.variables, variables);
  const groups = copied.map((g) => ({
    ...g,
    id: crypto.randomUUID(),
    actions: renameActions(g.actions, rename),
    ...(g.conditions && { conditions: paste(g.conditions) }),
  }));
  return {
    data: { ...withChoices(node.data, added), [context]: [...(node.data[context] ?? []), ...groups] },
    groups,
    addedChoices: added,
  };
};
