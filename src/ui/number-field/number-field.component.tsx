import React from "react";
import { InputAdornment, TextField } from "@mui/material";

/** The next multiple of `step`, up or down. */
const stepFrom = (value: number, step: number, up: boolean) =>
  up ? (Math.floor(value / step) + 1) * step : (Math.ceil(value / step) - 1) * step;

/** A whole number within `limits`, `undefined` while blank; `placeholder` shows what blank means. */
export const NumberField: React.FC<{
  id: string;
  value: number | undefined;
  placeholder: number;
  limits: { min: number; max: number };
  /** How far the arrow keys move, starting from `placeholder` while blank. */
  step: number;
  unit?: string;
  width?: string;
  describedBy?: string;
  onChange: (value: number | undefined) => void;
}> = ({ id, value, placeholder, limits, step, unit, width = "96px", describedBy, onChange }) => {
  const clamp = (n: number) => Math.min(limits.max, Math.max(limits.min, n));

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.key !== "ArrowUp" && e.key !== "ArrowDown") || e.altKey || e.ctrlKey || e.metaKey) return;
    // The browser counts steps from `min` and starts a blank field there.
    e.preventDefault();
    const next = clamp(stepFrom(value ?? placeholder, step, e.key === "ArrowUp"));
    if (next !== value) onChange(next);
  };

  return (
    <TextField
      id={id}
      type="number"
      size="small"
      value={value ?? ""}
      placeholder={String(placeholder)}
      onChange={(e) => {
        const n = parseFloat(e.target.value);
        onChange(isNaN(n) ? undefined : clamp(Math.round(n)));
      }}
      onKeyDown={handleKeyDown}
      inputProps={{
        ...limits,
        "aria-describedby": describedBy,
        // The wheel steps a focused number field, and React's wheel listener can't prevent it.
        onWheel: (e: React.WheelEvent<HTMLInputElement>) => e.currentTarget.blur(),
      }}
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
};
