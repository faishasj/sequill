import { XYPosition } from "@xyflow/react";
import { Node, Path, StoryComment, StoryImage } from "@models";
import { isStoryImage } from "./images";

export interface NodeClipboard {
  nodes: Node[];
  paths: Path[];
  comments?: StoryComment[];
  images?: StoryImage[];
  /** The open story it was copied from. */
  source?: string;
}

/** Clipboard data type for copied nodes; only Chromium clipboards (this app) can read it. */
export const NODE_CLIPBOARD_TYPE = "application/x-sequill-nodes";

/** Copy selected nodes, internal paths and comments without canvas state. */
export const getNodeClipboard = (
  nodes: Node[],
  paths: Path[],
  ids: string[],
  comments: StoryComment[] = [],
  commentIds: string[] = [],
): NodeClipboard => {
  const idSet = new Set(ids);
  const commentIdSet = new Set(commentIds);
  return {
    comments: comments.filter((c) => commentIdSet.has(c.id)),
    nodes: nodes
      .filter((n) => idSet.has(n.id))
      .map(({ selected: _s, dragging: _d, measured: _m, ...n }) => n),
    paths: paths
      .filter((p) => idSet.has(p.source) && idSet.has(p.target))
      .map(({ selected: _s, ...p }) => p),
  };
};

export const parseNodeClipboard = (text: string): NodeClipboard | null => {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  const clip = value as Partial<NodeClipboard> | null;
  if (!clip || !Array.isArray(clip.nodes) || !Array.isArray(clip.paths)) return null;
  const comments = Array.isArray(clip.comments) ? clip.comments : [];
  const images = Array.isArray(clip.images) ? clip.images.filter(isStoryImage) : [];
  return clip.nodes.length > 0 || comments.length > 0
    ? {
        nodes: clip.nodes,
        paths: clip.paths,
        comments,
        ...(images.length && { images }),
        ...(typeof clip.source === "string" && { source: clip.source }),
      }
    : null;
};

/**
 * Generate fresh IDs. Copies never retain start, portal-entry or anchor roles; portal exits remain only
 * inside a portal.
 */
export const cloneNodes = (
  { nodes, paths, comments = [], images }: NodeClipboard,
  offset: XYPosition,
  portalMembership: string | undefined,
): NodeClipboard => {
  const ids = new Map(nodes.map((n) => [n.id, crypto.randomUUID()]));
  return {
    nodes: nodes.map(({ data: { anchor: _anchor, ...data }, ...n }) => ({
      ...n,
      id: ids.get(n.id),
      position: { x: n.position.x + offset.x, y: n.position.y + offset.y },
      data: {
        ...data,
        isStartNode: false,
        isPortalEntry: false,
        isPortalExit: !!portalMembership && !!data.isPortalExit,
        portalMembership,
      },
    })),
    paths: paths
      .filter((p) => ids.has(p.source) && ids.has(p.target))
      .map((p) => ({
        ...p,
        id: crypto.randomUUID(),
        source: ids.get(p.source),
        target: ids.get(p.target),
      })),
    comments: comments.map(({ portalMembership: _p, ...c }) => ({
      ...c,
      id: crypto.randomUUID(),
      position: { x: c.position.x + offset.x, y: c.position.y + offset.y },
      ...(portalMembership ? { portalMembership } : {}),
    })),
    ...(images && { images }),
  };
};
