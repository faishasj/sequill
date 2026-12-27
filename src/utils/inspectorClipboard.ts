import { ActionGroup, Condition, Node, NodeButton, NodeData, Path, PATH_TYPE, ResponseVariable } from "@models";
import { getNodeChoices } from "./getNodeChoices";
import { isContentless, isPathless } from "./nodeRoles";

export type ActionContext = "onEnter" | "onExit";

interface CopiedItems {
  choices: NodeButton[];
  source: string;
}

export type InspectorClipboard = CopiedItems &
  ({ kind: "paths"; paths: Path[] } | { kind: "actions"; context: ActionContext; groups: ActionGroup[] });

/** Paths can't cross graphs, so only those with a target on this node's graph. */
export const getPastablePaths = (paths: Path[], node: Node, nodes: Node[]): Path[] => {
  if (isPathless(node.data)) return [];
  const graph = new Set(
    nodes.filter((n) => (n.data.portalMembership ?? null) === (node.data.portalMembership ?? null)).map((n) => n.id),
  );
  return paths.filter((p) => graph.has(p.target));
};

/** What `response` holds: a choice's ID, a typed reply or a link's ID, or the text of the last response. */
const getResponseKind = (data: NodeData, context: ActionContext | "paths"): "choice" | "reply" | "last" => {
  if (context === "onEnter" || isContentless(data)) return "last";
  if (data.pathType === PATH_TYPE.BUTTON) return "choice";
  return data.pathType === PATH_TYPE.TEXT ? "reply" : "last";
};

/** Choice and link IDs belong to one node, so match them by label; `added` collects choices this node lacks. */
const createConditionPaster = (copied: NodeButton[], data: NodeData, context: ActionContext | "paths") => {
  const kind = getResponseKind(data, context);
  const choices = getNodeChoices(data);
  const added: NodeButton[] = [];

  const pasteResponse = (condition: Condition): Condition => {
    const { choice: _choice, ...rest } = condition;
    if (condition.variable !== ResponseVariable.id || typeof condition.value !== "string") return condition;
    const label = copied.find((c) => c.id === condition.value)?.label;
    if (kind === "last") return label === undefined ? rest : { ...rest, value: label };

    const own =
      choices.find((c) => c.id === condition.value) ??
      [...choices, ...added].find((c) => c.label === (label ?? condition.value));
    if (kind === "reply") {
      if (label === undefined) return condition;
      return own ? { ...rest, value: own.id, choice: true } : { ...rest, value: label };
    }
    if (own) return { ...rest, value: own.id };
    if (label === undefined) return rest;
    const button = { id: crypto.randomUUID(), label };
    added.push(button);
    return { ...rest, value: button.id };
  };

  return {
    added,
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
  choices: NodeButton[],
  node: Node,
  outgoing: Path[],
): { data: NodeData; paths: Path[]; order: string[]; addedChoices: NodeButton[] } => {
  const { added, paste } = createConditionPaster(choices, node.data, "paths");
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
  choices: NodeButton[],
  node: Node,
  context: ActionContext,
): { data: NodeData; groups: ActionGroup[]; addedChoices: NodeButton[] } => {
  const { added, paste } = createConditionPaster(choices, node.data, context);
  const groups = copied.map((g) => ({
    ...g,
    id: crypto.randomUUID(),
    ...(g.conditions && { conditions: paste(g.conditions) }),
  }));
  return {
    data: { ...withChoices(node.data, added), [context]: [...(node.data[context] ?? []), ...groups] },
    groups,
    addedChoices: added,
  };
};
