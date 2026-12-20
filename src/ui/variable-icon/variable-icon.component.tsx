import { VARIABLE_TYPE } from "@models";
import { Box, useTheme } from "@mui/material";

export interface VariableIconProps {
  type: VARIABLE_TYPE;
  size?: "small" | "medium";
}

const GLYPHS: Record<VARIABLE_TYPE, string> = {
  [VARIABLE_TYPE.TEXT]: "T",
  [VARIABLE_TYPE.NUMBER]: "#",
  [VARIABLE_TYPE.BOOLEAN]: "?",
  [VARIABLE_TYPE.LIST]: "[]",
  [VARIABLE_TYPE.MAP]: "{}",
  [VARIABLE_TYPE.BUTTON]: "▭",
  [VARIABLE_TYPE.NODE]: "□",
};

export const VariableIcon = ({ type, size = "medium" }: VariableIconProps) => {
  const theme = useTheme();
  const color = theme.palette.variables[type]?.main;
  const box = size === "small" ? 16 : 20;

  return (
    <Box
      component="span"
      aria-hidden
      sx={{
        minWidth: `${box}px`,
        height: `${box}px`,
        boxSizing: "border-box",
        padding: "0 2px",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        border: "1px solid currentColor",
        color,
        fontFamily: "var(--sq-font-mono)",
        fontSize: size === "small" ? "10px" : "12px",
        fontWeight: 600,
        lineHeight: 1,
        // A selected menu item, or an Autocomplete's selected option.
        '.Mui-selected &, [aria-selected="true"] &': { color: "tokens.onSelection" },
      }}
    >
      {GLYPHS[type]}
    </Box>
  );
};
