import { useTranslation } from "react-i18next";
import { useId } from "react";
import { Box, Button, Typography } from "@mui/material";
import { Modal, ModalFooter } from "../modal";

export interface AlertDialogProps {
  title: string;
  content?: string;
  confirmLabel: string;
  onConfirm: () => void;
}

/** Confirms a destructive action: Cancel (focused) and the action. Both close the dialog. */
export const AlertDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  dialog?: AlertDialogProps;
}> = ({ open, onClose, dialog }) => {
  const { t } = useTranslation();
  const contentId = useId();

  const confirm = () => {
    dialog?.onConfirm();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={dialog?.title}
      describedBy={dialog?.content ? contentId : undefined}
    >
      {dialog?.content && (
        <Box sx={{ p: "14px 12px" }}>
          <Typography id={contentId} sx={{ fontSize: "12px", lineHeight: 1.5 }}>
            {dialog.content}
          </Typography>
        </Box>
      )}
      <ModalFooter>
        <Button size="small" autoFocus onClick={onClose}>
          {t("ui.cancel")}
        </Button>
        <Button size="small" variant="contained" color="error" disableElevation onClick={confirm}>
          {dialog?.confirmLabel}
        </Button>
      </ModalFooter>
    </Modal>
  );
};
