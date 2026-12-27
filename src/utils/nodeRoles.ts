import { NodeData, Portal, Story } from "@models";
import { shareEmbeddedImages } from "./images";
import { migrateCursor } from "./migrateCursor";
import { isDefaultErrorMessages } from "./storyLanguage";

/** Forks and portal refs: no prose, so no Content tab. */
export const isContentless = (data: NodeData): boolean => !!(data.isForkNode || data.isPortalRef);

/** Everything but a portal ref whose portal is missing. */
export const hasProperties = (data: NodeData, portals: Portal[]): boolean =>
  !data.isPortalRef || portals.some((p) => p.id === data.portalId);

/** End nodes and portal exits: no path type and no outgoing paths. */
export const isPathless = (data: NodeData): boolean => !!(data.isEndNode || data.isPortalExit);

/**
 * Migrate legacy paths from exits, embedded images, Cursor and default error messages. Clear non-text titles: they
 * render outside the story boundary.
 */
const withoutErrorMessages = ({ errorMessages: _, ...story }: Story): Story => story;

export const normalizeStory = (saved: Story): Story => {
  const titled = typeof saved.title === "string" ? saved : { ...saved, title: "" };
  const migrated = migrateCursor(shareEmbeddedImages(titled));
  const story = isDefaultErrorMessages(migrated.errorMessages) ? withoutErrorMessages(migrated) : migrated;
  const pathless = new Set(story.nodes.filter((n) => isPathless(n.data)).map((n) => n.id));
  return story.paths.some((p) => pathless.has(p.source))
    ? { ...story, paths: story.paths.filter((p) => !pathless.has(p.source)) }
    : story;
};
