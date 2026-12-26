import React, { useId } from "react";
import { useTranslation } from "react-i18next";
import { Box, Typography } from "@mui/material";
import { DEFAULT_TYPEWRITER_SPEED, TYPEWRITER_SPEED_LIMITS } from "@models";
import { CHECKBOX_LABEL_INSET } from "../checkbox/checkbox.component";
import { FieldLabel } from "../field-label/field-label.component";
import { NumberField } from "../number-field";

export const TypewriterSpeedField: React.FC<{
  value: number | undefined;
  onChange: (value: number | undefined) => void;
}> = ({ value, onChange }) => {
  const { t } = useTranslation();
  const id = useId();
  const unitId = useId();
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: "10px", pl: CHECKBOX_LABEL_INSET }}>
      <FieldLabel htmlFor={id}>{t("storySettings.typewriterSpeed")}</FieldLabel>
      <NumberField
        id={id}
        value={value}
        placeholder={DEFAULT_TYPEWRITER_SPEED}
        limits={TYPEWRITER_SPEED_LIMITS}
        step={10}
        width="64px"
        describedBy={unitId}
        onChange={onChange}
      />
      <Typography id={unitId} component="span" sx={{ fontSize: "12px", color: "text.secondary" }}>
        {t("storySettings.typewriterSpeedUnit")}
      </Typography>
    </Box>
  );
};
