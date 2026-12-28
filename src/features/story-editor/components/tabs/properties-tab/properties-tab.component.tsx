import { useTranslation } from "react-i18next";
import React, { useCallback, useMemo, useState } from "react";
import {
  Box,
  Divider,
  FormHelperText,
  InputAdornment,
  SxProps,
  TextField,
  Theme,
} from "@mui/material";
import {
  selectNodes,
  selectStartNodeId,
  selectSelectedNode,
  selectSelectedNodePaths,
  doMarkNodeAsStart,
  doSetEndNode,
  doSetPortalEntry,
  doSetAnchor,
  doSetPortalExit,
  doUpdateNode,
} from "@features/story-editor/store";
import { NodeData } from "@models";
import { useStore } from "@store";
import { AlertDialog, AlertDialogProps, Checkbox, FieldLabel, LabelledField, TagsInput } from "@ui";
import { getAnchorError, getPathlessWarning, getStoryTags, getUnnamedLabel } from "@utils";
import { inputSx, sectionSx } from "../inspector-card/inspector-card.component";
import { useDraftCommit } from "../../../hooks/use-draft-commit";

export const PropertiesTab = () => {
  const { t } = useTranslation();
  const selectedNode = useStore(selectSelectedNode);
  const updateNode = useStore(doUpdateNode);
  const setAnchor = useStore(doSetAnchor);

  const { id, data } = selectedNode;

  const updateData = useCallback(
    (patch: Partial<NodeData>, name: string) =>
      updateNode(id, { data: { ...data, ...patch } }, name),
    [id, data, updateNode],
  );

  return (
    <Box
      sx={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        gap: "14px",
        padding: "14px 12px",
      }}
    >
      <LabelledField label={t("inspector.properties.name")} htmlFor="node-name">
        <TextField
          id="node-name"
          size="small"
          fullWidth
          value={data.name ?? ""}
          placeholder={getUnnamedLabel(selectedNode)}
          onChange={(e) =>
            updateData(
              { name: e.target.value.trim() ? e.target.value : undefined },
              t("undo.renameNode"),
            )
          }
          sx={inputSx}
        />
      </LabelledField>

      {!data.isForkNode && (
        <LabelledField label={t("inspector.properties.delay")} htmlFor="node-delay">
          <Box sx={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <TextField
              id="node-delay"
              type="number"
              size="small"
              value={data.delay ?? ""}
              placeholder="0"
              onChange={(e) => {
                const ms = parseFloat(e.target.value);
                updateData(
                  { delay: !isNaN(ms) && ms > 0 ? Math.round(ms) : undefined },
                  t("undo.updateNodeDelay"),
                );
              }}
              inputProps={{ min: 0, step: 100, "aria-describedby": "node-delay-hint" }}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end" sx={{ "& p": { fontSize: "12px" } }}>
                    {t("inspector.properties.ms")}
                  </InputAdornment>
                ),
              }}
              sx={{
                ...inputSx,
                width: "96px",
                flexShrink: 0,
                "& .MuiInputBase-root": { height: "30px", fontSize: "12px", pr: "10px" },
                "& .MuiInputBase-input": { padding: "0 0 0 10px" },
              }}
            />
            <FormHelperText id="node-delay-hint" sx={{ m: 0, fontSize: "12px" }}>
              {t("inspector.properties.delayHint")}
            </FormHelperText>
          </Box>
        </LabelledField>
      )}

      {(!data.isForkNode || data.portalMembership) && <RoleField />}

      {!data.isForkNode && (
        <>
          <Divider />

          <AnchorField
            nodeId={id}
            anchor={data.anchor}
            onCommit={(anchor) => setAnchor(id, anchor)}
          />

          <TagsField
            tags={data.tags}
            onChange={(tags) => updateData({ tags }, t("undo.updateNodeTags"))}
          />
        </>
      )}
    </Box>
  );
};

const RoleField: React.FC = () => {
  const { t } = useTranslation();
  const selectedNode = useStore(selectSelectedNode);
  const startNodeId = useStore(selectStartNodeId);
  const outgoing = useStore(selectSelectedNodePaths);
  const markNodeAsStart = useStore(doMarkNodeAsStart);
  const setEndNode = useStore(doSetEndNode);
  const setPortalEntry = useStore(doSetPortalEntry);
  const setPortalExit = useStore(doSetPortalExit);

  const [dialog, setDialog] = useState<AlertDialogProps>();

  const { id, data } = selectedNode;
  const isStart = id === startNodeId;

  const markPathless = useCallback(
    (role: "end" | "portal exit", mark: () => void) => {
      const warning = getPathlessWarning(outgoing);
      if (!warning) {
        mark();
        return;
      }
      setDialog({
        title: role === "end" ? t("inspector.properties.markAsEndTitle") : t("inspector.properties.markAsPortalExitTitle"),
        content: warning,
        confirmLabel: role === "end" ? t("inspector.properties.markAsEnd") : t("inspector.properties.markAsPortalExit"),
        onConfirm: mark,
      });
    },
    [outgoing, t],
  );

  return (
    <Box sx={sectionSx}>
      <FieldLabel id="node-role-label">{t("inspector.properties.role")}</FieldLabel>
      <Box
        role="group"
        aria-labelledby="node-role-label"
        sx={{
          display: "flex",
          flexWrap: "wrap",
          columnGap: "18px",
          rowGap: "8px",
          "& .MuiFormControlLabel-root": { flexShrink: 0 },
        }}
      >
        {data.portalMembership ? (
          <>
            <Checkbox
              label={t("inspector.properties.portalEntry")}
              checked={!!data.isPortalEntry}
              onChange={(checked) => setPortalEntry(id, checked)}
            />
            <Checkbox
              label={t("inspector.properties.portalExit")}
              checked={!!data.isPortalExit}
              disabled={!!data.isEndNode}
              onChange={(checked) =>
                checked
                  ? markPathless("portal exit", () => setPortalExit(id, true))
                  : setPortalExit(id, false)
              }
            />
          </>
        ) : (
          <Checkbox
            label={t("inspector.properties.startNode")}
            checked={isStart}
            disabled={isStart || !!data.isEndNode}
            onChange={(checked) => checked && markNodeAsStart(id)}
          />
        )}
        {!data.isForkNode && (
          <Checkbox
            label={t("inspector.properties.endNode")}
            checked={!!data.isEndNode}
            disabled={isStart || !!data.isPortalExit}
            onChange={(checked) =>
              checked ? markPathless("end", () => setEndNode(id, true)) : setEndNode(id, false)
            }
          />
        )}
      </Box>
      <AlertDialog open={!!dialog} dialog={dialog} onClose={() => setDialog(undefined)} />
    </Box>
  );
};

const helperTextSx: SxProps<Theme> = {
  mx: 0,
  fontSize: "12px",
  userSelect: "text",
  wordBreak: "break-all",
};

/** Commits a valid draft on blur, Enter, unmount or save; Escape reverts. */
const AnchorField: React.FC<{
  nodeId: string;
  anchor?: string;
  onCommit: (anchor: string | undefined) => void;
}> = ({ nodeId, anchor, onCommit }) => {
  const { t } = useTranslation();
  const loadCount = useStore((state) => state.loadCount);
  const [lastEdit, setLastEdit] = useState<{ draft: string; from?: string; error: string | null } | null>(null);

  // Undo or redo can change the anchor mid-edit, which leaves the draft stale.
  const edit = lastEdit && lastEdit.from === anchor ? lastEdit : null;
  if (lastEdit && !edit) setLastEdit(null);

  const commit = () => {
    const { story, loadCount: loaded } = useStore.getState();
    const node = story.nodes.find((n) => n.id === nodeId);
    if (!edit || loaded !== loadCount || !node || node.data.anchor !== anchor) return;
    const value = edit.draft.trim();
    const error = value && value !== anchor ? getAnchorError(value, story.nodes, nodeId) : null;
    setLastEdit(error ? { ...edit, error } : null);
    if (!error && value !== (anchor ?? "")) onCommit(value || undefined);
  };

  useDraftCommit(commit);

  return (
    <LabelledField label={t("inspector.properties.anchor")} htmlFor="node-anchor">
      <TextField
        id="node-anchor"
        size="small"
        fullWidth
        value={edit?.draft ?? anchor ?? ""}
        placeholder={t("inspector.properties.none")}
        error={!!edit?.error}
        helperText={edit?.error ?? t("inspector.properties.id", { id: nodeId })}
        FormHelperTextProps={{ sx: helperTextSx }}
        onChange={(e) => setLastEdit({ draft: e.target.value, from: anchor, error: edit?.error ?? null })}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          } else if (e.key === "Escape") {
            setLastEdit(null);
          }
        }}
        sx={inputSx}
      />
    </LabelledField>
  );
};

const TagsField: React.FC<{
  tags?: string[];
  onChange: (tags: string[] | undefined) => void;
}> = ({ tags = [], onChange }) => {
  const { t } = useTranslation();
  const nodes = useStore(selectNodes);
  const options = useMemo(() => getStoryTags(nodes), [nodes]);

  return (
    <LabelledField label={t("inspector.properties.tags")} htmlFor="node-tags">
      <TagsInput id="node-tags" tags={tags} options={options} onChange={onChange} />
    </LabelledField>
  );
};
