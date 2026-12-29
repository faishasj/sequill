import { useTranslation } from "react-i18next";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, Button, ListItemButton, TextField, Typography } from "@mui/material";
import { StoryImage } from "@models";
import { selectSetLayout, useStore } from "@store";
import { Keycap, NodeKindIcon } from "@ui";
import { formatFileSize, getNodeKind, getNodeLabel } from "@utils";
import { selectNodes, selectPortals } from "@features/story-editor/store/selectors";
import { getImageBytes } from "../../../../image-files";
import { useRevealNode } from "../../hooks/use-reveal-node";
import { ROW_HEIGHT } from "../explorer/explorer-rows.component";
import { ImageThumb } from "../image-thumb";

export const ImageEditor: React.FC<{
  draft: StoryImage;
  error: string | null;
  usedIn: string[] | undefined;
  isIcon: boolean;
  onChange: (draft: StoryImage) => void;
  onReplace: () => void;
  onSave: () => void;
  onCancel: () => void;
}> = ({ draft, error, usedIn, isIcon, onChange, onReplace, onSave, onCancel }) => {
  const { t } = useTranslation();
  const nodes = useStore(selectNodes);
  const portals = useStore(selectPortals);
  const revealNode = useRevealNode();
  const setLayout = useStore(selectSetLayout);
  const ref = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState<{ data: string; width: number; height: number } | null>(null);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.nativeEvent.isComposing) return;
      if (e.key === "Escape") {
        e.stopPropagation();
        onCancel();
      } else if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") {
        e.preventDefault();
        onSave();
      }
    },
    [onCancel, onSave],
  );

  const size = useMemo(() => formatFileSize(getImageBytes(draft.data)), [draft.data]);
  const usingNodes = nodes.filter(({ id }) => usedIn?.includes(id));

  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest" });
  }, []);

  return (
    <Box
      ref={ref}
      role="group"
      aria-label={t("images.editNamed", { name: draft.name })}
      onKeyDown={handleKeyDown}
      sx={{
        gridColumn: "1 / -1",
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        gap: "6px",
        mx: "-12px",
        p: "8px 12px",
        backgroundColor: "tokens.raised",
        borderTop: "1px solid",
        borderBottom: "1px solid",
        borderColor: "divider",
        "& .MuiInputBase-root": { height: "24px", fontSize: "12px" },
        "& .MuiButton-root": { minWidth: 0, height: "22px", px: "6px", gap: "6px", fontSize: "11px" },
      }}
    >
      <ImageThumb
        data={draft.data}
        alt={draft.name}
        onLoad={({ currentTarget: { naturalWidth: width, naturalHeight: height } }) =>
          setDimensions({ data: draft.data, width, height })
        }
      />
      <TextField
        autoFocus
        size="small"
        value={draft.name}
        onChange={(e) => onChange({ ...draft, name: e.target.value })}
        error={!!error}
        inputProps={{ "aria-label": t("images.name"), spellCheck: false }}
      />
      {error && (
        <Typography role="alert" sx={{ fontSize: "11px", color: "error.main" }}>
          ! {error}
        </Typography>
      )}
      <Box sx={{ minHeight: "32px", display: "flex", alignItems: "center", gap: "8px" }}>
        <Box sx={{ flex: 1, minWidth: 0, fontSize: "11px", lineHeight: 1.45, color: "text.secondary" }}>
          {draft.file && (
            <Typography noWrap title={draft.file} sx={{ font: "inherit" }}>
              {draft.file}
            </Typography>
          )}
          {dimensions?.data === draft.data && dimensions.width > 0
            ? `${dimensions.width} × ${dimensions.height} (${size})`
            : size}
        </Box>
        <Button variant="text" color="inherit" onClick={onReplace}>
          {t("images.replace")}
        </Button>
      </Box>
      {(isIcon || usingNodes.length > 0) && (
        <Box role="group" aria-label={t("images.usedIn")}>
          <Typography variant="body2" sx={{ fontSize: "12px", lineHeight: "20px" }}>
            {t("images.usedIn")}
          </Typography>
          <Box sx={{ maxHeight: "132px", overflowY: "auto", mx: "-12px" }}>
            {isIcon && (
              <ListItemButton
                onClick={() => setLayout({ sidebarView: "settings", settingsFocus: "icon" })}
                sx={{ height: ROW_HEIGHT, px: "20px", gap: "8px" }}
              >
                <Typography noWrap variant="body2" sx={{ flex: 1, minWidth: 0, fontSize: "12px" }}>
                  {t("images.storyIcon")}
                </Typography>
                <Box component="span" aria-hidden sx={{ color: "text.secondary" }}>
                  ›
                </Box>
              </ListItemButton>
            )}
            {usingNodes.map((node) => {
              const kind = getNodeKind(node);
              return (
                <ListItemButton
                  key={node.id}
                  onClick={() => revealNode(node)}
                  sx={{ height: ROW_HEIGHT, px: "20px", gap: "8px" }}
                >
                  <NodeKindIcon glyph={kind.glyph} sx={{ color: `tokens.${kind.tone}` }} />
                  <Typography noWrap variant="body2" sx={{ flex: 1, minWidth: 0, fontSize: "12px" }}>
                    {getNodeLabel(node, portals)}
                  </Typography>
                  <Box component="span" aria-hidden sx={{ color: "text.secondary" }}>
                    ›
                  </Box>
                </ListItemButton>
              );
            })}
          </Box>
        </Box>
      )}
      <Box sx={{ display: "flex", justifyContent: "flex-end", gap: "4px" }}>
        <Button variant="text" color="inherit" onClick={onCancel} aria-keyshortcuts="Escape">
          <Keycap tone="inherit">esc</Keycap>
          {t("ui.cancel")}
        </Button>
        <Button variant="contained" disableElevation onClick={onSave} aria-keyshortcuts="Enter">
          <Keycap tone="inherit">↵</Keycap>
          {t("explorer.editor.save")}
        </Button>
      </Box>
    </Box>
  );
};
