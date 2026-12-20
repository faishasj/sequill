import { useId } from "react";
import { Box, Button, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Modal, ModalFooter } from "@ui";
import { Recovery } from "@utils";

export interface RestoreDialogProps {
  recovery: Recovery | null;
  /** Why the editor couldn't keep the story as it closed, when it's that story on offer. */
  unkeptReason?: string | null;
  onRestore: (recovery: Recovery) => void;
  onDiscard: () => void;
}

export const RestoreDialog: React.FC<RestoreDialogProps> = ({
  recovery,
  unkeptReason,
  onRestore,
  onDiscard,
}) => {
  const { t } = useTranslation();
  const contentId = useId();
  const title = recovery?.story.title || t("files.untitledFile");

  return (
    // Escape and the backdrop do nothing: the copy is kept or deleted only by a button.
    <Modal
      open={!!recovery}
      onClose={() => undefined}
      title={t("mainMenu.restore.title")}
      describedBy={contentId}
    >
      <Box sx={{ p: "14px 12px" }}>
        <Typography id={contentId} sx={{ fontSize: "12px", lineHeight: 1.5 }}>
          {unkeptReason
            ? t("mainMenu.restore.unkeptBody", { title, reason: unkeptReason })
            : t("mainMenu.restore.body", { title })}
        </Typography>
      </Box>
      <ModalFooter>
        <Button size="small" onClick={onDiscard}>
          {t("mainMenu.restore.discard")}
        </Button>
        <Button
          size="small"
          variant="contained"
          disableElevation
          autoFocus
          onClick={() => recovery && onRestore(recovery)}
        >
          {t("mainMenu.restore.restore")}
        </Button>
      </ModalFooter>
    </Modal>
  );
};
