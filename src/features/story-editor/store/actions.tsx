import { RootState } from "@store";

export const doAddNode = (state: RootState) => state.addNode;
export const doUpdateNode = (state: RootState) => state.updateNode;
export const doDeleteNode = (state: RootState) => state.deleteNode;
export const doSelectNode = (state: RootState) => state.selectNode;
export const doSetSelectedNodes = (state: RootState) => state.setSelectedNodes;
export const doToggleNodeSelection = (state: RootState) =>
  state.toggleNodeSelection;
export const doSetSelection = (state: RootState) => state.setSelection;
export const doSelectComment = (state: RootState) => state.selectComment;
export const doToggleCommentSelection = (state: RootState) => state.toggleCommentSelection;
export const doDeselect = (state: RootState) => state.deselect;

export const doClearSelectedNode = (state: RootState) =>
  state.clearSelectedNode;
export const doMarkNodeAsStart = (state: RootState) => state.markNodeAsStart;
export const doSetEndNode = (state: RootState) => state.setEndNode;
export const doSetPortalEntry = (state: RootState) => state.setPortalEntry;
export const doSetPortalExit = (state: RootState) => state.setPortalExit;
export const doSetAnchor = (state: RootState) => state.setAnchor;
export const doRenameTag = (state: RootState) => state.renameTag;

export const doAddComment = (state: RootState) => state.addComment;
export const doUpdateComment = (state: RootState) => state.updateComment;
export const doDeleteComment = (state: RootState) => state.deleteComment;

export const doAddPath = (state: RootState) => state.addPath;
export const doUpdatePath = (state: RootState) => state.updatePath;
export const doDeletePath = (state: RootState) => state.deletePath;
export const doReorderNodePaths = (state: RootState) => state.reorderNodePaths;

export const doUpdateStory = (state: RootState) => state.updateStory;
export const doSetMeaningModel = (state: RootState) => state.setMeaningModel;

export const doAddVariable = (state: RootState) => state.addVariable;
export const doUpdateVariable = (state: RootState) => state.updateVariable;
export const doDeleteVariable = (state: RootState) => state.deleteVariable;
export const doReorderVariables = (state: RootState) => state.reorderVariables;

export const doAddImage = (state: RootState) => state.addImage;
export const doUpdateImage = (state: RootState) => state.updateImage;
export const doDeleteImage = (state: RootState) => state.deleteImage;
export const doReorderImages = (state: RootState) => state.reorderImages;
export const doAddSound = (state: RootState) => state.addSound;
export const doUpdateSound = (state: RootState) => state.updateSound;
export const doDeleteSound = (state: RootState) => state.deleteSound;
export const doReorderSounds = (state: RootState) => state.reorderSounds;

export const doAddPortal = (state: RootState) => state.addPortal;
export const doUpdatePortal = (state: RootState) => state.updatePortal;
export const doDeletePortal = (state: RootState) => state.deletePortal;
export const doReorderPortals = (state: RootState) => state.reorderPortals;
export const doSetActivePortalId = (state: RootState) => state.setActivePortalId;

export const doUndo = (state: RootState) => state.undo;
export const doRedo = (state: RootState) => state.redo;
export const doDropMerged = (state: RootState) => state.dropMerged;

export const doBeginBatch = (state: RootState) => state.beginBatch;
export const doCommitBatch = (state: RootState) => state.commitBatch;
