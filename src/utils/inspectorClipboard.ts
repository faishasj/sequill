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
import { getProseResolver } from "./highlightVariables";
import { isContentless, isPathless } from "./nodeRoles";
import { getVariableRename, Rename, renameActionGroups, renameConditions } from "./renameVariable";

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

/** Paths can't cross graphs, so only those with a target on this node's graph. */
export const getPastablePaths = (paths: Path[], node: Node, nodes: Node[]): Path[] => {
  if (isPathless(node.data)) return [];
  const graph = new Set(
    nodes.filter((n) => (n.data.portalMembership ?? null) === (node.data.portalMembership ?? null)).map((n) => n.id),
  );
  return paths.filter((p) => graph.has(p.target));
};

/** On enter and On exit read different nodes from these variables, so what uses them only fits its own section. */
export const usesNodeVariables = (groups: ActionGroup[], variables: Variable[]): boolean => {
  const resolve = getProseResolver(variables);
  const isNodeVariable = (id?: string) => NODE_VARIABLE_IDS.includes(id);
  const readsNode = (value: unknown) =>
    typeof value === "string" &&
    Array.from(value.matchAll(PLACEHOLDER)).some(([, ref]) => {
      const resolved = resolve(ref);
      return isNodeVariable(resolved?.variable.id) || isNodeVariable(resolved?.keyVariable?.id);
    });
  return groups.some(
    ({ conditions = [], actions }) =>
      conditions.some((c) => isNodeVariable(c.variable) || [c.value, c.key].some(readsNode)) ||
      actions.some((a) => [a.value, a.key, a.to].some(readsNode)),
  );
};

/** What `response` holds: a choice's ID, a typed reply or a link's ID, or the text of the last response. */
const getResponseKind = (data: NodeData, context: ActionContext | "paths"): "choice" | "reply" | "last" => {
  if (context === "onEnter" || isContentless(data)) return "last";
  if (data.pathType === PATH_TYPE.BUTTON) return "choice";
  return data.pathType === PATH_TYPE.TEXT ? "reply" : "last";
};

/** A duplicated node keeps its choices' IDs, so an ID alone only identifies a choice on the node it was copied from. */
const createConditionPaster = (from: CopiedFrom, node: Node, context: ActionContext | "paths", rename: Rename) => {
  const kind = getResponseKind(node.data, context);
  const copied = [...from.buttons, ...from.links.map((link) => ({ ...link, label: rename(link.label) }))];
  const choices = kind === "reply" ? getContentLinks(node.data.content) : getNodeChoices(node.data);
  const added = new Map<string, NodeButton>();

  const findChoice = (id: string, label: string | undefined) => {
    const sameId = choices.find((c) => c.id === id);
    if (sameId && (from.nodeId === node.id || sameId.label === label)) return sameId;
    return (
      choices.find((c) => c.label === (label ?? id)) ??
      added.get(id) ??
      (label === undefined ? [...added.values()].find((c) => c.label === id) : undefined)
    );
  };

  const pasteResponse = (condition: Condition): Condition => {
    const { choice: _choice, ...rest } = condition;
    if (condition.variable !== ResponseVariable.id || typeof condition.value !== "string") return condition;
    const label = copied.find((c) => c.id === condition.value)?.label;
    if (kind === "last") return label === undefined ? rest : { ...rest, value: label };

    const own = findChoice(condition.value, label);
    if (kind === "reply") {
      if (label === undefined) return condition;
      return own ? { ...rest, value: own.id, choice: true } : { ...rest, value: label };
    }
    if (own) return { ...rest, value: own.id };
    if (label === undefined) return rest;
    const button = { id: crypto.randomUUID(), label };
    added.set(condition.value, button);
    return { ...rest, value: button.id };
  };

  return {
    getAdded: () => [...added.values()],
    paste: (conditions: Condition[]): Condition[] =>
      conditions.map((c) => ({ ...pasteResponse(c), id: crypto.randomUUID() })),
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
  const rename = getVariableRename(from.variables, variables);
  const { getAdded, paste } = createConditionPaster(from, node, "paths", rename);
  const paths = copied.map(({ selected: _selected, ...p }) => ({
    ...p,
    id: crypto.randomUUID(),
    source: node.id,
    data: { ...p.data, conditions: paste(renameConditions(p.data?.conditions ?? [], rename)) },
  }));
  const added = getAdded();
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
  const rename = getVariableRename(from.variables, variables);
  const { getAdded, paste } = createConditionPaster(from, node, context, rename);
  const groups = renameActionGroups(copied, rename).map((g) => ({
    ...g,
    id: crypto.randomUUID(),
    ...(g.conditions && { conditions: paste(g.conditions) }),
  }));
  const added = getAdded();
  return {
    data: { ...withChoices(node.data, added), [context]: [...(node.data[context] ?? []), ...groups] },
    groups,
    addedChoices: added,
  };
};
