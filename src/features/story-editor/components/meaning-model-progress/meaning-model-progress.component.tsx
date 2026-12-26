import { useTranslation } from "react-i18next";
import React, { useCallback, useSyncExternalStore } from "react";
import { Box, Typography } from "@mui/material";
import { LoadingBar } from "@ui";
import { getMeaningBytesRead, onMeaningBytesRead } from "@utils";
import { getMeaningModelInfo } from "../../../../meaning-models";

const MEGABYTE = 1_000_000;

export const MeaningModelProgress: React.FC<{ modelId?: string; inline?: boolean }> = ({ modelId, inline = false }) => {
  const { t } = useTranslation();
  const { id, size } = getMeaningModelInfo(modelId);
  const bytesRead = useSyncExternalStore(
    onMeaningBytesRead,
    useCallback(() => getMeaningBytesRead(id), [id]),
  );
  const label = (
    <Typography component="span" noWrap sx={{ fontSize: "11px", color: inline ? "text.primary" : "text.secondary" }}>
      {t("ui.loadingMeaningModel")}
    </Typography>
  );
  const amount = bytesRead > 0 && (
    <Typography component="span" noWrap sx={{ flexShrink: 0, fontSize: "11px", color: "text.secondary" }}>
      {t("ui.megabytesRead", { read: Math.floor(bytesRead / MEGABYTE), total: Math.round(size / MEGABYTE) })}
    </Typography>
  );
  const bar = (
    <LoadingBar
      label={t("ui.loadingMeaningModel")}
      value={bytesRead > 0 ? bytesRead / size : undefined}
      fullWidth={!inline}
      size={inline ? "small" : "medium"}
    />
  );

  if (inline) {
    return (
      <Box sx={{ minWidth: 0, display: "flex", alignItems: "center", gap: "10px" }}>
        {label}
        {bar}
        {amount}
      </Box>
    );
  }
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: "6px" }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
        {label}
        {amount}
      </Box>
      {bar}
    </Box>
  );
};
