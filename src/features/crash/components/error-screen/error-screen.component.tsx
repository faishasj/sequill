import React, { useCallback, useEffect, useState } from "react";
import { Box, Button, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Hint } from "@ui";
import { useStore } from "@store";
import { fileNameOf } from "@utils";
import { IS_WEB } from "../../../../platform";
import { TITLE_BAR_HEIGHT } from "../../../../window-chrome";

/** Whether unsaved changes were preserved, and why recovery failed if not. */
export type StoryRecovery =
  | { status: "pending" }
  | { status: "none" }
  | { status: "kept" }
  | { status: "failed"; reason: string };

export interface ErrorScreenProps {
  error: Error;
  recovery: StoryRecovery;
}

const PRE_SX = {
  m: 0,
  p: "8px 12px",
  maxHeight: "160px",
  overflow: "auto",
  whiteSpace: "pre-wrap",
  wordBreak: "break-word",
  fontSize: "12px",
  color: "text.secondary",
  backgroundColor: "tokens.raised",
  border: "1px solid",
  borderColor: "divider",
} as const;

/**
 * If recovery fails, offer Save as before reload; web also offers Download because it bypasses browser
 * storage.
 */
export const ErrorScreen: React.FC<ErrorScreenProps> = ({ error, recovery }) => {
  const { t } = useTranslation();
  const [saved, setSaved] = useState<{ filePath: string; title: string } | { error: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const handleReload = useCallback(() => {
    window.location.hash = "#/";
    window.location.reload();
  }, []);

  const handleSaveAs = useCallback(async () => {
    setSaving(true);
    try {
      const { story } = useStore.getState();
      const result = await window.menuAPI.saveStoryAs(JSON.stringify(story, null, 2));
      if (!result) return;
      if ("error" in result) {
        setSaved(result);
        return;
      }
      // Clear any stale recovery copy before enabling reload.
      await window.menuAPI.clearRecovery().catch((): void => undefined);
      setSaved({ filePath: result.filePath, title: story.title });
    } catch (thrown) {
      setSaved({ error: String(thrown) });
    } finally {
      setSaving(false);
    }
  }, []);

  // Downloads can't be confirmed by the page; keep the story unsaved.
  const handleDownload = useCallback(() => {
    const { story } = useStore.getState();
    window.menuAPI.downloadStory?.(JSON.stringify(story, null, 2), story.title);
  }, []);

  const unsaved = recovery.status === "failed" && !(saved && "filePath" in saved);
  const body =
    recovery.status === "kept"
      ? t("crash.errorBodyRecovered")
      : unsaved
        ? t("crash.errorBodyUnsaved", { reason: recovery.reason })
        : t("crash.errorBody");
  // The editor's unload guard is gone; protect the only copy until recovery or Save as succeeds.
  const guarded = recovery.status === "pending" || unsaved;

  useEffect(() => {
    if (!guarded) return;
    const refuseUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = false;
    };
    window.addEventListener("beforeunload", refuseUnload);
    return () => window.removeEventListener("beforeunload", refuseUnload);
  }, [guarded]);

  return (
    <Box
      role="alert"
      data-error-screen
      sx={{
        height: "100vh",
        boxSizing: "border-box",
        pt: `${TITLE_BAR_HEIGHT}px`,
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-start",
        backgroundColor: "background.default",
      }}
    >
      <Box
        sx={{
          mt: "72px",
          mx: "16px",
          width: "480px",
          maxWidth: "100%",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
          fontSize: "12px",
        }}
      >
        <Typography component="h1" sx={{ fontSize: "13px", fontWeight: 500 }}>
          {t("crash.errorTitle")}
        </Typography>
        <Typography sx={{ fontSize: "12px", lineHeight: 1.5 }}>{body}</Typography>
        {saved && "filePath" in saved && (
          <Typography sx={{ fontSize: "12px", lineHeight: 1.5 }}>
            {IS_WEB
              ? t("crash.savedInBrowser", { title: fileNameOf(saved.filePath, saved.title) })
              : t("crash.savedTo", { path: saved.filePath })}
          </Typography>
        )}
        {saved && "error" in saved && (
          <Typography sx={{ fontSize: "12px", lineHeight: 1.5, color: "error.main" }}>
            {t("editor.saveFailed", { reason: saved.error })}
          </Typography>
        )}
        <Box component="pre" aria-label={t("crash.lastError")} sx={PRE_SX}>
          {error.message || error.name}
        </Box>
        <Hint>{IS_WEB ? t("crash.privacyWeb") : t("crash.privacy")}</Hint>
        <Box sx={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
          <Button size="small" onClick={() => window.menuAPI.reportProblem("error")}>
            {t("crash.report")}
          </Button>
          <Button
            size="small"
            variant={unsaved ? "text" : "contained"}
            disableElevation
            autoFocus={!unsaved}
            disabled={recovery.status === "pending" || saving}
            onClick={handleReload}
          >
            {t("crash.reload")}
          </Button>
          {unsaved && IS_WEB && (
            <Button size="small" disableElevation onClick={handleDownload}>
              {t("crash.download")}
            </Button>
          )}
          {unsaved && (
            <Button size="small" variant="contained" disableElevation autoFocus disabled={saving} onClick={handleSaveAs}>
              {t("crash.saveAs")}
            </Button>
          )}
        </Box>
      </Box>
    </Box>
  );
};
