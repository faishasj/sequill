import { useTranslation } from "react-i18next";
import { t as translate } from "@i18n";
import React from "react";
import { Autocomplete, Box, IconButton, TextField, Tooltip, useTheme } from "@mui/material";
import { Node } from "@models";
import {
  RunPane,
  selectLayout,
  selectToggleRunPane,
  useStore,
} from "@store";
import {
  selectNodes,
  selectPortals,
} from "@features/story-editor/store/selectors";
import {
  BracesIcon,
  CloseIcon,
  CodeIcon,
  CountBadge,
  ExternalLinkIcon,
  NodeKindIcon,
  ReloadIcon,
  SelectCaret,
  SlidersIcon,
  StripToggle,
  UndoIcon,
  VolumeIcon,
  VolumeMutedIcon,
} from "@ui";
import { getNodeKind, getNodeLabel } from "@utils";
import { commandSpec } from "@features/commands/command-specs";
import { useRun } from "../run-provider/run-provider.component";

const PANES: { id: RunPane; label: string; subject: string; icon: React.ReactNode }[] = [
  {
    id: "variables",
    get label() {
      return translate("run.variables");
    },
    get subject() {
      return translate("run.subjectVariables");
    },
    icon: <SlidersIcon sx={{ fontSize: "12px" }} />,
  },
  {
    id: "style",
    get label() {
      return translate("run.style");
    },
    get subject() {
      return translate("run.subjectStyle");
    },
    icon: <CodeIcon sx={{ fontSize: "12px" }} />,
  },
  {
    id: "script",
    get label() {
      return translate("run.script");
    },
    get subject() {
      return translate("run.subjectScript");
    },
    icon: <BracesIcon sx={{ fontSize: "12px" }} />,
  },
];

const stripButtonSx = {
  width: "28px",
  height: "26px",
  p: 0,
  color: "text.primary",
  "& .MuiSvgIcon-root": { fontSize: "18px" },
};

const NodeOptionIcon: React.FC<{ node: Node }> = ({ node }) => {
  const theme = useTheme();
  const kind = getNodeKind(node);
  return (
    <NodeKindIcon
      glyph={kind.glyph}
      sx={{ color: theme.palette.tokens[kind.tone], flexShrink: 0, '[aria-selected="true"] &': { color: "inherit" } }}
    />
  );
};

export interface RunControlsProps {
  onPopOut?: () => void;
  onDock?: () => void;
}

export const RunControls: React.FC<RunControlsProps> = ({ onPopOut, onDock }) => {
  const { t } = useTranslation();
  const nodes = useStore(selectNodes);
  const portals = useStore(selectPortals);
  const { runPane } = useStore(selectLayout);
  const toggleRunPane = useStore(selectToggleRunPane);
  const run = useRun();

  const currentNodeId = run.state?.currentNodeId;
  const currentNode = nodes.find((node) => node.id === currentNodeId) ?? null;

  return (
    <Box
      sx={{ flex: "1 0 auto", display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "4px", mr: "4px" }}
    >
      {run.state && (
        <>
          <Tooltip title={commandSpec("run.restart").label}>
            <IconButton aria-label={commandSpec("run.restart").label} onClick={run.restart} sx={stripButtonSx}>
              <ReloadIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title={t("run.stepBack")}>
            <span>
              <IconButton
                aria-label={t("run.stepBack")}
                onClick={run.stepBack}
                disabled={!run.canStepBack}
                sx={stripButtonSx}
              >
                <UndoIcon />
              </IconButton>
            </span>
          </Tooltip>
          {run.hasSounds && (
            <Tooltip title={t(run.muted ? "run.unmute" : "run.mute")}>
              <IconButton
                aria-label={t("run.mute")}
                aria-pressed={run.muted}
                onClick={() => run.setMuted(!run.muted)}
                sx={stripButtonSx}
              >
                {run.muted ? <VolumeMutedIcon /> : <VolumeIcon />}
              </IconButton>
            </Tooltip>
          )}
          <Autocomplete
            size="small"
            options={nodes}
            value={currentNode}
            onChange={(_e, node) => node && run.jumpTo(node.id)}
            getOptionLabel={(node) => getNodeLabel(node, portals)}
            isOptionEqualToValue={(option, value) => option.id === value.id}
            renderOption={(params, node) => {
              const { key, ...props } = params as React.HTMLAttributes<HTMLLIElement> & { key: string };
              return (
                <Box component="li" key={key} {...props} sx={{ gap: "8px" }}>
                  <NodeOptionIcon node={node} />
                  <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {getNodeLabel(node, portals)}
                  </Box>
                </Box>
              );
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                placeholder={t("run.goToNode")}
                inputProps={{ ...params.inputProps, "aria-label": t("run.goToNodeLabel") }}
                InputProps={{
                  ...params.InputProps,
                  startAdornment: currentNode && <NodeOptionIcon node={currentNode} />,
                  endAdornment: <SelectCaret />,
                }}
              />
            )}
            openOnFocus
            selectOnFocus
            slotProps={{ popper: { placement: "bottom-start", sx: { minWidth: "280px" } } }}
            sx={{
              flex: "1 1 80px",
              maxWidth: "180px",
              "& .MuiAutocomplete-inputRoot": {
                height: "22px",
                gap: "6px",
                padding: "0 8px !important",
                fontSize: "11px",
                backgroundColor: "tokens.input",
              },
              "& .MuiAutocomplete-inputRoot .MuiAutocomplete-input": { padding: "0 !important" },
            }}
          />
          <Box aria-hidden sx={{ width: "1px", height: "16px", mx: "4px", backgroundColor: "divider" }} />
          <Box role="group" aria-label={t("run.sidePane")} sx={{ display: "flex", gap: "4px" }}>
            {PANES.map((pane) => {
              const pressed = runPane === pane.id;
              return (
                <StripToggle
                  key={pane.id}
                  pressed={pressed}
                  title={t(pressed ? "run.hide" : "run.show", { subject: pane.subject })}
                  onClick={() => toggleRunPane(pane.id)}
                >
                  {pane.icon}
                  {pane.label}
                  {pane.id === "script" && run.scriptErrors.length > 0 && (
                    <CountBadge count={run.scriptErrors.length} />
                  )}
                </StripToggle>
              );
            })}
          </Box>
        </>
      )}
      {onPopOut && (
        <Tooltip title={commandSpec("run.popOut").label}>
          <IconButton
            aria-label={commandSpec("run.popOut").label}
            onClick={onPopOut}
            sx={{ ...stripButtonSx, ml: "4px", color: "text.secondary" }}
          >
            <ExternalLinkIcon />
          </IconButton>
        </Tooltip>
      )}
      {onDock && (
        <Tooltip title={commandSpec("run.dock").label}>
          <IconButton
            aria-label={commandSpec("run.dock").label}
            onClick={onDock}
            sx={{ ...stripButtonSx, ml: "4px", color: "text.secondary" }}
          >
            <CloseIcon />
          </IconButton>
        </Tooltip>
      )}
    </Box>
  );
};
