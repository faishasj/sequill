import { useTranslation } from "react-i18next";
import { useCallback, useEffect, useMemo } from "react";
import { Box } from "@mui/material";
import { ReactFlowProvider } from "@xyflow/react";

import { ResizeHandle, StatusBar } from "@ui";
import { selectLayout, selectSetLayout, useStore } from "@store";
import { selectLoadCount, selectSelectedNodeId } from "@features/story-editor/store/selectors";
import { doRedo, doUndo } from "@features/story-editor/store/actions";
import { useStoryFileHandlers } from "../../hooks/use-story-file-handlers";
import { ActivityBar } from "../activity-bar/activity-bar.component";
import { Sidebar } from "../sidebar/sidebar.component";
import { GraphEditor } from "../graph-editor/graph-editor.component";
import { BottomPanel } from "../bottom-panel/bottom-panel.component";
import { Inspector } from "../inspector/inspector.component";
import { PreviewDialog, RunProvider, useRun } from "../preview";
import { TITLE_BAR_HEIGHT } from "../../../../window-chrome";
import { EditorCommands } from "@features/commands/editor-commands";

/** Binds the Edit menu's Undo / Redo. A CSS or script draft still being typed becomes an undo step first. */
const MenuUndoRedo = (): null => {
  const { commitCss, commitScript } = useRun();
  const undo = useStore(doUndo);
  const redo = useStore(doRedo);

  useEffect(
    () =>
      window.menuAPI.onUndo(() => {
        commitCss();
        commitScript();
        undo();
      }),
    [commitCss, commitScript, undo],
  );
  useEffect(
    () =>
      window.menuAPI.onRedo(() => {
        commitCss();
        commitScript();
        redo();
      }),
    [commitCss, commitScript, redo],
  );

  return null;
};

export const Stage = () => {
  const { t } = useTranslation();
  const { handleNew, handleOpen, handleSave, handleSaveAs, handleDownload, discardDialog } =
    useStoryFileHandlers();
  const files = useMemo(
    () => ({ handleNew, handleOpen, handleSave, handleSaveAs, handleDownload }),
    [handleNew, handleOpen, handleSave, handleSaveAs, handleDownload],
  );

  const layout = useStore(selectLayout);
  const setLayout = useStore(selectSetLayout);
  const selectedNodeId = useStore(selectSelectedNodeId);
  const loadCount = useStore(selectLoadCount);
  const setSidebarWidth = useCallback(
    (sidebarWidth: number) => setLayout({ sidebarWidth }),
    [setLayout],
  );
  const setInspectorWidth = useCallback(
    (inspectorWidth: number) => setLayout({ inspectorWidth }),
    [setLayout],
  );
  const setPanelHeight = useCallback(
    (panelHeight: number) => setLayout({ panelHeight }),
    [setLayout],
  );

  return (
    <ReactFlowProvider>
      <RunProvider>
        <Box
          sx={{
            height: "100vh",
            boxSizing: "border-box",
            pt: `${TITLE_BAR_HEIGHT}px`,
            display: "flex",
            flexDirection: "column",
            backgroundColor: "background.default",
          }}
        >
          <Box sx={{ flex: 1, minHeight: 0, display: "flex" }}>
            <ActivityBar />
            {layout.sidebarView && (
              <>
                <Sidebar view={layout.sidebarView} width={layout.sidebarWidth} />
                <ResizeHandle
                  orientation="vertical"
                  label={t("editor.resizeSidebar")}
                  size={layout.sidebarWidth}
                  onResize={setSidebarWidth}
                  min={200}
                  max={560}
                />
              </>
            )}
            <Box
              component="main"
              sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}
            >
              <Box sx={{ flex: 1, minHeight: 0 }}>
                <GraphEditor key={loadCount} />
              </Box>
              {layout.panelOpen && (
                <>
                  <ResizeHandle
                    orientation="horizontal"
                    label={t("editor.resizePanel")}
                    size={layout.panelHeight}
                    onResize={setPanelHeight}
                    min={120}
                    max={720}
                    invert
                  />
                  <BottomPanel height={layout.panelHeight} />
                </>
              )}
            </Box>
            {selectedNodeId && (
              <>
                <ResizeHandle
                  orientation="vertical"
                  label={t("editor.resizeInspector")}
                  size={layout.inspectorWidth}
                  onResize={setInspectorWidth}
                  min={320}
                  max={800}
                  invert
                />
                <Inspector width={layout.inspectorWidth} />
              </>
            )}
          </Box>
          <StatusBar />
        </Box>
        <PreviewDialog />
        <MenuUndoRedo />
        <EditorCommands files={files} />
        {discardDialog}
      </RunProvider>
    </ReactFlowProvider>
  );
};
