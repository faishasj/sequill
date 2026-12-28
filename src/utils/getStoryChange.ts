import { shallow } from "zustand/shallow";
import { Node, NodeData, Path, Story, StoryComment } from "@models";
import type { InspectorTab } from "@store";
import { getCommentBox, getNodeBox, NodeBox } from "./arrangeNodes";
import { groupPathsBySource } from "./routePath";

export interface GraphChange {
  id: string;
  portalId: string | null;
  isComment: boolean;
  /** `drawn` changes show on the canvas; `edited` ones may only show in the inspector. */
  type: "added" | "removed" | "drawn" | "edited";
  tab: InspectorTab | null;
  box: NodeBox;
}

export type StoryPart = "variables" | "settings" | "portals" | "images" | "sounds" | "theme" | "customCss" | "script";

export type StoryChange = { part: "graph"; items: GraphChange[] } | { part: StoryPart };

const NOT_SETTINGS = new Set<keyof Story>([
  "nodes",
  "paths",
  "comments",
  "startNodeId",
  "variables",
  "portals",
  "images",
  "sounds",
  "theme",
  "customCss",
  "script",
]);

const OTHER_PARTS = ["portals", "images", "sounds", "theme", "customCss", "script"] as const;

const TABS: Partial<Record<keyof NodeData, InspectorTab | null>> = {
  content: "content",
  pathType: "paths",
  pathOptions: "paths",
  random: "paths",
  onEnter: "actions",
  onExit: "actions",
  portalMembership: null,
};

const TAB_ORDER: InspectorTab[] = ["content", "paths", "actions", "properties"];

const getChangedTab = (before: NodeData, after: NodeData): InspectorTab | null => {
  const keys = Object.keys({ ...before, ...after }) as (keyof NodeData)[];
  const tabs = keys
    .filter((key) => before[key] !== after[key])
    .map((key) => (key in TABS ? TABS[key] : "properties"));
  return TAB_ORDER.find((tab) => tabs.includes(tab)) ?? null;
};

interface Pair<T> {
  before?: T;
  after?: T;
}

const pairById = <T extends { id: string }>(before: T[] = [], after: T[] = []): Pair<T>[] => {
  if (before === after) return [];
  const previous = new Map(before.map((item) => [item.id, item]));
  const kept = new Set(after.map((item) => item.id));
  const pairs: Pair<T>[] = [
    ...after.map((item) => ({ before: previous.get(item.id), after: item })),
    ...before.filter((item) => !kept.has(item.id)).map((item) => ({ before: item })),
  ];
  return pairs.filter((pair) => pair.before !== pair.after);
};

const getNodeChange = (node: Node, paths: Path[], type: GraphChange["type"], tab: InspectorTab | null = null): GraphChange => ({
  id: node.id,
  portalId: node.data.portalMembership ?? null,
  isComment: false,
  type,
  tab,
  box: getNodeBox(node, paths),
});

const getNodeChanges = (before: Story, after: Story): GraphChange[] =>
  pairById(before.nodes, after.nodes).map((pair) => {
    if (!pair.after) return getNodeChange(pair.before, before.paths, "removed");
    if (!pair.before) return getNodeChange(pair.after, after.paths, "added");
    const tab = getChangedTab(pair.before.data, pair.after.data);
    return getNodeChange(pair.after, after.paths, tab ? "edited" : "drawn", tab);
  });

const getCommentChanges = (before: Story, after: Story): GraphChange[] =>
  pairById<StoryComment>(before.comments, after.comments).map((pair): GraphChange => {
    const comment = pair.after ?? pair.before;
    return {
      id: comment.id,
      portalId: comment.portalMembership ?? null,
      isComment: true,
      type: !pair.after ? "removed" : pair.before ? "drawn" : "added",
      tab: null,
      box: getCommentBox(comment),
    };
  });

const getPathChanges = (before: Story, after: Story): GraphChange[] => {
  if (before.paths === after.paths) return [];
  const previous = groupPathsBySource(before.paths);
  const next = groupPathsBySource(after.paths);
  const getEnds = (paths: Path[]) => paths.map((p) => `${p.id} ${p.target}`).sort();
  return after.nodes.flatMap((node): GraphChange[] => {
    const from = previous.get(node.id) ?? [];
    const to = next.get(node.id) ?? [];
    if (shallow(from, to)) return [];
    return shallow(getEnds(from), getEnds(to))
      ? [getNodeChange(node, after.paths, "edited", "paths")]
      : [getNodeChange(node, after.paths, "drawn")];
  });
};

const getStartChange = (before: Story, after: Story): GraphChange[] =>
  before.startNodeId === after.startNodeId
    ? []
    : after.nodes.filter((n) => n.id === after.startNodeId).map((n) => getNodeChange(n, after.paths, "drawn"));

/**
 * What an undo or redo changed. Variables and settings also rewrite the nodes that use them, and
 * nodes bring their paths, images, sounds and CSS with them.
 */
export const getStoryChange = (before: Story, after: Story): StoryChange | null => {
  const isChanged = (key: keyof Story) => before[key] !== after[key];
  if (isChanged("variables")) return { part: "variables" };
  const keys = Object.keys({ ...before, ...after }) as (keyof Story)[];
  if (keys.some((key) => !NOT_SETTINGS.has(key) && isChanged(key))) return { part: "settings" };

  const nodes = getNodeChanges(before, after);
  const portalIds = new Set<string | null>([null, ...(after.portals ?? []).map((p) => p.id)]);
  const items = [
    ...(nodes.length ? nodes : [...getPathChanges(before, after), ...getStartChange(before, after)]),
    ...getCommentChanges(before, after),
  ].filter((item) => portalIds.has(item.portalId));
  if (items.length) return { part: "graph", items };

  const part = OTHER_PARTS.find(isChanged);
  return part ? { part } : null;
};
