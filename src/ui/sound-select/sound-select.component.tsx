import { useTranslation } from "react-i18next";
import React from "react";
import { Divider, MenuItem, Typography } from "@mui/material";
import { Sound } from "@models";
import { OutlinedSelect, SelectCaret } from "../outlined-select/outlined-select.component";

/** The menu value of the Add sound row; sound ids never take it. */
const ADD_ROW = " add";

export const SoundSelect: React.FC<{
  sounds: Sound[];
  value: string;
  onChange: (id: string) => void;
  onAdd: () => void;
}> = ({ sounds, value, onChange, onAdd }) => {
  const { t } = useTranslation();
  const selected = sounds.find((s) => s.id === value);

  return (
    <OutlinedSelect
      displayEmpty
      value={selected ? value : ""}
      error={!selected}
      onChange={(e) => {
        const picked = e.target.value as string;
        if (picked === ADD_ROW) onAdd();
        else onChange(picked);
      }}
      inputProps={{ "aria-label": t("sounds.sound") }}
      renderValue={() => (
        <>
          <Typography
            variant="body2"
            noWrap
            component="span"
            sx={{ fontSize: "inherit", color: selected ? "inherit" : "text.disabled" }}
          >
            {selected ? selected.name : t("sounds.sound")}
          </Typography>
          <SelectCaret />
        </>
      )}
    >
      {sounds.map((sound) => (
        <MenuItem key={sound.id} value={sound.id}>
          {sound.name}
        </MenuItem>
      ))}
      {sounds.length > 0 && <Divider />}
      <MenuItem value={ADD_ROW}>{t("sounds.add")}</MenuItem>
    </OutlinedSelect>
  );
};
