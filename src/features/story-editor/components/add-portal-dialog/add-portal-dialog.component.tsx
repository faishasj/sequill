import { useTranslation } from "react-i18next";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Box, InputBase, Typography } from "@mui/material";
import { Portal } from "@models";
import { Modal, ModalFooter, NodeKindIcon, PlusIcon } from "@ui";
import { getPortalOptions, PortalOption } from "@utils";

interface AddPortalDialogProps {
  open: boolean;
  onClose: () => void;
  portals: Portal[];
  onSelect: (portalId: string) => void;
  onCreate: (name: string) => void;
}

const optionId = (index: number) => `add-portal-option-${index}`;

export const AddPortalDialog: React.FC<AddPortalDialogProps> = ({
  open,
  onClose,
  portals,
  onSelect,
  onCreate,
}) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const choose = useCallback(
    (option: PortalOption | undefined) => {
      if (!option) return;
      if (option.kind === "existing") onSelect(option.portal.id);
      else onCreate(option.name);
      onClose();
    },
    [onClose, onSelect, onCreate],
  );

  const options = useMemo(() => getPortalOptions(query, portals), [query, portals]);

  useEffect(() => {
    if (open) setQuery("");
  }, [open]);

  useEffect(() => setActive(0), [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (options.length ? (i + step + options.length) % options.length : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(options[active]);
    }
  };

  return (
    <Modal open={open} onClose={onClose} ariaLabel={t("editor.addPortal.label")}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          px: "12px",
          height: "40px",
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        <InputBase
          autoFocus
          fullWidth
          placeholder={portals.length ? t("editor.addPortal.find") : t("editor.addPortal.nameNew")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          inputProps={{
            role: "combobox",
            "aria-label": t("editor.addPortal.input"),
            "aria-expanded": true,
            "aria-controls": "add-portal-list",
            "aria-activedescendant": options.length ? optionId(active) : undefined,
          }}
          sx={{ fontSize: "13px" }}
        />
      </Box>
      <Box
        id="add-portal-list"
        role="listbox"
        aria-label={t("editor.addPortal.list")}
        sx={{ maxHeight: "50vh", overflowY: "auto", py: "4px" }}
      >
        {options.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ px: "12px", py: "8px" }}>
            {t("editor.addPortal.empty")}
          </Typography>
        )}
        {options.map((option, index) => {
          const selected = index === active;
          return (
            <Box
              key={option.kind === "existing" ? option.portal.id : "new"}
              id={optionId(index)}
              role="option"
              aria-selected={selected}
              onMouseMove={() => !selected && setActive(index)}
              onClick={() => choose(option)}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                height: "28px",
                px: "12px",
                cursor: "pointer",
                fontSize: "12px",
                backgroundColor: selected ? "tokens.selection" : "transparent",
                color: selected ? "tokens.onSelection" : "text.primary",
              }}
            >
              {option.kind === "existing" ? (
                <NodeKindIcon glyph="portal" sx={{ color: selected ? "inherit" : "tokens.cyan" }} />
              ) : (
                <PlusIcon aria-hidden sx={{ fontSize: "12px" }} />
              )}
              <Box
                component="span"
                sx={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
              >
                {option.kind === "existing" ? option.portal.name : t("editor.addPortal.newPortal", { name: option.name })}
              </Box>
            </Box>
          );
        })}
      </Box>
      <ModalFooter hints={[
          ["↑↓", t("editor.hints.select")],
          ["↵", t("editor.hints.add")],
          ["esc", t("editor.hints.close")],
        ]} />
    </Modal>
  );
};
