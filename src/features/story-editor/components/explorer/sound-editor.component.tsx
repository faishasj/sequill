import { useTranslation } from "react-i18next";
import React, { useCallback, useEffect, useRef } from "react";
import { Box, Button, IconButton, Slider, TextField, Tooltip, Typography } from "@mui/material";
import { LARGE_SOUND_BYTES, MAX_SOUND_VOLUME } from "@models";
import { Hint, Keycap, LoadingBar, PlayIcon, SeverityIcon, StopIcon } from "@ui";
import { formatDuration, formatFileSize, getMp3Bytes, SoundDraft } from "@utils";
import { getSoundBytes } from "../../../../sound-files";

export const SoundEditor: React.FC<{
  draft: SoundDraft;
  isNew: boolean;
  error: string | null;
  reading: string | null;
  playing: boolean;
  onChange: (draft: SoundDraft) => void;
  onPlay: () => void;
  onReplace: () => void;
  onSave: () => void;
  onCancel: () => void;
}> = ({ draft, isNew, error, reading, playing, onChange, onPlay, onReplace, onSave, onCancel }) => {
  const { t } = useTranslation();
  const bytes = getSoundBytes(draft.data);
  const mp3Bytes = getMp3Bytes(draft.duration);
  const ref = useRef<HTMLDivElement>(null);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCancel();
      } else if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") {
        e.preventDefault();
        if (reading === null) onSave();
      }
    },
    [onCancel, onSave, reading],
  );

  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest" });
  }, []);

  return (
    <Box
      ref={ref}
      role="group"
      aria-label={isNew ? t("sounds.newSound") : t("sounds.editNamed", { name: draft.name })}
      onKeyDown={handleKeyDown}
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: "4px",
        p: "4px 8px 6px 24px",
        backgroundColor: "tokens.raised",
        borderTop: "1px solid",
        borderBottom: "1px solid",
        borderColor: "divider",
        "& .MuiInputBase-root": { height: "24px", fontSize: "12px" },
        "& .MuiButton-root": { minWidth: 0, height: "22px", px: "6px", gap: "6px", fontSize: "11px" },
      }}
    >
      <TextField
        autoFocus
        size="small"
        value={draft.name}
        onChange={(e) => onChange({ ...draft, name: e.target.value })}
        error={!!error}
        inputProps={{ "aria-label": t("sounds.name"), spellCheck: false }}
      />
      {error && (
        <Typography role="alert" sx={{ fontSize: "11px", color: "error.main" }}>
          ! {error}
        </Typography>
      )}
      <Box sx={{ display: "flex", alignItems: "center", gap: "4px" }}>
        <Box
          sx={{
            flex: 1,
            minWidth: 0,
            height: "24px",
            display: "flex",
            alignItems: "center",
            gap: "10px",
            px: "8px",
            border: "1px solid",
            borderColor: "divider",
            backgroundColor: "tokens.input",
            fontSize: "12px",
          }}
        >
          <Box component="span" sx={{ fontSize: "11px", color: "text.secondary" }}>
            {t("sounds.volume")}
          </Box>
          <Slider
            size="small"
            max={MAX_SOUND_VOLUME}
            step={5}
            value={draft.volume}
            onChange={(_e, volume) => onChange({ ...draft, volume: volume as number })}
            aria-label={t("sounds.volume")}
            sx={{
              flex: 1,
              minWidth: 0,
              color: "primary.light",
              borderRadius: 0,
              "& .MuiSlider-rail": { height: "2px", borderRadius: 0, opacity: 1, backgroundColor: "tokens.borderStrong" },
              "& .MuiSlider-track": { height: "2px", border: 0, borderRadius: 0 },
              "& .MuiSlider-thumb": { width: "8px", height: "12px", borderRadius: 0, transition: "none" },
              "& .MuiSlider-thumb::before": { display: "none" },
              "& .MuiSlider-thumb:hover, & .MuiSlider-thumb.Mui-active": { boxShadow: "none" },
              "& .MuiSlider-thumb.Mui-focusVisible": {
                boxShadow: "none",
                outline: "2px solid",
                outlineColor: "primary.light",
                outlineOffset: "2px",
              },
            }}
          />
          <Box component="span" sx={{ width: "4ch", flexShrink: 0, textAlign: "right" }}>
            {draft.volume}%
          </Box>
        </Box>
        <Tooltip title={t(playing ? "sounds.stop" : "sounds.play")}>
          <IconButton
            aria-label={t(playing ? "sounds.stop" : "sounds.play")}
            onClick={onPlay}
            sx={{
              width: "24px",
              height: "24px",
              border: "1px solid",
              borderColor: "divider",
              backgroundColor: "tokens.input",
              color: "text.secondary",
              "&:hover": { color: "text.primary" },
              "& .MuiSvgIcon-root": { fontSize: "12px" },
            }}
          >
            {playing ? <StopIcon /> : <PlayIcon />}
          </IconButton>
        </Tooltip>
      </Box>
      <Box sx={{ minHeight: "32px", display: "flex", alignItems: "center", gap: "8px" }}>
        <Box sx={{ flex: 1, minWidth: 0, fontSize: "11px", lineHeight: 1.45, color: "text.secondary" }}>
          <Typography
            noWrap
            title={reading ?? draft.file}
            role={reading !== null ? "status" : undefined}
            sx={{ font: "inherit" }}
          >
            {reading !== null ? t("sounds.reading", { file: reading }) : draft.file}
          </Typography>
          {reading === null && `${formatDuration(draft.duration)} · ${formatFileSize(bytes)}`}
        </Box>
        {reading !== null ? (
          <LoadingBar size="small" />
        ) : (
          <Button variant="text" color="inherit" onClick={onReplace}>
            {t("sounds.replace")}
          </Button>
        )}
      </Box>
      {bytes > LARGE_SOUND_BYTES && (
        <Box sx={{ display: "flex", gap: "6px" }}>
          <SeverityIcon severity="warning" sx={{ mt: "2px" }} />
          <Hint>
            {mp3Bytes < bytes / 2
              ? t("sounds.largeWithMp3", { size: formatFileSize(mp3Bytes) })
              : t("sounds.large")}
          </Hint>
        </Box>
      )}
      <Box sx={{ display: "flex", justifyContent: "flex-end", gap: "4px", mt: "2px" }}>
        <Button variant="text" color="inherit" onClick={onCancel} aria-keyshortcuts="Escape">
          <Keycap tone="inherit">esc</Keycap>
          {t("ui.cancel")}
        </Button>
        <Button variant="contained" disableElevation disabled={reading !== null} onClick={onSave} aria-keyshortcuts="Enter">
          <Keycap tone="inherit">↵</Keycap>
          {isNew ? t("sounds.addButton") : t("explorer.editor.save")}
        </Button>
      </Box>
    </Box>
  );
};
