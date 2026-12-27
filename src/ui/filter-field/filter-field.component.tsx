import React from "react";
import { InputAdornment, InputBaseProps, TextField } from "@mui/material";
import { useTranslation } from "react-i18next";
import { SearchIcon } from "../icons";

export const FilterField: React.FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
  endAdornment?: React.ReactNode;
  onKeyDown?: React.KeyboardEventHandler;
  inputProps?: InputBaseProps["inputProps"];
}> = ({ label, value, onChange, autoFocus, endAdornment, onKeyDown, inputProps }) => {
  const { t } = useTranslation();

  return (
    <TextField
      size="small"
      fullWidth
      autoFocus={autoFocus}
      placeholder={t("ui.filter")}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      inputProps={{ "aria-label": label, style: { fontSize: "12px" }, ...inputProps }}
      InputProps={{
        startAdornment: (
          <InputAdornment position="start">
            <SearchIcon sx={{ fontSize: "12px", color: "text.secondary" }} />
          </InputAdornment>
        ),
        endAdornment: endAdornment && <InputAdornment position="end">{endAdornment}</InputAdornment>,
      }}
    />
  );
};
