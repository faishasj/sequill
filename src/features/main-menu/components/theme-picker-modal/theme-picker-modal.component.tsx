import React, { useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import { ThemePicker } from "@ui";
import { DEFAULT_THEME_ID } from "../../../../themes";

interface ThemePickerModalProps {
  open: boolean;
  onConfirm: (themeId: string) => void;
  onClose: () => void;
}

export const ThemePickerModal: React.FC<ThemePickerModalProps> = ({
  open,
  onConfirm,
  onClose,
}) => {
  const { t } = useTranslation();
  const [selectedThemeId, setSelectedThemeId] = useState(DEFAULT_THEME_ID);

  const handleConfirm = () => {
    onConfirm(selectedThemeId);
    setSelectedThemeId(DEFAULT_THEME_ID);
  };

  const handleClose = () => {
    onClose();
    setSelectedThemeId(DEFAULT_THEME_ID);
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle variant="overline" sx={{ fontSize: "12px" }}>
        {t("mainMenu.themePicker.title")}
      </DialogTitle>
      <DialogContent>
        <ThemePicker selectedThemeId={selectedThemeId} onChange={setSelectedThemeId} />
      </DialogContent>
      <DialogActions sx={{ padding: "12px 24px 16px" }}>
        <Button onClick={handleClose} color="inherit">
          {t("ui.cancel")}
        </Button>
        <Button onClick={handleConfirm} variant="contained" disableElevation>
          {t("mainMenu.themePicker.create")}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
