import { useTranslation } from "react-i18next";
import React from "react";
import { Divider, MenuItem, Typography } from "@mui/material";
import { Sound } from "@models";
import { OutlinedSelect, SelectCaret } from "../outlined-select/outlined-select.component";

/** The menu values of the All music and Add sound rows; sound ids never take them. */
const ALL_ROW = " all";
const ADD_ROW = " add";

export const SoundSelect: React.FC<{
  sounds: Sound[];
  value: string;
  onChange: (id: string) => void;
  onAdd?: () => void;
  onPickAll?: () => void;
  isAll?: boolean;
}> = ({ sounds, value, onChange, onAdd, onPickAll, isAll }) => {
  const { t } = useTranslation();
  const selected = sounds.find((s) => s.id === value);
  const label = isAll ? t("sounds.allMusic") : selected?.name;

  return (
    <OutlinedSelect
      displayEmpty
      value={isAll ? ALL_ROW : selected ? value : ""}
      error={!label}
      onChange={(e) => {
        const picked = e.target.value as string;
        if (picked === ADD_ROW) onAdd?.();
        else if (picked === ALL_ROW) onPickAll?.();
        else onChange(picked);
      }}
      inputProps={{ "aria-label": t("sounds.sound") }}
      renderValue={() => (
        <>
          <Typography
            variant="body2"
            noWrap
            component="span"
            sx={{ fontSize: "inherit", color: label ? "inherit" : "text.disabled" }}
          >
            {label ?? t("sounds.sound")}
          </Typography>
          <SelectCaret />
        </>
      )}
    >
      {onPickAll && <MenuItem value={ALL_ROW}>{t("sounds.allMusic")}</MenuItem>}
      {onPickAll && sounds.length > 0 && <Divider />}
      {sounds.map((sound) => (
        <MenuItem key={sound.id} value={sound.id}>
          {sound.name}
        </MenuItem>
      ))}
      {onAdd && sounds.length > 0 && <Divider />}
      {onAdd && <MenuItem value={ADD_ROW}>{t("sounds.add")}</MenuItem>}
    </OutlinedSelect>
  );
};
