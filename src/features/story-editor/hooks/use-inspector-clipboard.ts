import { t } from "@i18n";
import { useEffect, useMemo, useState } from "react";
import { ActionGroup, Node, Path } from "@models";
import { selectSetLayout, useStore } from "@store";
import { ActionContext, getNodeChoices, getPastablePaths, pasteActions, pastePaths } from "@utils";
import { selectClipboardSource, selectInspectorClipboard } from "@features/story-editor/store";

const COPIED_MS = 1500;

export const useInspectorClipboard = () => {
  const clipboard = useStore(selectInspectorClipboard);

  return useMemo(() => {
    const state = () => useStore.getState();
    const copied = (node: Node) => ({ choices: getNodeChoices(node.data), source: selectClipboardSource(state()) });
    const findNode = (id: string) => state().story.nodes.find((n) => n.id === id);

    return {
      copiedContext: clipboard?.kind === "actions" ? clipboard.context : null,

      canPastePaths: (node: Node) =>
        clipboard?.kind === "paths" && getPastablePaths(clipboard.paths, node, state().story.nodes).length > 0,

      copyPaths: (node: Node, paths: Path[]) =>
        state().setLayout({ inspectorClipboard: { ...copied(node), kind: "paths", paths } }),

      copyActions: (node: Node, context: ActionContext, groups: ActionGroup[]) =>
        state().setLayout({ inspectorClipboard: { ...copied(node), kind: "actions", context, groups } }),

      pastePaths: (nodeId: string) => {
        const node = findNode(nodeId);
        if (!node || clipboard?.kind !== "paths") return;
        const s = state();
        const pastable = getPastablePaths(clipboard.paths, node, s.story.nodes);
        if (!pastable.length) return;
        const outgoing = s.story.paths.filter((p) => p.source === nodeId);
        const { data, paths, order, addedChoices } = pastePaths(pastable, clipboard.choices, node, outgoing);
        s.beginBatch(t("undo.paste"));
        if (addedChoices.length) s.updateNode(nodeId, { data });
        paths.forEach((p) => s.addPath(p));
        s.reorderNodePaths(nodeId, order);
        s.commitBatch();
        s.setLayout({ pastedIds: [...paths, ...addedChoices].map(({ id }) => id) });
      },

      pasteActions: (nodeId: string, context: ActionContext) => {
        const node = findNode(nodeId);
        if (!node || clipboard?.kind !== "actions") return;
        const { data, groups, addedChoices } = pasteActions(clipboard.groups, clipboard.choices, node, context);
        state().updateNode(nodeId, { data }, t("undo.paste"));
        state().setLayout({ pastedIds: [...groups, ...addedChoices].map(({ id }) => id) });
      },
    };
  }, [clipboard]);
};

export const useCopiedIds = () => {
  const [copiedIds, setCopiedIds] = useState<string[]>([]);
  useEffect(() => {
    if (!copiedIds.length) return undefined;
    const timer = setTimeout(() => setCopiedIds([]), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copiedIds]);
  return [copiedIds, setCopiedIds] as const;
};

export const useClearPastedIds = () => {
  const hasPasted = useStore((s) => s.layout.pastedIds.length > 0);
  const setLayout = useStore(selectSetLayout);
  useEffect(() => {
    if (!hasPasted) return undefined;
    const clear = () => setLayout({ pastedIds: [] });
    document.addEventListener("pointerdown", clear, true);
    return () => document.removeEventListener("pointerdown", clear, true);
  }, [hasPasted, setLayout]);
};
