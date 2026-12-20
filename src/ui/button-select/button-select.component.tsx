import { useTranslation } from "react-i18next";
import { MenuItem, Typography, useTheme } from "@mui/material";
import { OutlinedSelect, SelectCaret } from "../outlined-select/outlined-select.component";
import { NodeButton } from "@models";

export const ButtonSelect: React.FC<{
  value: string;
  buttons: NodeButton[];
  onChange: (value: string) => void;
}> = ({ value, buttons, onChange }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <OutlinedSelect
      displayEmpty
      value={value}
      onChange={(e) => onChange(e.target.value)}
      error={!buttons?.find((b) => b.id === value)}
      renderValue={(selected) => (
        <>
          <Typography
            variant="body2"
            noWrap
            component="span"
            sx={{ fontSize: "inherit" }}
            color={selected ? "primary.light" : theme.palette.text.disabled}
          >
            {buttons?.find((b) => b.id === selected)?.label ?? t("ui.choice")}
          </Typography>
          <SelectCaret />
        </>
      )}
    >
      <MenuItem disabled value="">
        <Typography variant={"body2"} color={theme.palette.text.disabled}>
          {t("ui.choice")}
        </Typography>
      </MenuItem>
      {buttons?.map((b) => (
        <MenuItem key={b.id} value={b.id}>
          <Typography variant="body2" sx={{ color: "primary.light", ".Mui-selected &": { color: "inherit" } }}>
            {b.label}
          </Typography>
        </MenuItem>
      ))}
    </OutlinedSelect>
  );
};
