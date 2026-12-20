import { useTranslation } from "react-i18next";
import React from "react";
import { Box, MenuItem, Typography, useTheme } from "@mui/material";
import { OutlinedSelect, SelectCaret } from "../outlined-select/outlined-select.component";

/** Retain unknown function names and mark them as errors. */
export const FunctionSelect: React.FC<{
  functions: string[];
  value: string;
  onChange: (name: string) => void;
}> = ({ functions, value, onChange }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const missing = !!value && !functions.includes(value);
  const options = missing ? [...functions, value] : functions;

  return (
    <OutlinedSelect
      displayEmpty
      value={value}
      error={!value || missing}
      onChange={(e) => onChange(e.target.value as string)}
      inputProps={{ "aria-label": t("ui.function") }}
      renderValue={(selected: string) => (
        <>
          <Typography
            variant="body2"
            noWrap
            component="span"
            sx={{ fontSize: "inherit", color: selected ? "inherit" : theme.palette.text.disabled }}
          >
            {selected ? `ƒ ${selected}` : t("ui.function")}
          </Typography>
          <SelectCaret />
        </>
      )}
    >
      {functions.length === 0 && (
        <MenuItem disabled value="">
          <Box component="span" sx={{ color: "text.disabled" }}>
            {t("ui.defineFunctionHint")}
          </Box>
        </MenuItem>
      )}
      {options.map((name) => (
        <MenuItem key={name} value={name}>
          ƒ {name}
        </MenuItem>
      ))}
    </OutlinedSelect>
  );
};
