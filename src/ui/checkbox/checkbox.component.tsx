import { useId } from "react";
import { Box, FormControlLabel, Checkbox as MuiCheckbox } from "@mui/material";
import { Hint } from "../hint/hint.component";

/** Where the label's text starts: the label's -11px margin, then the box and its padding. */
export const CHECKBOX_LABEL_INSET = "29px";

export const Checkbox: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  hint?: string;
  disabled?: boolean;
  id?: string;
}> = ({ checked, onChange, label, hint, disabled, id }) => {
  const hintId = useId();
  const control = (
    <FormControlLabel
      disabled={disabled}
      control={
        <MuiCheckbox
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          size="small"
          sx={{ padding: "0px 10px 0px 12px" }}
          id={id}
          inputProps={hint ? { "aria-describedby": hintId } : undefined}
        />
      }
      slotProps={{ typography: { variant: "body2" } }}
      label={label}
    />
  );
  if (!hint) return control;
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: "2px" }}>
      {control}
      <Hint id={hintId} sx={{ pl: CHECKBOX_LABEL_INSET }}>
        {hint}
      </Hint>
    </Box>
  );
};
