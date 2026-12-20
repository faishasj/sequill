import React, { useCallback, useMemo } from "react";
import { Box, Typography, useTheme } from "@mui/material";
import { getThemePreviewDocument, getThemePreviewRun } from "@utils";
import { PagePreview } from "../story-preview";
import { themes, Theme } from "../../themes";
import "./theme-picker.component.css";

interface ThemePickerProps {
  selectedThemeId: string;
  onChange: (id: string) => void;
  compact?: boolean;
}

export const ThemePreview: React.FC<{ themeId: string }> = ({ themeId }) => {
  const known = themes.some((theme) => theme.id === themeId);
  const srcDoc = useMemo(() => (known ? getThemePreviewDocument(themeId) : ""), [known, themeId]);
  const getRun = useCallback(() => getThemePreviewRun(themeId), [themeId]);
  return known ? <PagePreview srcDoc={srcDoc} getRun={getRun} /> : null;
};

const ThemeCard: React.FC<{
  theme: Theme;
  selected: boolean;
  compact: boolean;
  onClick: () => void;
}> = ({ theme, selected, compact, onClick }) => {
  const muiTheme = useTheme();

  return (
    <Box
      onClick={onClick}
      sx={{
        cursor: "pointer",
        border: selected
          ? `3px double ${muiTheme.palette.tokens.edgeSelected}`
          : `1px solid ${muiTheme.palette.tokens.border}`,
        padding: selected ? 0 : "2px",
        overflow: "hidden",
        "&:hover": {
          borderColor: selected
            ? muiTheme.palette.tokens.edgeSelected
            : muiTheme.palette.tokens.borderStrong,
        },
      }}
    >
      <ThemePreview themeId={theme.id} />
      <Box
        sx={{
          padding: compact ? "6px 10px 8px" : "8px 12px 10px",
          background: selected
            ? muiTheme.palette.tokens.selection
            : muiTheme.palette.background.paper,
          borderTop: `1px solid ${muiTheme.palette.divider}`,
        }}
      >
        <Typography
          variant="body2"
          sx={{
            fontWeight: 600,
            fontSize: compact ? "12px" : "13px",
            color: selected
              ? muiTheme.palette.tokens.onSelection
              : muiTheme.palette.text.primary,
            lineHeight: 1.3,
            marginBottom: compact ? 0 : "2px",
          }}
        >
          {theme.name}
        </Typography>
        {!compact && (
          <Typography
            variant="caption"
            sx={{
              fontSize: "11px",
              color: selected
                ? muiTheme.palette.tokens.onSelection
                : muiTheme.palette.text.secondary,
              lineHeight: 1.4,
              display: "block",
            }}
          >
            {theme.description}
          </Typography>
        )}
      </Box>
    </Box>
  );
};

export const ThemePicker: React.FC<ThemePickerProps> = ({
  selectedThemeId,
  onChange,
  compact = false,
}) => (
  <Box
    sx={{
      display: "grid",
      gridTemplateColumns: "1fr 1fr",
      gap: compact ? "8px" : "12px",
    }}
  >
    {themes.map((theme) => (
      <ThemeCard
        key={theme.id}
        theme={theme}
        selected={selectedThemeId === theme.id}
        compact={compact}
        onClick={() => onChange(theme.id)}
      />
    ))}
  </Box>
);
