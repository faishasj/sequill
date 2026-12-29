import { RootState, selectLocale } from "@store";
import { t } from "@i18n";
import { createSelector } from "reselect";
import { shallow } from "zustand/shallow";
import { Node, Portal, Sound, StoryComment, StoryImage } from "@models";
import { countProblems, getImageUses, getNodeLabel, getScriptFunctions, getStoryJson, getStoryProblems, NodeLabels } from "@utils";

export const selectStory = (state: RootState) => state.story;
export const selectNodes = (state: RootState) => state.story.nodes;
export const selectPaths = (state: RootState) => state.story.paths;
export const selectVariables = (state: RootState) => state.story.variables;
export const selectSelectedNodeIds = (state: RootState) => state.selectedNodeIds;
export const selectSelectedCommentIds = (state: RootState) => state.selectedCommentIds;
/** The selected node's id, or null unless exactly one node and no comment is selected. */
export const selectSelectedNodeId = (state: RootState) =>
  state.selectedNodeIds.length === 1 && state.selectedCommentIds.length === 0
    ? state.selectedNodeIds[0]
    : null;
export const selectLoadCount = (state: RootState) => state.loadCount;

const WINDOW_ID = crypto.randomUUID();
/** Tells a paste into the open story from one into another story, or another copy of it. */
export const selectClipboardSource = (state: RootState) => `${WINDOW_ID}:${state.loadCount}`;
export const selectInspectorClipboard = (state: RootState) => {
  const clipboard = state.layout.inspectorClipboard;
  return clipboard?.source === selectClipboardSource(state) ? clipboard : null;
};
export const selectPastedIds = (state: RootState) => state.layout.pastedIds;
export const selectSelectedNode = (state: RootState) => {
  const id = selectSelectedNodeId(state);
  return id === null ? undefined : state.story.nodes.find((n) => n.id === id);
};
export const selectStartNodeId = (state: RootState) => state.story.startNodeId;

/** Serializes the story; read on demand with `getState()`, not by subscription. */
export const selectHasUnsavedChanges = (state: RootState) =>
  getStoryJson(state.story) !== state._savedStoryJson;

export const selectSelectedNodePaths = createSelector(
  [selectPaths, selectSelectedNodeId],
  (paths, selectedNodeId) => paths.filter((p) => p.source === selectedNodeId)
);

// Use a stable fallback for stories without portals to avoid Zustand render loops.
const NO_PORTALS: Portal[] = [];
export const selectPortals = (state: RootState) =>
  state.story.portals ?? NO_PORTALS;
// Stories saved before comments existed, or without any, have no `comments`.
const NO_COMMENTS: StoryComment[] = [];
export const selectComments = (state: RootState) =>
  state.story.comments ?? NO_COMMENTS;
const NO_IMAGES: StoryImage[] = [];
export const selectImages = (state: RootState) => state.story.images ?? NO_IMAGES;
export const selectIcon = (state: RootState) => state.story.icon;
export const selectImageUses = createSelector([selectNodes], getImageUses);
export const selectImageData = createSelector([selectImages], (images) => new Map(images.map(({ id, data }) => [id, data])));

const NO_SOUNDS: Sound[] = [];
export const selectSounds = (state: RootState) => state.story.sounds ?? NO_SOUNDS;
export const selectActivePortalId = (state: RootState) =>
  state.activePortalId ?? null;

export const selectActiveGraphComments = createSelector(
  [selectComments, selectActivePortalId],
  (comments, activePortalId) =>
    comments.filter((c) => (c.portalMembership ?? null) === activePortalId),
);

/** Node labels by ID, the same object until a label changes; locale changes must invalidate text selectors. */
export const selectNodeLabels = createSelector(
  [selectNodes, selectPortals, selectLocale],
  (nodes, portals) =>
    nodes.reduce<NodeLabels>((labels, n) => {
      labels[n.id] = getNodeLabel(n, portals);
      return labels;
    }, {}),
  { memoizeOptions: { resultEqualityCheck: shallow } },
);

export const selectMainNodes = createSelector([selectNodes], (nodes) =>
  nodes.filter((n) => !n.data.portalMembership)
);

export const selectPortalNodes = (portalId: string) =>
  createSelector([selectNodes], (nodes) =>
    nodes.filter((n) => n.data.portalMembership === portalId)
  );

export const selectPortalPaths = (portalId: string) =>
  createSelector([selectNodes, selectPaths], (nodes, paths) => {
    const ids = new Set(
      nodes
        .filter((n) => n.data.portalMembership === portalId)
        .map((n) => n.id)
    );
    return paths.filter((p) => ids.has(p.source) && ids.has(p.target));
  });

export interface ExplorerGroup {
  portalId: string | null;
  name: string;
  nodes: Node[];
  comments: StoryComment[];
}

/** Main graph then portals in story order; derive `isStartNode` rather than persisting it. */
export const selectExplorerGroups = createSelector(
  [selectNodes, selectPortals, selectStartNodeId, selectComments, selectLocale],
  (storeNodes, portals, startNodeId, comments): ExplorerGroup[] => {
    const nodes = storeNodes.map((n) =>
      n.id === startNodeId ? { ...n, data: { ...n.data, isStartNode: true } } : n,
    );
    return [
      {
        portalId: null,
        name: t("explorer.mainGraph"),
        nodes: nodes.filter((n) => !n.data.portalMembership),
        comments: comments.filter((c) => !c.portalMembership),
      },
      ...portals.map((portal) => ({
        portalId: portal.id,
        name: portal.name,
        nodes: nodes.filter((n) => n.data.portalMembership === portal.id),
        comments: comments.filter((c) => c.portalMembership === portal.id),
      })),
    ];
  },
);

const selectCustomCss = (state: RootState) => state.story.customCss;
export const selectScript = (state: RootState) => state.story.script;

export const selectScriptFunctionNames = createSelector([selectScript], (script) =>
  Array.from(new Set(getScriptFunctions(script).map((f) => f.name))),
);

export const selectProblemGroups = createSelector(
  [
    selectNodes,
    selectPaths,
    selectVariables,
    selectPortals,
    selectStartNodeId,
    selectCustomCss,
    selectScript,
    selectSounds,
    selectLocale,
  ],
  (nodes, paths, variables, portals, startNodeId, customCss, script, sounds) =>
    getStoryProblems({ nodes, paths, variables, portals, startNodeId, customCss, script, sounds }),
);

export const selectProblemCounts = createSelector([selectProblemGroups], countProblems);
