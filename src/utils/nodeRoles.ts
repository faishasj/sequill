import { NodeData, Story } from "@models";
import { migrateCursor } from "./migrateCursor";
import { isDefaultErrorMessages } from "./storyLanguage";

/** Forks and portal refs: no prose, so no Content tab. */
export const isContentless = (data: NodeData): boolean => !!(data.isForkNode || data.isPortalRef);

/** What the Properties tab can set: a content node's settings, or a portal fork's entry and exit roles. */
export const hasProperties = (data: NodeData): boolean =>
  !isContentless(data) || !!(data.isForkNode && data.portalMembership);

/** End nodes and portal exits: no path type and no outgoing paths. */
export const isPathless = (data: NodeData): boolean => !!(data.isEndNode || data.isPortalExit);

/**
 * Migrate legacy paths from exits, Cursor and default error messages. Clear non-text titles: they
 * render outside the story boundary.
 */
const withoutErrorMessages = ({ errorMessages: _, ...story }: Story): Story => story;

export const normalizeStory = (saved: Story): Story => {
  const titled = typeof saved.title === "string" ? saved : { ...saved, title: "" };
  const migrated = migrateCursor(titled);
  const story = isDefaultErrorMessages(migrated.errorMessages) ? withoutErrorMessages(migrated) : migrated;
  const pathless = new Set(story.nodes.filter((n) => isPathless(n.data)).map((n) => n.id));
  return story.paths.some((p) => pathless.has(p.source))
    ? { ...story, paths: story.paths.filter((p) => !pathless.has(p.source)) }
    : story;
};
