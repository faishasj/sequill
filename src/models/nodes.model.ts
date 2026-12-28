import { t } from "@i18n";
import { Node as FlowNode } from "@xyflow/react";
import { ActionGroup, CustomElement, PATH_TYPE } from "@models";

export type NodeData = {
  /** Author-only; blank labels fall back to the first content line. */
  name?: string;
  /** Written to the page as `data-anchor`; a CSS identifier unique within the story (`getAnchorError`). Never copied. */
  anchor?: string;
  /** Written to the page as classes and `data-tags`; CSS identifiers (`getTagError`). Absent rather than empty. */
  tags?: string[];
  picture?: string;
  content?: CustomElement;
  pathType: PATH_TYPE;
  pathOptions?: PathOptions;
  onEnter?: ActionGroup[];
  onExit?: ActionGroup[];
  isStartNode?: boolean;
  isEndNode?: boolean;
  isForkNode?: boolean;
  /** Forks only: follow a random path among those whose conditions hold, rather than the first. */
  random?: boolean;
  isPortalRef?: boolean;
  portalId?: string;
  isPortalEntry?: boolean;
  isPortalExit?: boolean;
  portalMembership?: string;
  delay?: number;
};

export type PathOptions = {
  ignoreCapitalisation?: boolean;
  ignorePunctuation?: boolean;
  /** Overrides the story's `meaningThreshold` for `means` conditions on this Text node's replies; absent when not overridden. */
  meaningThreshold?: number;
  buttons?: NodeButton[];
};

export type Node = FlowNode<NodeData, "GraphNode">;

export interface NodeButton {
  id: string;
  label: string;
}

export const NEW_NODE_SIZE = { width: 200, height: 100 };

export const newPortalRefNode = (portalId: string): Node => ({
  id: crypto.randomUUID(),
  data: {
    content: {
      children: [{ type: "paragraph", children: [{ text: t("nodes.newPortal") }] }],
    },
    picture: "",
    pathType: PATH_TYPE.TEXT,
    isEndNode: false,
    isPortalRef: true,
    portalId,
  },
  position: { x: 0, y: 0 },
  width: NEW_NODE_SIZE.width,
});

export const newForkNode = (): Node => ({
  id: crypto.randomUUID(),
  data: {
    pathType: PATH_TYPE.CONDITION,
    isEndNode: false,
    isForkNode: true,
  },
  position: {
    x: 0,
    y: 0,
  },
  width: NEW_NODE_SIZE.width,
});

export const newExitNode = (): Node => {
  const fork = newForkNode();
  return { ...fork, data: { ...fork.data, isPortalExit: true } };
};

export const newNode = (pathType: PATH_TYPE = PATH_TYPE.TEXT): Node => ({
  id: crypto.randomUUID(),
  data: {
    content: {
      children: [{ type: "paragraph", children: [{ text: t("nodes.newNode") }] }],
    },
    picture: "",
    pathType: pathType,
    isEndNode: false,
  },
  position: {
    x: 0,
    y: 0,
  },
  ...NEW_NODE_SIZE,
});

export type NewNodePathType = PATH_TYPE.TEXT | PATH_TYPE.BUTTON | PATH_TYPE.AUTO;

export const NEW_NODE_PATH_TYPES: NewNodePathType[] = [PATH_TYPE.TEXT, PATH_TYPE.BUTTON, PATH_TYPE.AUTO];

export interface NewNodeDefaults {
  pathType: NewNodePathType;
  width: number;
  height: number;
  ignoreCapitalisation: boolean;
  ignorePunctuation: boolean;
}

export const DEFAULT_NEW_NODE: NewNodeDefaults = {
  pathType: PATH_TYPE.TEXT,
  ...NEW_NODE_SIZE,
  ignoreCapitalisation: false,
  ignorePunctuation: false,
};

/** Minimum resized size and maximum initial node size. */
export const NEW_NODE_SIZE_LIMITS = {
  width: { min: 100, max: 800 },
  height: { min: 60, max: 600 },
};

export const newDefaultNode = (defaults: NewNodeDefaults): Node => {
  const node = newNode(defaults.pathType);
  const pathOptions = {
    ...(defaults.ignoreCapitalisation && { ignoreCapitalisation: true }),
    ...(defaults.ignorePunctuation && { ignorePunctuation: true }),
  };
  return {
    ...node,
    width: defaults.width,
    height: defaults.height,
    data: { ...node.data, ...(Object.keys(pathOptions).length > 0 && { pathOptions }) },
  };
};
