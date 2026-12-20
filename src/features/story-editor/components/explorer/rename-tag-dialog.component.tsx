import { useTranslation } from "react-i18next";
import React, { useCallback, useId, useState } from "react";
import { Box, Button, MenuItem, TextField, Typography } from "@mui/material";
import { Modal, ModalFooter, OutlinedSelect, SelectCaret } from "@ui";
import { getTagError } from "@utils";

const fieldSx = {
  "& .MuiInputBase-root": { height: "30px", fontSize: "12px" },
  "& .MuiInputBase-input": { padding: "0 10px" },
};

export const RenameTagDialog: React.FC<{
  tags: string[];
  initialTag: string;
  onClose: () => void;
  onRename: (from: string, to: string) => void;
}> = ({ tags, initialTag, onClose, onRename }) => {
  const { t } = useTranslation();
  const tagId = useId();
  const nameId = useId();
  const [tag, setTag] = useState(initialTag);
  const [name, setName] = useState(initialTag);

  const trimmed = name.trim();
  const error = trimmed ? getTagError(trimmed) : null;
  const canRename = !!trimmed && !error && trimmed !== tag;

  const rename = useCallback(() => {
    if (!canRename) return;
    onRename(tag, trimmed);
    onClose();
  }, [canRename, onRename, onClose, tag, trimmed]);

  return (
    <Modal open onClose={onClose} title={t("explorer.renameTagDialog.title")}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: "10px", p: "14px 12px" }}>
        <Typography sx={{ fontSize: "12px", lineHeight: 1.5, color: "text.secondary" }}>
          {t("explorer.renameTagDialog.description")}
        </Typography>
        <Box sx={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <Typography variant="subtitle1" component="label" id={tagId} sx={{ lineHeight: 1.4 }}>
            {t("explorer.renameTagDialog.tag")}
          </Typography>
          <OutlinedSelect
            value={tag}
            onChange={(e) => {
              setTag(e.target.value as string);
              setName(e.target.value as string);
            }}
            renderValue={(value: string) => (
              <>
                <span>#{value}</span>
                <SelectCaret />
              </>
            )}
            labelId={tagId}
            sx={{ height: "30px", fontSize: "12px" }}
          >
            {tags.map((option) => (
              <MenuItem key={option} value={option}>
                #{option}
              </MenuItem>
            ))}
          </OutlinedSelect>
        </Box>
        <Box sx={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <Typography variant="subtitle1" component="label" htmlFor={nameId} sx={{ lineHeight: 1.4 }}>
            {t("explorer.renameTagDialog.newName")}
          </Typography>
          <TextField
            id={nameId}
            autoFocus
            fullWidth
            size="small"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onFocus={(e) => e.target.select()}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                rename();
              }
            }}
            error={!!error}
            helperText={error}
            inputProps={{ spellCheck: false }}
            sx={{ ...fieldSx, "& .MuiFormHelperText-root": { mx: 0, fontSize: "11px" } }}
          />
        </Box>
      </Box>
      <ModalFooter>
        <Button size="small" onClick={onClose}>
          {t("ui.cancel")}
        </Button>
        <Button size="small" variant="contained" disableElevation onClick={rename} disabled={!canRename}>
          {t("explorer.renameTagDialog.rename")}
        </Button>
      </ModalFooter>
    </Modal>
  );
};
