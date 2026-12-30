import { t } from "@i18n";
import { StateCreator } from "zustand";
import { Command, HistorySlice } from "./history-slice";
import { Story, StoryComment, Node, Variable, Path, Portal, Sound, StoryImage } from "@models";
import { initialStory } from "../initial";
import { getStoryJson, mapNodeImages, moveItem, normalizeStory, renameCssHook, renameTag, renameVariableReferences } from "@utils";

export interface StorySlice {
  story: Story;
  filePath: string | null;
  /** Canvas selection in the order nodes joined it; the last is the most recent. */
  selectedNodeIds: string[];
  selectedCommentIds: string[];
  activePortalId: string | null;
  /** Bumped by every `loadStory`; keys per-story editor state such as the canvas viewport. */
  loadCount: number;
  /** Last saved/loaded serialized story; empty after recovery so it remains unsaved. */
  _savedStoryJson: string;

  loadStory: (story: Story, filePath?: string | null) => void;
  /** Loads a recovery copy like `loadStory`, but as unsaved, since its changes never reached a file. */
  restoreStory: (story: Story, filePath: string | null) => void;
  setFilePath: (filePath: string | null) => void;
  /** Records `story` as what's on disk, once a save has written it. */
  markSaved: (story: Story) => void;

  addNode: (node: Node) => void;
  deleteNode: (id: string) => void;
  updateNode: (id: string, data: Partial<Node>, name?: string, mergeKey?: unknown) => void;

  selectNode: (id: string) => void;
  setSelectedNodes: (ids: string[]) => void;
  setSelection: (nodeIds: string[], commentIds: string[]) => void;
  toggleNodeSelection: (id: string) => void;
  selectComment: (id: string) => void;
  toggleCommentSelection: (id: string) => void;
  deselect: (ids: string[]) => void;
  clearSelectedNode: () => void;
  markNodeAsStart: (id: string) => void;
  /** Marking deletes the node's outgoing paths, in the same undo step. */
  setEndNode: (id: string, isEndNode: boolean) => void;
  /** Marking moves the portal's entry here from any other node. */
  setPortalEntry: (id: string, isPortalEntry: boolean) => void;
  /** Marking deletes the node's outgoing paths, in the same undo step. */
  setPortalExit: (id: string, isPortalExit: boolean) => void;
  /** Changing an anchor renames it in custom CSS too, in the same undo step. */
  setAnchor: (id: string, anchor: string | undefined) => void;
  /** Renames a tag on every node, in prose and in custom CSS, as one undo step. */
  renameTag: (from: string, to: string) => void;

  addComment: (comment: StoryComment) => void;
  deleteComment: (id: string) => void;
  updateComment: (id: string, data: Partial<StoryComment>, name?: string) => void;

  addPath: (path: Path) => void;
  deletePath: (id: string) => void;
  updatePath: (id: string, data: Partial<Path>, name?: string) => void;
  reorderNodePaths: (nodeId: string, orderedPathIds: string[]) => void;

  updateStory: (data: Partial<Story>, name?: string) => void;
  /** Changing models clears story and node thresholds because similarity scales differ. */
  setMeaningModel: (meaningModel: string | undefined) => void;

  addPortal: (portal: Portal) => void;
  /** Deletes the portal's nodes, their paths and its comments too; portal refs that call it stay. */
  deletePortal: (id: string) => void;
  updatePortal: (id: string, data: Partial<Portal>, name?: string, mergeKey?: unknown) => void;
  setActivePortalId: (id: string | null) => void;
  reorderPortals: (from: number, to: number) => void;

  addVariable: (variable: Variable) => void;
  deleteVariable: (id: string) => void;
  updateVariable: (id: string, data: Partial<Variable>, name?: string) => void;
  reorderVariables: (from: number, to: number) => void;

  addImage: (image: StoryImage) => void;
  /** Removes it from nodes and as the story's icon too, in the same undo step. */
  deleteImage: (id: string) => void;
  updateImage: (id: string, data: Partial<StoryImage>) => void;
  reorderImages: (from: number, to: number) => void;

  addSound: (sound: Sound) => void;
  /** Actions that play it stay. */
  deleteSound: (id: string) => void;
  updateSound: (id: string, data: Partial<Sound>, name?: string) => void;
  reorderSounds: (from: number, to: number) => void;
}

/** Omit empty comments so adding then deleting one restores the original serialized story. */
const withComments = (story: Story, comments: StoryComment[]): Story => {
  const next = { ...story, comments };
  if (comments.length === 0) delete next.comments;
  return next;
};

const withImages = (story: Story, images: StoryImage[] | undefined): Story => {
  const next = { ...story, images };
  if (!images?.length) delete next.images;
  return next;
};

/** Omit an empty list so adding then deleting a sound restores the original serialized story. */
const withSounds = (story: Story, sounds: Sound[] | undefined): Story => {
  const next = { ...story, sounds };
  if (!sounds?.length) delete next.sounds;
  return next;
};

export const createStorySlice: StateCreator<
  StorySlice & HistorySlice,
  [],
  [],
  StorySlice
> = (set, get): StorySlice => ({
  story: initialStory,
  filePath: null,
  selectedNodeIds: [],
  selectedCommentIds: [],
  activePortalId: null,
  loadCount: 0,
  _savedStoryJson: JSON.stringify(initialStory),

  loadStory: (story, filePath = null) => {
    get().clearHistory();
    const normalized = normalizeStory(story);
    set((state) => ({
      story: normalized,
      _savedStoryJson: getStoryJson(normalized),
      filePath,
      selectedNodeIds: [],
      selectedCommentIds: [],
      activePortalId: null,
      loadCount: state.loadCount + 1,
    }));
  },

  restoreStory: (story, filePath) => {
    get().loadStory(story, filePath);
    set(() => ({ _savedStoryJson: "" }));
  },

  setFilePath: (filePath) => {
    set(() => ({ filePath }));
  },

  markSaved: (story) => {
    set(() => ({ _savedStoryJson: getStoryJson(story) }));
  },

  addNode: (node) => {
    const command: Command = {
      name: t("undo.addNode"),
      execute: () => {
        set((state) => ({
          story: {
            ...state.story,
            nodes: [...state.story.nodes, node],
          },
        }));
      },
      undo: () => {
        set((state) => ({
          story: {
            ...state.story,
            nodes: state.story.nodes.filter((n) => n.id !== node.id),
          },
          selectedNodeIds: state.selectedNodeIds.filter((id) => id !== node.id),
        }));
      },
    };
    get().executeCommand(command);
  },

  deleteNode: (id) => {
    let previousNodes: Node[];
    get().executeCommand({
      name: t("undo.deleteNode"),
      execute: () =>
        set((state) => {
          previousNodes = state.story.nodes;
          return {
            story: { ...state.story, nodes: previousNodes.filter((n) => n.id !== id) },
            selectedNodeIds: state.selectedNodeIds.filter((n) => n !== id),
          };
        }),
      undo: () => set((state) => ({ story: { ...state.story, nodes: previousNodes } })),
    });
  },

  updateNode: (id, data, name = t("undo.updateNode"), mergeKey) => {
    const previousNode = get().story.nodes.find((n) => n.id === id);
    const command: Command = {
      name,
      mergeKey,
      execute: () => {
        set((state) => ({
          story: {
            ...state.story,
            nodes: state.story.nodes.map((n) =>
              n.id === id ? { ...previousNode, ...data } : n,
            ),
          },
        }));
      },
      undo: () => {
        set((state) => ({
          story: {
            ...state.story,
            nodes: state.story.nodes.map((n) =>
              n.id === id ? previousNode : n,
            ),
          },
        }));
      },
    };
    get().executeCommand(command);
  },

  selectNode: (id) => {
    set(() => ({ selectedNodeIds: [id], selectedCommentIds: [] }));
  },

  setSelectedNodes: (ids) => {
    set(() => ({ selectedNodeIds: [...new Set(ids)], selectedCommentIds: [] }));
  },

  setSelection: (nodeIds, commentIds) => {
    set(() => ({
      selectedNodeIds: [...new Set(nodeIds)],
      selectedCommentIds: [...new Set(commentIds)],
    }));
  },

  selectComment: (id) => {
    set(() => ({ selectedNodeIds: [], selectedCommentIds: [id] }));
  },

  toggleCommentSelection: (id) => {
    set((state) => ({
      selectedCommentIds: state.selectedCommentIds.includes(id)
        ? state.selectedCommentIds.filter((s) => s !== id)
        : [...state.selectedCommentIds, id],
    }));
  },

  deselect: (ids) => {
    const removed = new Set(ids);
    const { selectedNodeIds, selectedCommentIds } = get();
    if (![...selectedNodeIds, ...selectedCommentIds].some((id) => removed.has(id))) return;
    set(() => ({
      selectedNodeIds: selectedNodeIds.filter((id) => !removed.has(id)),
      selectedCommentIds: selectedCommentIds.filter((id) => !removed.has(id)),
    }));
  },

  toggleNodeSelection: (id) => {
    set((state) => ({
      selectedNodeIds: state.selectedNodeIds.includes(id)
        ? state.selectedNodeIds.filter((s) => s !== id)
        : [...state.selectedNodeIds, id],
    }));
  },

  clearSelectedNode: () => {
    set(() => ({ selectedNodeIds: [], selectedCommentIds: [] }));
  },

  markNodeAsStart: (id) => {
    const previousId = get().story.startNodeId;
    const command: Command = {
      name: t("undo.markAsStart"),
      execute: () => {
        set((state) => ({
          story: {
            ...state.story,
            startNodeId: id,
          },
        }));
      },
      undo: () => {
        set((state) => ({
          story: {
            ...state.story,
            startNodeId: previousId,
          },
        }));
      },
    };
    get().executeCommand(command);
  },

  setEndNode: (id, isEndNode) => {
    const { story, beginBatch, commitBatch, updateNode, deletePath } = get();
    const node = story.nodes.find((n) => n.id === id);
    const name = isEndNode ? t("undo.markAsEnd") : t("undo.unmarkAsEnd");
    beginBatch(name);
    updateNode(id, { data: { ...node.data, isEndNode } }, name);
    if (isEndNode)
      story.paths.filter((p) => p.source === id).forEach((p) => deletePath(p.id));
    commitBatch();
  },

  setPortalEntry: (id, isPortalEntry) => {
    const { story, beginBatch, commitBatch, updateNode } = get();
    const node = story.nodes.find((n) => n.id === id);
    const name = isPortalEntry ? t("undo.markAsPortalEntry") : t("undo.unmarkAsPortalEntry");
    beginBatch(name);
    if (isPortalEntry)
      story.nodes
        .filter(
          (n) =>
            n.id !== id &&
            n.data.isPortalEntry &&
            n.data.portalMembership === node.data.portalMembership,
        )
        .forEach((n) => updateNode(n.id, { data: { ...n.data, isPortalEntry: false } }));
    updateNode(id, { data: { ...node.data, isPortalEntry } }, name);
    commitBatch();
  },

  setAnchor: (id, anchor) => {
    const { story, beginBatch, commitBatch, updateNode, updateStory } = get();
    const node = story.nodes.find((n) => n.id === id);
    if (!node) return;
    const name = t("undo.setAnchor");
    const previous = node.data.anchor;
    beginBatch(name);
    updateNode(id, { data: { ...node.data, anchor } }, name);
    if (previous && anchor && previous !== anchor && story.customCss) {
      const customCss = renameCssHook(story.customCss, ["anchor"], previous, anchor);
      if (customCss !== story.customCss) updateStory({ customCss }, name);
    }
    commitBatch();
  },

  renameTag: (from, to) => {
    if (from === to) return;
    let previousStory: Story;
    get().executeCommand({
      name: t("undo.renameTag"),
      execute: () =>
        set((state) => {
          previousStory = state.story;
          return { story: { ...state.story, ...renameTag(state.story, from, to) } };
        }),
      undo: () =>
        set((state) => ({
          story: {
            ...state.story,
            nodes: previousStory.nodes,
            ...(previousStory.customCss !== undefined && { customCss: previousStory.customCss }),
          },
        })),
    });
  },

  setPortalExit: (id, isPortalExit) => {
    const { story, beginBatch, commitBatch, updateNode, deletePath } = get();
    const node = story.nodes.find((n) => n.id === id);
    const name = isPortalExit ? t("undo.markAsPortalExit") : t("undo.unmarkAsPortalExit");
    beginBatch(name);
    updateNode(id, { data: { ...node.data, isPortalExit } }, name);
    if (isPortalExit)
      story.paths.filter((p) => p.source === id).forEach((p) => deletePath(p.id));
    commitBatch();
  },

  addComment: (comment) => {
    let previous: StoryComment[] | undefined;
    get().executeCommand({
      name: t("undo.addComment"),
      execute: () =>
        set((state) => {
          previous = state.story.comments;
          return { story: { ...state.story, comments: [...(previous ?? []), comment] } };
        }),
      undo: () =>
        set((state) => ({
          story: { ...state.story, comments: previous },
          selectedCommentIds: state.selectedCommentIds.filter((id) => id !== comment.id),
        })),
    });
  },

  deleteComment: (id) => {
    let previous: Story;
    get().executeCommand({
      name: t("undo.deleteComment"),
      execute: () =>
        set((state) => {
          previous = state.story;
          return {
            story: withComments(state.story, (previous.comments ?? []).filter((c) => c.id !== id)),
            selectedCommentIds: state.selectedCommentIds.filter((c) => c !== id),
          };
        }),
      undo: () => set({ story: previous }),
    });
  },

  updateComment: (id, data, name = t("undo.updateComment")) => {
    let previous: StoryComment[] | undefined;
    get().executeCommand({
      name,
      execute: () =>
        set((state) => {
          previous = state.story.comments;
          return {
            story: {
              ...state.story,
              comments: (previous ?? []).map((c) => (c.id === id ? { ...c, ...data } : c)),
            },
          };
        }),
      undo: () => set((state) => ({ story: { ...state.story, comments: previous } })),
    });
  },

  addPath: (path) => {
    const command: Command = {
      name: t("undo.addPath"),
      execute: () => {
        set((state) => ({
          story: {
            ...state.story,
            paths: [...state.story.paths, path],
          },
        }));
      },
      undo: () => {
        set((state) => ({
          story: {
            ...state.story,
            paths: state.story.paths.filter((p) => p.id !== path.id),
          },
        }));
      },
    };
    get().executeCommand(command);
  },

  deletePath: (id) => {
    let previousPaths: Path[];
    get().executeCommand({
      name: t("undo.deletePath"),
      execute: () =>
        set((state) => {
          previousPaths = state.story.paths;
          return { story: { ...state.story, paths: previousPaths.filter((p) => p.id !== id) } };
        }),
      undo: () => set((state) => ({ story: { ...state.story, paths: previousPaths } })),
    });
  },

  updatePath: (id, data, name = t("undo.updatePath")) => {
    const previousPath = get().story.paths.find((p) => p.id === id);
    const command: Command = {
      name,
      execute: () => {
        set((state) => ({
          story: {
            ...state.story,
            paths: state.story.paths.map((p) =>
              p.id === id ? ({ ...previousPath, ...data } as Path) : p,
            ),
          },
        }));
      },
      undo: () => {
        set((state) => ({
          story: {
            ...state.story,
            paths: state.story.paths.map((p) =>
              p.id === id ? previousPath : p,
            ),
          },
        }));
      },
    };
    get().executeCommand(command);
  },

  reorderNodePaths: (nodeId, orderedPathIds) => {
    const previousPaths = get().story.paths;
    const idSet = new Set(orderedPathIds);
    const pathById = new Map(
      previousPaths.filter((p) => idSet.has(p.id)).map((p) => [p.id, p]),
    );
    let reorderIdx = 0;
    const newPaths = previousPaths.map((p) =>
      idSet.has(p.id) ? pathById.get(orderedPathIds[reorderIdx++])! : p,
    );
    const command: Command = {
      name: t("undo.reorderPaths"),
      execute: () => {
        set((state) => ({ story: { ...state.story, paths: newPaths } }));
      },
      undo: () => {
        set((state) => ({ story: { ...state.story, paths: previousPaths } }));
      },
    };
    get().executeCommand(command);
  },

  updateStory: (data, name = t("undo.updateStory")) => {
    const previousStory = get().story;
    const command: Command = {
      name,
      execute: () => {
        set((state) => ({
          story: { ...state.story, ...data },
        }));
      },
      undo: () => {
        set(() => ({ story: previousStory }));
      },
    };
    get().executeCommand(command);
  },

  setMeaningModel: (meaningModel) => {
    let previous: Story;
    const command: Command = {
      name: t("undo.setMeaningModel"),
      execute: () => {
        previous = get().story;
        const { meaningThreshold: _story, ...rest } = previous;
        const nodes = previous.nodes.map((node) => {
          if (node.data.pathOptions?.meaningThreshold === undefined) return node;
          const { meaningThreshold: _node, ...pathOptions } = node.data.pathOptions;
          return { ...node, data: { ...node.data, pathOptions } };
        });
        const story: Story = { ...rest, nodes };
        if (meaningModel === undefined) delete story.meaningModel;
        else story.meaningModel = meaningModel;
        set({ story });
      },
      undo: () => {
        set({ story: previous });
      },
    };
    get().executeCommand(command);
  },

  addPortal: (portal) => {
    const command: Command = {
      name: t("undo.addPortal"),
      execute: () => {
        set((state) => ({
          story: {
            ...state.story,
            portals: [...(state.story.portals ?? []), portal],
          },
        }));
      },
      undo: () => {
        set((state) => ({
          story: {
            ...state.story,
            portals: (state.story.portals ?? []).filter(
              (p) => p.id !== portal.id,
            ),
          },
          activePortalId: state.activePortalId === portal.id ? null : state.activePortalId,
        }));
      },
    };
    get().executeCommand(command);
  },

  deletePortal: (id) => {
    let previous: Story;
    get().executeCommand({
      name: t("undo.deletePortal"),
      execute: () =>
        set((state) => {
          previous = state.story;
          const { nodes, paths, portals, comments } = previous;
          const removedComments = new Set(
            (comments ?? []).filter((c) => c.portalMembership === id).map((c) => c.id),
          );
          const removed = new Set(
            nodes.filter((n) => n.data.portalMembership === id).map((n) => n.id),
          );
          const story = {
            ...state.story,
            nodes: nodes.filter((n) => !removed.has(n.id)),
            paths: paths.filter((p) => !removed.has(p.source) && !removed.has(p.target)),
            portals: (portals ?? []).filter((p) => p.id !== id),
          };
          return {
            story:
              removedComments.size > 0
                ? withComments(story, comments.filter((c) => !removedComments.has(c.id)))
                : story,
            selectedNodeIds: state.selectedNodeIds.filter((n) => !removed.has(n)),
            selectedCommentIds: state.selectedCommentIds.filter((c) => !removedComments.has(c)),
            activePortalId: state.activePortalId === id ? null : state.activePortalId,
          };
        }),
      undo: () => set({ story: previous }),
    });
  },

  updatePortal: (id, data, name = t("undo.updatePortal"), mergeKey) => {
    const previousPortal = (get().story.portals ?? []).find((p) => p.id === id);
    const command: Command = {
      name,
      mergeKey,
      execute: () => {
        set((state) => ({
          story: {
            ...state.story,
            portals: (state.story.portals ?? []).map((p) =>
              p.id === id ? { ...previousPortal, ...data } : p,
            ),
          },
        }));
      },
      undo: () => {
        set((state) => ({
          story: {
            ...state.story,
            portals: (state.story.portals ?? []).map((p) =>
              p.id === id ? previousPortal : p,
            ),
          },
        }));
      },
    };
    get().executeCommand(command);
  },

  setActivePortalId: (id) => {
    set((state) =>
      state.activePortalId === id
        ? {}
        : { activePortalId: id, selectedNodeIds: [], selectedCommentIds: [] },
    );
  },

  reorderPortals: (from, to) => {
    const previousPortals = get().story.portals ?? [];
    const portals = moveItem(previousPortals, from, to);
    get().executeCommand({
      name: t("undo.reorderPortals"),
      execute: () => set((state) => ({ story: { ...state.story, portals } })),
      undo: () =>
        set((state) => ({
          story: { ...state.story, portals: previousPortals },
        })),
    });
  },

  addVariable: (variable) => {
    const command: Command = {
      name: t("undo.addVariable"),
      execute: () => {
        set((state) => ({
          story: {
            ...state.story,
            variables: [variable, ...state.story.variables],
          },
        }));
      },
      undo: () => {
        set((state) => ({
          story: {
            ...state.story,
            variables: state.story.variables.filter(
              (v) => v.id !== variable.id,
            ),
          },
        }));
      },
    };
    get().executeCommand(command);
  },

  deleteVariable: (id) => {
    let previousVariables: Variable[];
    get().executeCommand({
      name: t("undo.deleteVariable"),
      execute: () =>
        set((state) => {
          previousVariables = state.story.variables;
          return {
            story: { ...state.story, variables: previousVariables.filter((v) => v.id !== id) },
          };
        }),
      undo: () => set((state) => ({ story: { ...state.story, variables: previousVariables } })),
    });
  },

  updateVariable: (id, data, name = t("undo.updateVariable")) => {
    const previousVariable = get().story.variables.find((v) => v.id === id);
    let previousStory: Story;
    const command: Command = {
      name,
      execute: () => {
        set((state) => {
          previousStory = state.story;
          const references =
            data.name !== undefined ? renameVariableReferences(state.story, id, data.name) : {};
          return {
            story: {
              ...state.story,
              ...references,
              variables: state.story.variables.map((v) =>
                v.id === id ? ({ ...previousVariable, ...data } as Variable) : v,
              ),
            },
          };
        });
      },
      undo: () => {
        set((state) => ({
          story: {
            ...state.story,
            nodes: previousStory.nodes,
            paths: previousStory.paths,
            ...(previousStory.customCss !== undefined && { customCss: previousStory.customCss }),
            variables: state.story.variables.map((v) =>
              v.id === id ? { ...previousVariable } : v,
            ),
          },
        }));
      },
    };
    get().executeCommand(command);
  },

  reorderVariables: (from, to) => {
    const previousVariables = get().story.variables;
    const variables = moveItem(previousVariables, from, to);
    get().executeCommand({
      name: t("undo.reorderVariables"),
      execute: () => set((state) => ({ story: { ...state.story, variables } })),
      undo: () =>
        set((state) => ({
          story: { ...state.story, variables: previousVariables },
        })),
    });
  },

  addImage: (image) => {
    let previous: StoryImage[] | undefined;
    get().executeCommand({
      name: t("undo.addImage"),
      execute: () =>
        set((state) => {
          previous = state.story.images;
          return { story: withImages(state.story, [...(previous ?? []), image]) };
        }),
      undo: () => set((state) => ({ story: withImages(state.story, previous) })),
    });
  },

  deleteImage: (id) => {
    let previous: Story;
    get().executeCommand({
      name: t("undo.deleteImage"),
      part: "images",
      execute: () =>
        set((state) => {
          previous = state.story;
          const nodes = mapNodeImages(previous.nodes, (element) => (element.image === id ? null : element));
          const story = withImages({ ...previous, nodes }, previous.images?.filter((image) => image.id !== id));
          if (story.icon === id) delete story.icon;
          return { story };
        }),
      undo: () => set({ story: previous }),
    });
  },

  updateImage: (id, data) => {
    let previous: StoryImage[] | undefined;
    get().executeCommand({
      name: t("undo.updateImage"),
      execute: () =>
        set((state) => {
          previous = state.story.images;
          return { story: withImages(state.story, previous?.map((i) => (i.id === id ? { ...i, ...data } : i))) };
        }),
      undo: () => set((state) => ({ story: withImages(state.story, previous) })),
    });
  },

  reorderImages: (from, to) => {
    const previous = get().story.images;
    const images = moveItem(previous ?? [], from, to);
    get().executeCommand({
      name: t("undo.reorderImages"),
      execute: () => set((state) => ({ story: withImages(state.story, images) })),
      undo: () => set((state) => ({ story: withImages(state.story, previous) })),
    });
  },

  addSound: (sound) => {
    let previous: Sound[] | undefined;
    get().executeCommand({
      name: t("undo.addSound"),
      execute: () =>
        set((state) => {
          previous = state.story.sounds;
          return { story: withSounds(state.story, [...(previous ?? []), sound]) };
        }),
      undo: () => set((state) => ({ story: withSounds(state.story, previous) })),
    });
  },

  deleteSound: (id) => {
    let previous: Story;
    get().executeCommand({
      name: t("undo.deleteSound"),
      execute: () =>
        set((state) => {
          previous = state.story;
          return { story: withSounds(state.story, previous.sounds?.filter((s) => s.id !== id)) };
        }),
      undo: () => set({ story: previous }),
    });
  },

  updateSound: (id, data, name = t("undo.updateSound")) => {
    let previous: Sound[] | undefined;
    get().executeCommand({
      name,
      execute: () =>
        set((state) => {
          previous = state.story.sounds;
          return { story: withSounds(state.story, previous?.map((s) => (s.id === id ? { ...s, ...data } : s))) };
        }),
      undo: () => set((state) => ({ story: withSounds(state.story, previous) })),
    });
  },

  reorderSounds: (from, to) => {
    const previous = get().story.sounds;
    const sounds = moveItem(previous ?? [], from, to);
    get().executeCommand({
      name: t("undo.reorderSounds"),
      execute: () => set((state) => ({ story: withSounds(state.story, sounds) })),
      undo: () => set((state) => ({ story: withSounds(state.story, previous) })),
    });
  },
});
