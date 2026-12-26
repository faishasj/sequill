import { useTranslation } from "react-i18next";
import { messageRecord } from "@i18n";
import React, { useCallback, useMemo } from "react";
import { Box, Typography } from "@mui/material";
import {
  COUNTER_MAGIC_VARIABLES,
  NextNodeVariable,
  LastNodeVariable,
  ResponseVariable,
  Variable,
} from "@models";
import { RunPane, selectLayout, selectSetLayout, useStore } from "@store";
import { selectStory, selectVariables } from "@features/story-editor/store/selectors";
import { doUpdateStory } from "@features/story-editor/store/actions";
import { Hint, ResizeHandle, useLoadingDelay } from "@ui";
import { PreviewOutput } from "../preview-output";
import { VariableInspector } from "../variable-inspector";
import { PreviewCssEditor } from "../preview-css-editor";
import { ScriptPane } from "../script-pane";
import { MeaningModelProgress } from "../../meaning-model-progress";
import { useRun } from "../run-provider/run-provider.component";

const PANE_LABEL: Record<RunPane, string> = messageRecord({
  variables: "run.variables",
  style: "run.style",
  script: "run.script",
});

export const PreviewPanel: React.FC = () => {
  const { t } = useTranslation();
  const story = useStore(selectStory);
  const variables = useStore(selectVariables);
  const updateStory = useStore(doUpdateStory);
  const { runPane, runPaneWidth } = useStore(selectLayout);
  const setLayout = useStore(selectSetLayout);
  const run = useRun();
  const showMeaningLoading = useLoadingDelay(run.meaningLoading);

  const setRunPaneWidth = useCallback(
    (width: number) => setLayout({ runPaneWidth: width }),
    [setLayout],
  );

  const watchedVariables = useMemo<Variable[]>(
    () => [
      ResponseVariable as Variable,
      LastNodeVariable as Variable,
      NextNodeVariable as Variable,
      ...COUNTER_MAGIC_VARIABLES,
      ...variables,
    ],
    [variables],
  );

  if (!run.canRun) {
    return (
      <Box sx={{ p: "16px" }}>
        <Typography variant="body2" color="text.secondary">
          {t("run.noStartNode")}
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", height: "100%", minHeight: 0, overflow: "hidden" }}>
      <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        {showMeaningLoading && (
          <Box
            sx={{
              minHeight: "26px",
              flexShrink: 0,
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              columnGap: "16px",
              px: "12px",
              py: "3px",
              borderBottom: "1px solid",
              borderColor: "divider",
              "& > *": { whiteSpace: "nowrap" },
            }}
          >
            <MeaningModelProgress modelId={story.meaningModel} inline />
            <Hint>{run.startWaiting ? t("run.startWaits") : t("run.repliesWait")}</Hint>
          </Box>
        )}
        <PreviewOutput />
      </Box>
      {runPane && (
        <>
          <ResizeHandle
            orientation="vertical"
            label={t("run.resizeSidePane")}
            size={runPaneWidth}
            onResize={setRunPaneWidth}
            min={200}
            max={560}
            invert
          />
          <Box
            component="aside"
            aria-label={PANE_LABEL[runPane]}
            sx={{
              width: `${runPaneWidth}px`,
              flexShrink: 0,
              minHeight: 0,
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
            }}
          >
            {runPane === "script" ? (
              <ScriptPane />
            ) : runPane === "variables" ? (
              <VariableInspector
                runtimeVariables={run.state?.variables ?? run.runStory.variables}
                storyVariables={watchedVariables}
              />
            ) : (
              <PreviewCssEditor
                value={run.draftCss}
                onChange={run.setDraftCss}
                onBlur={run.commitCss}
                themeId={story.theme}
                onThemeChange={(themeId) =>
                  updateStory({ theme: themeId }, t("undo.updateStoryTheme"))
                }
              />
            )}
          </Box>
        </>
      )}
    </Box>
  );
};
