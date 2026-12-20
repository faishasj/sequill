import React from "react";
import { InputAdornment, TextField } from "@mui/material";

/**
 * A whole percentage from 0 to 100, `undefined` while blank; `placeholder` shows what blank means.
 */
export const PercentField: React.FC<{
  id: string;
  value: number | undefined;
  placeholder: number;
  describedBy?: string;
  onChange: (value: number | undefined) => void;
}> = ({ id, value, placeholder, describedBy, onChange }) => (
  <TextField
    id={id}
    type="number"
    size="small"
    value={value ?? ""}
    placeholder={String(placeholder)}
    onChange={(e) => {
      const n = parseFloat(e.target.value);
      onChange(isNaN(n) ? undefined : Math.min(100, Math.max(0, Math.round(n))));
    }}
    inputProps={{ min: 0, max: 100, step: 5, "aria-describedby": describedBy }}
    InputProps={{
      endAdornment: (
        <InputAdornment position="end" sx={{ "& p": { fontSize: "12px" } }}>
          %
        </InputAdornment>
      ),
    }}
    sx={{
      width: "96px",
      flexShrink: 0,
      "& .MuiInputBase-root": { height: "30px", fontSize: "12px", pr: "10px" },
      "& .MuiInputBase-input": { padding: "0 0 0 10px" },
    }}
  />
);
