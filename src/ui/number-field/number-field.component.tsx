import React from "react";
import { InputAdornment, TextField } from "@mui/material";

/** A whole number within `limits`, `undefined` while blank; `placeholder` shows what blank means. */
export const NumberField: React.FC<{
  id: string;
  value: number | undefined;
  placeholder: number;
  limits: { min: number; max: number };
  step?: number;
  unit?: string;
  width?: string;
  describedBy?: string;
  onChange: (value: number | undefined) => void;
}> = ({ id, value, placeholder, limits, step, unit, width = "96px", describedBy, onChange }) => (
  <TextField
    id={id}
    type="number"
    size="small"
    value={value ?? ""}
    placeholder={String(placeholder)}
    onChange={(e) => {
      const n = parseFloat(e.target.value);
      onChange(isNaN(n) ? undefined : Math.min(limits.max, Math.max(limits.min, Math.round(n))));
    }}
    inputProps={{ ...limits, step, "aria-describedby": describedBy }}
    InputProps={{
      endAdornment: unit && (
        <InputAdornment position="end" sx={{ "& p": { fontSize: "12px" } }}>
          {unit}
        </InputAdornment>
      ),
    }}
    sx={{
      width,
      flexShrink: 0,
      "& .MuiInputBase-root": { height: "30px", fontSize: "12px", pr: "10px" },
      "& .MuiInputBase-input": { padding: "0 0 0 10px" },
    }}
  />
);
