import { useTranslation } from "react-i18next";
import { messageRecord, t as translate } from "@i18n";
import React, { useCallback, useMemo, useState } from "react";
import {
  Box,
  Button,
  Link,
  List,
  ListItemButton,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { selectProblemCounts, selectStory } from "@features/story-editor/store";
import {
  selectLayout,
  selectSetLayout,
  selectStoryExport,
  StoryExport,
  useStore,
} from "@store";
import { AlertSnackbar, DownloadIcon, Hint, LabelledField, LoadingBar, SeverityIcon, useLoadingDelay } from "@ui";
import {
  afterPaint,
  compileStory,
  ExportSummaryRow,
  fileNameOf,
  getExportedLabel,
  getExportSummary,
  isMacPlatform,
  loadMeaningModel,
  usesMeaning,
} from "@utils";
import { IconWarnings } from "../../icon-warnings";
import { MeaningModelProgress } from "../../meaning-model-progress";
import { IS_WEB } from "../../../../../platform";
import {
  ExportFormat,
  getCompileOptions,
  getExportFileName,
  getZipEntries,
  isExportFormat,
} from "../../../../../export-files";

const FORMAT_HINT: Record<ExportFormat, string> = messageRecord({
  html: "export.htmlHint",
  zip: "export.zipHint",
});

const revealLabel = () =>
  isMacPlatform(navigator.platform) ? translate("export.revealInFinder") : translate("export.showInFolder");

/** Saved stories persist export settings in user data; unsaved stories keep them for this load. */
const updateStoryExport = (patch: Partial<StoryExport>) => {
  const state = useStore.getState();
  const { format, filePath, exportedAt } = { ...selectStoryExport(state), ...patch };
  const record: StoryExport = { format, ...(filePath && { filePath, exportedAt }) };
  if (!state.filePath) {
    state.setLayout({ unsavedExport: { ...record, loadCount: state.loadCount } });
    return;
  }
  const userData = {
    ...state.userData,
    storyExports: { ...state.userData.storyExports, [state.filePath]: record },
  };
  state.setUserData(userData);
  window.menuAPI.saveUserData(userData);
};

export const ExportTab: React.FC = () => {
  const { t } = useTranslation();
  const story = useStore(selectStory);
  const record = useStore(selectStoryExport);
  const { errors } = useStore(selectProblemCounts);
  const setLayout = useStore(selectSetLayout);

  const { exporting } = useStore(selectLayout);
  const showModelLoading = useLoadingDelay(exporting === "loadingModel");

  const [exported, setExported] = useState<string | null>(null);

  const { format } = record;

  const handleFormat = useCallback((_: React.MouseEvent, value: unknown) => {
    if (isExportFormat(value)) updateStoryExport({ format: value });
  }, []);

  const goToSetting = useCallback(
    (field: ExportSummaryRow["field"]) =>
      setLayout(
        field === "images" || field === "sounds"
          ? { sidebarView: "assets", assetsFocus: field }
          : { sidebarView: "settings", settingsFocus: field },
      ),
    [setLayout],
  );

  const showProblems = useCallback(() => {
    const { problemFilter } = useStore.getState().layout;
    setLayout({ panelOpen: true, panelTab: "problems", problemFilter: { ...problemFilter, error: true } });
  }, [setLayout]);

  const exportStory = useCallback(async () => {
    let meaningModel = "";
    const withMeaning = usesMeaning(story);
    setLayout({ exporting: withMeaning ? "loadingModel" : "writing" });
    await afterPaint();
    if (withMeaning) {
      const loaded = await loadMeaningModel(story.meaningModel);
      if (!loaded) {
        setLayout({ errorMessage: t("export.exportFailed", { reason: t("export.meaningModelMissing") }) });
        return;
      }
      setLayout({ exporting: "writing" });
      meaningModel = loaded.base64();
    }
    const files = compileStory(story, getCompileOptions(format), meaningModel);
    const result = await window.menuAPI.exportStory(files, story.title, format, record.filePath);
    if (!result) return;
    if ("error" in result) {
      setLayout({ errorMessage: t("export.exportFailed", { reason: result.error }) });
      return;
    }
    updateStoryExport({ filePath: result.filePath, exportedAt: new Date().toISOString() });
    setExported(story.title);
  }, [story, format, record.filePath, setLayout, t]);

  const handleExport = useCallback(async () => {
    if (useStore.getState().layout.exporting) return;
    try {
      await exportStory();
    } finally {
      setLayout({ exporting: null });
    }
  }, [exportStory, setLayout]);

  const handleReveal = useCallback(async () => {
    if (!record.filePath) return;
    const found = await window.menuAPI.revealFile(record.filePath);
    if (!found) {
      setLayout({
        errorMessage: t("export.notFound", { file: fileNameOf(record.filePath) }),
      });
    }
  }, [record.filePath, setLayout, t]);

  const summary = getExportSummary(story);
  const zipPaths = useMemo(() => {
    if (format !== "zip") return [];
    const entries = getZipEntries(compileStory(story, getCompileOptions("zip")));
    return [...new Set(entries.map(({ path }) => (path.startsWith("images/") ? "images/" : path)))];
  }, [story, format]);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: "14px", p: "14px 12px 16px" }}>
      <LabelledField label={t("export.format")} labelId="export-format-label">
        <ToggleButtonGroup
          exclusive
          fullWidth
          size="small"
          value={format}
          onChange={handleFormat}
          aria-labelledby="export-format-label"
          aria-describedby="export-format-hint"
          sx={{ "& .MuiToggleButton-root": { height: "30px", fontSize: "12px", textTransform: "none" } }}
        >
          <ToggleButton value="html">{t("export.htmlFile")}</ToggleButton>
          <ToggleButton value="zip">{t("export.zip")}</ToggleButton>
        </ToggleButtonGroup>
        {format === "zip" ? (
          <Box
            component="ul"
            id="export-format-hint"
            aria-label={getExportFileName(story.title, "zip")}
            sx={{
              m: 0,
              p: "6px 10px",
              listStyle: "none",
              border: "1px solid",
              borderColor: "divider",
              backgroundColor: "tokens.input",
              fontSize: "12px",
              lineHeight: 1.6,
            }}
          >
            <Box component="li" sx={{ overflowWrap: "anywhere" }}>
              {getExportFileName(story.title, "zip")}
            </Box>
            {zipPaths.map((path, i) => (
              <Box component="li" key={path}>
                <Box component="span" aria-hidden sx={{ color: "text.secondary" }}>
                  {i === zipPaths.length - 1 ? "└ " : "├ "}
                </Box>
                {path}
              </Box>
            ))}
          </Box>
        ) : (
          <Hint id="export-format-hint">{FORMAT_HINT[format]}</Hint>
        )}
      </LabelledField>

      <LabelledField label={t("export.contains")} labelId="export-contains-label">
        <List
          aria-labelledby="export-contains-label"
          disablePadding
          sx={{ border: "1px solid", borderColor: "divider" }}
        >
          {summary.map(({ field, label, value }, i) => (
            <ListItemButton
              key={field}
              onClick={() => goToSetting(field)}
              sx={{
                minHeight: "26px",
                gap: "8px",
                px: "10px",
                py: "2px",
                fontSize: "12px",
                borderTop: i ? "1px solid" : 0,
                borderColor: "divider",
                "&:hover .export-summary-label, &:focus-visible .export-summary-label": {
                  color: "inherit",
                },
              }}
            >
              <Box
                component="span"
                className="export-summary-label"
                sx={{ width: "92px", flexShrink: 0, color: "text.secondary" }}
              >
                {label}
              </Box>
              <Box component="span" sx={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
                {value}
              </Box>
              <Box component="span" aria-hidden sx={{ color: "text.secondary" }}>
                ›
              </Box>
            </ListItemButton>
          ))}
        </List>
        <IconWarnings format={format} />
      </LabelledField>

      {errors > 0 && (
        <Box
          role="status"
          sx={{
            display: "flex",
            alignItems: "flex-start",
            gap: "8px",
            p: "7px 8px",
            border: "1px solid",
            borderColor: "tokens.red",
            fontSize: "12px",
            lineHeight: 1.5,
          }}
        >
          <SeverityIcon severity="error" sx={{ mt: "3px" }} />
          <Box component="span">
            {t("export.errorsWarning", { count: errors })}{" "}
            <Link component="button" onClick={showProblems} sx={{ fontSize: "12px", verticalAlign: "baseline" }}>
              {t("export.showProblems")}
            </Link>
          </Box>
        </Box>
      )}

      <Button
        variant="contained"
        disableElevation
        onClick={handleExport}
        aria-disabled={exporting !== null}
        startIcon={exporting ? undefined : <DownloadIcon sx={{ fontSize: "12px" }} />}
        endIcon={exporting ? <LoadingBar size="small" /> : undefined}
        sx={{ height: "30px", fontSize: "12px" }}
      >
        {exporting ? t("export.exporting") : IS_WEB ? t("export.downloadStory") : t("export.exportStory")}
      </Button>
      {showModelLoading && <MeaningModelProgress modelId={story.meaningModel} />}

      {record.filePath && (
        <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "4px" }}>
          <Typography variant="subtitle2" component="span">
            {t(IS_WEB ? "export.exportedAs" : "export.exportedTo", {
              label: record.exportedAt ? getExportedLabel(record.exportedAt) : t("export.exported"),
            })}
          </Typography>
          <Typography variant="body2" component="span" sx={{ fontSize: "12px", overflowWrap: "anywhere" }}>
            {record.filePath}
          </Typography>
          {!IS_WEB && (
            <Link component="button" onClick={handleReveal} sx={{ fontSize: "12px" }}>
              {revealLabel()}
            </Link>
          )}
        </Box>
      )}

      <AlertSnackbar
        open={exported !== null}
        severity="success"
        autoHideDuration={3000}
        onClose={() => setExported(null)}
        message={exported !== null ? t("export.exportedStory", { title: exported }) : ""}
      />
    </Box>
  );
};
