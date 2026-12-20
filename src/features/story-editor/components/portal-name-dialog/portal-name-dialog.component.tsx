import { useId, useState } from "react";
import { Box, Button, TextField, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Modal, ModalFooter } from "@ui";

interface PortalNameDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (name: string) => void;
  initialName?: string;
  title?: string;
  submitLabel?: string;
  description?: string;
}

export const PortalNameDialog: React.FC<PortalNameDialogProps> = ({
  open,
  onClose,
  onSubmit,
  initialName = "",
  title,
  submitLabel,
  description,
}) => {
  const { t } = useTranslation();
  const inputId = useId();
  const [name, setName] = useState(initialName);
  const label = submitLabel ?? (initialName ? t("editor.portalName.rename") : t("editor.portalName.create"));

  const handleSubmit = () => {
    const trimmed = name.trim();
    if (trimmed) {
      onSubmit(trimmed);
      setName("");
      onClose();
    }
  };

  const handleClose = () => {
    setName("");
    onClose();
  };

  return (
    <Modal open={open} onClose={handleClose} title={title ?? t("editor.portalName.title")}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: "10px", p: "14px 12px" }}>
        {description && (
          <Typography sx={{ fontSize: "12px", lineHeight: 1.5, color: "text.secondary" }}>
            {description}
          </Typography>
        )}
        <Box sx={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <Typography variant="subtitle1" component="label" htmlFor={inputId} sx={{ lineHeight: 1.4 }}>
            {t("editor.portalName.name")}
          </Typography>
          <TextField
            id={inputId}
            autoFocus
            fullWidth
            size="small"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleSubmit();
              }
            }}
            sx={{
              "& .MuiInputBase-root": { height: "30px", fontSize: "12px" },
              "& .MuiInputBase-input": { padding: "0 10px" },
            }}
          />
        </Box>
      </Box>
      <ModalFooter>
        <Button size="small" onClick={handleClose}>
          {t("ui.cancel")}
        </Button>
        <Button
          size="small"
          variant="contained"
          disableElevation
          onClick={handleSubmit}
          disabled={!name.trim()}
        >
          {label}
        </Button>
      </ModalFooter>
    </Modal>
  );
};
