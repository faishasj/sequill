import { t } from "@i18n";
import { Node, PATH_TYPE } from "@models";

export type NodeGlyph =
  | "start"
  | "end"
  | "fork"
  | "random"
  | "portal"
  | "entry"
  | "exit"
  | "text"
  | "choice"
  | "auto";

/** Only fork nodes use `CONDITION`; they return before this lookup. */
const PATH_TYPE_GLYPH: Record<PATH_TYPE, NodeGlyph> = {
  [PATH_TYPE.TEXT]: "text",
  [PATH_TYPE.BUTTON]: "choice",
  [PATH_TYPE.AUTO]: "auto",
  [PATH_TYPE.CONDITION]: "fork",
};

export interface NodeKind {
  glyph: NodeGlyph;
  tag?: string;
  tone: "green" | "red" | "magenta" | "cyan" | "textMuted";
}

/** Start/end override portal roles; portal exits override forks. */
export const getNodeKind = ({ data }: Pick<Node, "data">): NodeKind => {
  if (data.isStartNode) return { glyph: "start", tag: t("nodes.kinds.START"), tone: "green" };
  if (data.isEndNode) return { glyph: "end", tag: t("nodes.kinds.END"), tone: "red" };
  if (data.isPortalExit) return { glyph: "exit", tag: t("nodes.kinds.EXIT"), tone: "cyan" };
  if (data.isForkNode && data.random) return { glyph: "random", tag: t("nodes.kinds.RANDOM"), tone: "magenta" };
  if (data.isForkNode) return { glyph: "fork", tag: t("nodes.kinds.FORK"), tone: "magenta" };
  if (data.isPortalRef) return { glyph: "portal", tag: t("nodes.kinds.PORTAL"), tone: "cyan" };
  if (data.isPortalEntry) return { glyph: "entry", tag: t("nodes.kinds.ENTRY"), tone: "cyan" };
  return { glyph: PATH_TYPE_GLYPH[data.pathType], tone: "textMuted" };
};
