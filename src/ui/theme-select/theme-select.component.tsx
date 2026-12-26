import React, { useCallback, useMemo } from "react";
import { Box, MenuItem } from "@mui/material";
import { getGridIndex, getThemePreviewDocument, getThemePreviewRun } from "@utils";
import { OutlinedSelect, SelectCaret } from "../outlined-select/outlined-select.component";
import { PagePreview } from "../story-preview";
import { getThemeBackground, themes } from "../../themes";

const COLUMNS = 2;

const MENU_HEIGHT = 502;

export const ThemePreview: React.FC<{ themeId: string; title?: string }> = ({ themeId, title }) => {
  const known = themes.some((theme) => theme.id === themeId);
  const srcDoc = useMemo(() => (known ? getThemePreviewDocument(themeId) : ""), [known, themeId]);
  const getRun = useCallback(() => getThemePreviewRun(themeId), [themeId]);
  return known ? (
    <PagePreview srcDoc={srcDoc} background={getThemeBackground(themeId)} getRun={getRun} title={title} />
  ) : null;
};

const optionSx = {
  display: "block",
  minWidth: 0,
  padding: "2px",
  border: "1px solid",
  borderColor: "divider",
  whiteSpace: "normal",
  "&:hover": { borderColor: "tokens.borderStrong" },
  "&.Mui-focusVisible": { borderColor: "tokens.accentText" },
  "&.Mui-selected, &.Mui-selected:hover, &.Mui-selected.Mui-focusVisible": {
    padding: 0,
    border: "3px double",
    borderColor: "tokens.edgeSelected",
  },
} as const;

const moveInGrid = (e: React.KeyboardEvent<HTMLElement>) => {
  const options = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="option"]')];
  const index = options.indexOf(document.activeElement as HTMLElement);
  if (index === -1) return;
  const next = getGridIndex(e.key, index, options.length, COLUMNS);
  if (next === null) return;
  e.preventDefault();
  e.stopPropagation();
  options[next].focus();
};

interface ThemeSelectProps {
  value: string;
  onChange: (themeId: string) => void;
  labelId: string;
  previewTitle?: string;
}

export const ThemeSelect: React.FC<ThemeSelectProps> = ({ value, onChange, labelId, previewTitle }) => (
  <OutlinedSelect
    value={value}
    onChange={(e) => onChange(e.target.value)}
    labelId={labelId}
    renderValue={() => (
      <>
        {themes.find((theme) => theme.id === value)?.name ?? value}
        <SelectCaret />
      </>
    )}
    MenuProps={{
      PaperProps: {
        sx: {
          boxSizing: "border-box",
          width: 0,
          maxHeight: `min(${MENU_HEIGHT}px, calc(100% - 32px))`,
          scrollPaddingBlock: "8px",
        },
      },
      MenuListProps: {
        onKeyDownCapture: moveInGrid,
        style: { width: "100%" },
        sx: {
          boxSizing: "border-box",
          display: "grid",
          gridTemplateColumns: `repeat(${COLUMNS}, minmax(0, 1fr))`,
          gap: "8px",
          padding: "8px",
        },
      },
    }}
    sx={{ width: "100%", height: "30px", fontSize: "12px" }}
  >
    {themes.map((theme) => (
      <MenuItem key={theme.id} value={theme.id} title={theme.description} disableRipple sx={optionSx}>
        <ThemePreview themeId={theme.id} title={previewTitle} />
        <Box sx={{ padding: "4px 8px", fontWeight: 600 }}>{theme.name}</Box>
      </MenuItem>
    ))}
  </OutlinedSelect>
);
