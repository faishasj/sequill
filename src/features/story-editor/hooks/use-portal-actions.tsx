import { t } from "@i18n";
import React, { useCallback, useState } from "react";
import { Portal } from "@models";
import { useStore } from "@store";
import { AlertDialog, AlertDialogProps } from "@ui";
import { doDeletePortal, doUpdatePortal } from "@features/story-editor/store";
import { PortalNameDialog } from "../components/portal-name-dialog/portal-name-dialog.component";

export const usePortalActions = () => {
  const updatePortal = useStore(doUpdatePortal);
  const removePortal = useStore(doDeletePortal);

  const [renaming, setRenaming] = useState<Portal | null>(null);
  const [dialog, setDialog] = useState<AlertDialogProps | null>(null);

  const deletePortal = useCallback(
    (portal: Portal) =>
      setDialog({
        title: t("explorer.deletePortalTitle", { name: portal.name }),
        content: t("explorer.deletePortalBody"),
        confirmLabel: t("explorer.delete"),
        onConfirm: () => removePortal(portal.id),
      }),
    [removePortal],
  );

  return {
    renamePortal: setRenaming,
    deletePortal,
    portalDialogs: (
      <>
        <PortalNameDialog
          key={renaming?.id}
          open={!!renaming}
          onClose={() => setRenaming(null)}
          onSubmit={(name) => {
            if (renaming) updatePortal(renaming.id, { name }, t("undo.renamePortal"));
          }}
          initialName={renaming?.name}
          title={t("explorer.renamePortalTitle")}
          submitLabel={t("editor.portalName.rename")}
        />
        <AlertDialog open={!!dialog} dialog={dialog} onClose={() => setDialog(null)} />
      </>
    ),
  };
};
