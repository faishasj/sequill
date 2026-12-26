import { Box, ButtonBase, Tooltip, Typography } from "@mui/material";
import { selectFilePath, selectSetLayout, useStore } from "@store";
import { useTranslation } from "react-i18next";
import { formatShortcut, isMacPlatform } from "@utils";
import { COMMAND_SPECS, CommandSpec, commandSpec } from "@features/commands/command-specs";
import {
  selectNodes,
  selectPaths,
  selectProblemCounts,
  selectVariables,
} from "@features/story-editor/store";
import { KeyHint } from "../key-hint";
import { useLoadingDelay } from "../loading-bar/use-loading-delay";
import { SeverityIcon } from "../severity-icon";
import { isBrowserStoryKey } from "../../web/story-store";

/** Commands with a status-bar hint; read at render, since hints follow the language. */
const getHints = () =>
  Object.values(COMMAND_SPECS as Record<string, CommandSpec>).flatMap(({ hint, shortcuts }) =>
    hint && shortcuts ? [{ hint, shortcut: shortcuts[0] }] : [],
  );

export const StatusBar = () => {
  const { t } = useTranslation();
  const mac = isMacPlatform(navigator.platform);
  const nodes = useStore(selectNodes);
  const paths = useStore(selectPaths);
  const variables = useStore(selectVariables);
  const filePath = useStore(selectFilePath);
  const { errors, warnings } = useStore(selectProblemCounts);
  const setLayout = useStore(selectSetLayout);
  const savingFile = useLoadingDelay(useStore((state) => state.layout.savingFile));
  const autosaveStatus = useStore((state) => state.layout.saveStatus);
  const saveStatus = savingFile ? "saving" : autosaveStatus;

  return (
    <Box
      component="footer"
      sx={{
        height: "24px",
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        gap: "16px",
        px: "12px",
        borderTop: "1px solid",
        borderColor: "divider",
        backgroundColor: "tokens.chrome",
        color: "text.secondary",
        fontSize: "11px",
      }}
    >
      <Tooltip title={commandSpec("panel.problems").label}>
        <ButtonBase
          aria-label={t("ui.problemCounts", {
            errors: t("counts.errors", { count: errors }),
            warnings: t("counts.warnings", { count: warnings }),
          })}
          onClick={() => setLayout({ panelOpen: true, panelTab: "problems" })}
          sx={{
            height: "20px",
            ml: "-6px",
            px: "6px",
            gap: "6px",
            fontSize: "inherit",
            color: errors + warnings > 0 ? "text.primary" : "inherit",
            "&:hover": { backgroundColor: "tokens.hover", color: "text.primary" },
          }}
        >
          <SeverityIcon severity="error" inherit={errors === 0} />
          {errors}
          <SeverityIcon severity="warning" inherit={warnings === 0} sx={{ ml: "4px" }} />
          {warnings}
        </ButtonBase>
      </Tooltip>
      <span>{t("counts.nodes", { count: nodes.length })}</span>
      <span>{t("counts.paths", { count: paths.length })}</span>
      <span>{t("counts.variables", { count: variables.length })}</span>
      {saveStatus && (
        <Box
          component="span"
          role="status"
          sx={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            flexShrink: 0,
            color: saveStatus === "failed" ? "text.primary" : "inherit",
          }}
        >
          {saveStatus === "failed" && <SeverityIcon severity="error" titleAccess={undefined} aria-hidden />}
          {t(`ui.saveStatus.${saveStatus}`)}
        </Box>
      )}
      <Typography
        noWrap
        sx={{ flex: 1, minWidth: 0, fontSize: "inherit", color: "inherit" }}
      >
        {filePath === null
          ? t("ui.unsavedStory")
          : isBrowserStoryKey(filePath)
            ? t("ui.keptInBrowser")
            : filePath}
      </Typography>
      {getHints().map(({ hint, shortcut }) => (
        <KeyHint key={hint} keys={formatShortcut(shortcut, mac)} action={hint} />
      ))}
    </Box>
  );
};
