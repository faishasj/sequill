import { hasPseudoLocale } from "@i18n";
import { useMemo } from "react";
import {
  ColorModeSetting,
  InspectorTab,
  isRunVisible,
  selectLayout,
  selectRequestRun,
  selectSetLayout,
  selectUserData,
  SidebarView,
  useStore,
} from "@store";
import {
  selectActivePortalId,
  selectPortals,
  selectSelectedNode,
} from "@features/story-editor/store/selectors";
import { doSetActivePortalId } from "@features/story-editor/store/actions";
import { hasProperties, isContentless, isPathless } from "@utils";
import { canvasCentre, useAddNode } from "@features/story-editor/hooks/use-add-node";
import { useAddComment } from "@features/story-editor/hooks/use-add-comment";
import { useToggleComments } from "@features/story-editor/hooks/use-toggle-comments";
import { useCanvasZoom } from "@features/story-editor/hooks/use-canvas-zoom";
import { useSelectionActions } from "@features/story-editor/hooks/use-selection-actions";
import { useStoryUndo } from "@features/story-editor/hooks/use-story-undo";
import { COMMAND_SPECS, CommandId, CommandSpec } from "./command-specs";
import { IS_WEB } from "../../platform";

export interface Command extends CommandSpec {
  id: CommandId;
  run: () => void;
  /** Disabled commands are hidden from the palette and ignore their shortcut. */
  enabled: boolean;
}

export interface FileHandlers {
  handleNew: () => void;
  handleOpen: () => void;
  handleSave: () => void;
  handleSaveAs: () => void;
  handleDownload: () => void;
}

export const useCommands = (files: FileHandlers): Command[] => {
  const layout = useStore(selectLayout);
  const setLayout = useStore(selectSetLayout);
  const requestRun = useStore(selectRequestRun);
  const userData = useStore(selectUserData);
  const setUserData = useStore((state) => state.setUserData);
  const selectedNode = useStore(selectSelectedNode);
  const activePortalId = useStore(selectActivePortalId);
  const portals = useStore(selectPortals);
  const setActivePortalId = useStore(doSetActivePortalId);
  const { undo, redo } = useStoryUndo();
  const zoom = useCanvasZoom();
  const addNodeAt = useAddNode();
  const addCommentAt = useAddComment();
  const toggleComments = useToggleComments();
  const selection = useSelectionActions();

  return useMemo(() => {
    const showView = (view: SidebarView) => () =>
      setLayout({ sidebarView: view });
    const showInspectorTab = (tab: InspectorTab) => () =>
      setLayout({ inspectorTab: tab });
    const setColorMode = (colorMode: ColorModeSetting) => () => {
      setUserData({ colorMode });
      window.menuAPI.saveUserData({ ...userData, colorMode });
    };
    const node = selectedNode?.data;

    const actions: Record<CommandId, { run: () => void; enabled?: boolean }> = {
      "palette.open": { run: () => setLayout({ paletteOpen: true }) },
      "run.start": { run: requestRun },
      "run.restart": {
        run: () => setLayout({ runRequest: layout.runRequest + 1 }),
        enabled: isRunVisible(layout),
      },
      "run.popOut": {
        run: () => setLayout({ runPoppedOut: true, panelOpen: false }),
        enabled: !layout.runPoppedOut,
      },
      "run.dock": {
        run: () => setLayout({ runPoppedOut: false, panelOpen: true, panelTab: "run" }),
        enabled: layout.runPoppedOut,
      },
      "panel.toggle": { run: () => setLayout({ panelOpen: !layout.panelOpen }) },
      "panel.run": { run: () => setLayout({ panelOpen: true, panelTab: "run" }) },
      "panel.problems": { run: () => setLayout({ panelOpen: true, panelTab: "problems" }) },
      "sidebar.toggle": {
        run: () => setLayout({ sidebarView: layout.sidebarView ? null : "explorer" }),
      },
      "view.explorer": { run: showView("explorer") },
      "view.assets": { run: showView("assets") },
      "view.settings": { run: showView("settings") },
      "view.export": { run: showView("export") },
      "inspector.content": {
        run: showInspectorTab("content"),
        enabled: !!node && !isContentless(node),
      },
      "inspector.paths": { run: showInspectorTab("paths"), enabled: !!node && !isPathless(node) },
      "inspector.actions": { run: showInspectorTab("actions"), enabled: !!node },
      "inspector.properties": {
        run: showInspectorTab("properties"),
        enabled: !!node && hasProperties(node, portals),
      },
      "node.add": { run: () => addNodeAt("node", canvasCentre()) },
      "node.addFork": { run: () => addNodeAt("fork", canvasCentre()) },
      "comment.add": { run: () => addCommentAt(canvasCentre()) },
      "comment.toggleHidden": { run: toggleComments },
      "node.moveToPortal": {
        run: selection.openMoveToPortal,
        enabled: selection.count > 0,
      },
      "edit.selectAll": { run: selection.selectAll },
      "edit.duplicate": { run: selection.duplicate, enabled: selection.count > 0 },
      "arrange.alignLeft": { run: () => selection.align("left"), enabled: selection.count > 1 },
      "arrange.alignCentre": { run: () => selection.align("centre"), enabled: selection.count > 1 },
      "arrange.alignRight": { run: () => selection.align("right"), enabled: selection.count > 1 },
      "arrange.alignTop": { run: () => selection.align("top"), enabled: selection.count > 1 },
      "arrange.alignMiddle": { run: () => selection.align("middle"), enabled: selection.count > 1 },
      "arrange.alignBottom": { run: () => selection.align("bottom"), enabled: selection.count > 1 },
      "arrange.distributeHorizontal": {
        run: () => selection.distribute("horizontal"),
        enabled: selection.count > 2,
      },
      "arrange.distributeVertical": {
        run: () => selection.distribute("vertical"),
        enabled: selection.count > 2,
      },
      "arrange.autoLayout": { run: selection.autoLayout },
      "graph.zoomIn": { run: zoom.zoomIn },
      "graph.zoomOut": { run: zoom.zoomOut },
      "graph.fit": { run: zoom.fit },
      "graph.mainGraph": { run: () => setActivePortalId(null), enabled: !!activePortalId },
      "file.new": { run: files.handleNew },
      "file.open": { run: files.handleOpen },
      "file.save": { run: files.handleSave },
      "file.saveAs": { run: files.handleSaveAs },
      "file.download": { run: files.handleDownload, enabled: IS_WEB },
      "edit.undo": { run: undo },
      "edit.redo": { run: redo },
      "app.settings": { run: () => setLayout({ settingsOpen: true }) },
      "appearance.system": { run: setColorMode("system"), enabled: userData.colorMode !== "system" },
      "appearance.dark": { run: setColorMode("dark"), enabled: userData.colorMode !== "dark" },
      "appearance.light": { run: setColorMode("light"), enabled: userData.colorMode !== "light" },
      "appearance.contrast": {
        run: setColorMode("high-contrast"),
        enabled: userData.colorMode !== "high-contrast",
      },
      "dev.pseudoLocale": {
        run: () => setLayout({ pseudoLocale: !layout.pseudoLocale }),
        enabled: hasPseudoLocale(),
      },
    };

    return (Object.keys(COMMAND_SPECS) as CommandId[]).map((id) => ({
      id,
      ...COMMAND_SPECS[id],
      run: actions[id].run,
      enabled: actions[id].enabled ?? true,
    }));
  }, [
    layout,
    setLayout,
    requestRun,
    userData,
    setUserData,
    selectedNode,
    activePortalId,
    portals,
    setActivePortalId,
    undo,
    redo,
    zoom,
    addNodeAt,
    addCommentAt,
    toggleComments,
    selection,
    files,
  ]);
};
