import { useTranslation } from "react-i18next";
import { t as translate } from "@i18n";
import React, { useCallback, useMemo, useState } from "react";
import { Box, IconButton, ListItemButton, Tooltip, Typography } from "@mui/material";
import { selectEditRunPane, selectLayout, selectSetLayout, useStore } from "@store";
import {
  BookOpenIcon,
  BracesIcon,
  CircleCheckSolidIcon,
  CodeIcon,
  CollapseIcon,
  CountBadge,
  ExpandIcon,
  MusicIcon,
  NodeKindIcon,
  SeverityIcon,
  StripToggle,
  VariableIcon,
} from "@ui";
import {
  getNodeKind,
  getNodeLabel,
  getVariableLabel,
  Problem,
  ProblemGroup,
  ProblemSeverity,
  ProblemSubject,
} from "@utils";
import {
  doClearSelectedNode,
  doSetActivePortalId,
  selectNodes,
  selectPortals,
  selectProblemCounts,
  selectProblemGroups,
  selectSounds,
  selectStartNodeId,
  selectVariables,
} from "@features/story-editor/store";
import { useRevealNode } from "../../hooks/use-reveal-node";
import { GroupToggle, indent, ROW_HEIGHT } from "../explorer/explorer-rows.component";

const SEVERITIES: ProblemSeverity[] = ["error", "warning"];

interface SubjectLabel {
  icon: React.ReactNode;
  label: string;
  detail?: string;
  tag?: string;
  tagColor?: string;
}

const useSubjectLabel = () => {
  const nodes = useStore(selectNodes);
  const portals = useStore(selectPortals);
  const variables = useStore(selectVariables);
  const sounds = useStore(selectSounds);
  const startNodeId = useStore(selectStartNodeId);

  return useCallback(
    (subject: ProblemSubject): SubjectLabel | null => {
      switch (subject.kind) {
        case "story":
          return { icon: <BookOpenIcon sx={{ fontSize: "12px", color: "text.secondary" }} />, label: translate("problems.panel.story") };
        case "css":
          return { icon: <CodeIcon sx={{ fontSize: "12px", color: "text.secondary" }} />, label: translate("problems.panel.customCss") };
        case "script":
          return { icon: <BracesIcon sx={{ fontSize: "12px", color: "text.secondary" }} />, label: translate("problems.panel.script") };
        case "node": {
          const node = nodes.find((n) => n.id === subject.nodeId);
          if (!node) return null;
          const kind = getNodeKind({ data: { ...node.data, isStartNode: node.id === startNodeId } });
          return {
            icon: <NodeKindIcon glyph={kind.glyph} sx={{ color: `tokens.${kind.tone}` }} />,
            label: getNodeLabel(node, portals),
            detail: portals.find((p) => p.id === node.data.portalMembership)?.name,
            tag: kind.tag,
            tagColor: `tokens.${kind.tone}`,
          };
        }
        case "portal": {
          const portal = portals.find((p) => p.id === subject.portalId);
          if (!portal) return null;
          return {
            icon: <NodeKindIcon glyph="portal" sx={{ color: "tokens.cyan" }} />,
            label: portal.name,
            tag: translate("problems.panel.portalTag"),
            tagColor: "tokens.cyan",
          };
        }
        case "variable": {
          const variable = variables.find((v) => v.id === subject.variableId);
          if (!variable) return null;
          return {
            icon: <VariableIcon type={variable.type} size="small" />,
            label: getVariableLabel(variable),
            tag: translate("problems.panel.variableTag"),
            tagColor: "text.secondary",
          };
        }
        case "sound": {
          const sound = sounds.find((s) => s.id === subject.soundId);
          if (!sound) return null;
          return {
            icon: <MusicIcon sx={{ fontSize: "12px", color: "tokens.cyan" }} />,
            label: sound.name,
            tag: translate("problems.panel.soundTag"),
            tagColor: "text.secondary",
          };
        }
      }
    },
    [nodes, portals, variables, sounds, startNodeId],
  );
};

const useGoToSubject = () => {
  const nodes = useStore(selectNodes);
  const setLayout = useStore(selectSetLayout);
  const setActivePortalId = useStore(doSetActivePortalId);
  const clearSelectedNode = useStore(doClearSelectedNode);
  const editRunPane = useStore(selectEditRunPane);
  const revealNode = useRevealNode();

  return useCallback(
    (subject: ProblemSubject, tab?: Problem["tab"]) => {
      switch (subject.kind) {
        case "node": {
          const node = nodes.find((n) => n.id === subject.nodeId);
          if (!node) return;
          revealNode(node);
          if (tab) setLayout({ inspectorTab: tab });
          return;
        }
        case "portal":
          setActivePortalId(subject.portalId);
          clearSelectedNode();
          return;
        case "variable":
          setLayout({ sidebarView: "explorer", explorerFocus: "variables" });
          return;
        case "sound":
          setLayout({ sidebarView: "explorer", explorerFocus: "sounds" });
          return;
        case "story":
          setActivePortalId(null);
          return;
        case "css":
          editRunPane("style");
          return;
        case "script":
          editRunPane("script");
          return;
      }
    },
    [nodes, revealNode, setLayout, setActivePortalId, clearSelectedNode, editRunPane],
  );
};

const useVisibleGroups = () => {
  const groups = useStore(selectProblemGroups);
  const { problemFilter } = useStore(selectLayout);
  const subjectLabel = useSubjectLabel();

  return useMemo(
    () =>
      groups.flatMap((group) => {
        const problems = group.problems.filter((p) => problemFilter[p.severity]);
        const subject = subjectLabel(group.subject);
        return problems.length > 0 && subject ? [{ group: { ...group, problems }, subject }] : [];
      }),
    [groups, problemFilter, subjectLabel],
  );
};

const CollapseAllToggle: React.FC = () => {
  const { t } = useTranslation();
  const { collapsedProblemGroups } = useStore(selectLayout);
  const setLayout = useStore(selectSetLayout);
  const visible = useVisibleGroups();

  if (visible.length === 0) return null;
  const keys = visible.map(({ group }) => group.key);
  const allCollapsed = keys.every((key) => collapsedProblemGroups.includes(key));
  const label = allCollapsed ? t("problems.panel.expandAll") : t("problems.panel.collapseAll");

  return (
    <Tooltip title={label}>
      <IconButton
        aria-label={label}
        onClick={() =>
          setLayout({
            collapsedProblemGroups: allCollapsed
              ? collapsedProblemGroups.filter((key) => !keys.includes(key))
              : [...new Set([...collapsedProblemGroups, ...keys])],
          })
        }
        sx={{ width: "24px", height: "22px", p: 0 }}
      >
        {allCollapsed ? <ExpandIcon sx={{ fontSize: "12px" }} /> : <CollapseIcon sx={{ fontSize: "12px" }} />}
      </IconButton>
    </Tooltip>
  );
};

export const ProblemFilters: React.FC = () => {
  const { t } = useTranslation();
  const counts = useStore(selectProblemCounts);
  const { problemFilter } = useStore(selectLayout);
  const setLayout = useStore(selectSetLayout);

  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: "4px", mr: "4px" }}>
      <CollapseAllToggle />
      {SEVERITIES.map((severity) => {
        const shown = problemFilter[severity];
        const count = severity === "error" ? counts.errors : counts.warnings;
        return (
          <StripToggle
            key={severity}
            pressed={shown}
            title={
              severity === "error"
                ? t(shown ? "problems.panel.hideErrors" : "problems.panel.showErrors")
                : t(shown ? "problems.panel.hideWarnings" : "problems.panel.showWarnings")
            }
            aria-label={t(severity === "error" ? "counts.errors" : "counts.warnings", { count })}
            onClick={() => setLayout({ problemFilter: { ...problemFilter, [severity]: !shown } })}
          >
            <SeverityIcon severity={severity} inherit={!shown || count === 0} />
            {count}
          </StripToggle>
        );
      })}
    </Box>
  );
};

const GroupRows: React.FC<{
  group: ProblemGroup;
  open: boolean;
  onToggle: () => void;
  selectedKey: string | null;
  onSelect: (key: string, problem?: Problem) => void;
  subject: SubjectLabel;
}> = ({ group, open, onToggle, selectedKey, onSelect, subject }) => (
  <Box component="li">
    <Box sx={{ display: "flex", alignItems: "center", pl: "6px" }}>
      <GroupToggle open={open} onToggle={onToggle} label={translate(open ? "problems.panel.collapse" : "problems.panel.expand", { name: subject.label })} />
      <ListItemButton
        selected={selectedKey === group.key}
        onClick={() => onSelect(group.key)}
        sx={{
          height: ROW_HEIGHT,
          pl: "2px",
          pr: "12px",
          gap: "8px",
          "&.Mui-selected *": { color: "inherit" },
        }}
      >
        {subject.icon}
        <Typography noWrap variant="body2" sx={{ minWidth: 0, fontSize: "12px" }}>
          {subject.label}
        </Typography>
        {subject.detail && (
          <Typography noWrap variant="body2" color="text.secondary" sx={{ minWidth: 0, fontSize: "12px" }}>
            · {subject.detail}
          </Typography>
        )}
        {subject.tag && (
          <Box component="span" sx={{ flexShrink: 0, fontSize: "10px", color: subject.tagColor }}>
            {subject.tag}
          </Box>
        )}
        <Box sx={{ flex: 1 }} />
        <Typography variant="overline" component="span" sx={{ flexShrink: 0, lineHeight: 1 }}>
          <CountBadge count={group.problems.length} />
        </Typography>
      </ListItemButton>
    </Box>
    {open && (
      <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none" }}>
        {group.problems.map((problem) => {
          const key = `${group.key}|${problem.message}`;
          const selected = selectedKey === key;
          return (
            <Box component="li" key={key}>
              <ListItemButton
                selected={selected}
                onClick={() => onSelect(key, problem)}
                sx={{ height: ROW_HEIGHT, pl: indent(2), pr: "12px", gap: "8px" }}
              >
                <SeverityIcon severity={problem.severity} inherit={selected} />
                <Typography noWrap variant="body2" sx={{ fontSize: "12px" }}>
                  {problem.message}
                </Typography>
              </ListItemButton>
            </Box>
          );
        })}
      </Box>
    )}
  </Box>
);

export const ProblemsPanel: React.FC = () => {
  const { t } = useTranslation();
  const groups = useStore(selectProblemGroups);
  const counts = useStore(selectProblemCounts);
  const { problemFilter, collapsedProblemGroups } = useStore(selectLayout);
  const setLayout = useStore(selectSetLayout);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const goTo = useGoToSubject();
  const visible = useVisibleGroups();

  const toggle = useCallback(
    (key: string) =>
      setLayout({
        collapsedProblemGroups: collapsedProblemGroups.includes(key)
          ? collapsedProblemGroups.filter((k) => k !== key)
          : [...collapsedProblemGroups, key],
      }),
    [collapsedProblemGroups, setLayout],
  );

  const hidden = [
    !problemFilter.error && counts.errors > 0 ? t("counts.errors", { count: counts.errors }) : null,
    !problemFilter.warning && counts.warnings > 0 ? t("counts.warnings", { count: counts.warnings }) : null,
  ].filter(Boolean);

  if (groups.length === 0) {
    return (
      <Typography
        variant="body2"
        color="text.secondary"
        sx={{ display: "flex", alignItems: "center", gap: "8px", p: "12px 16px", fontSize: "12px" }}
      >
        <CircleCheckSolidIcon sx={{ fontSize: "12px", color: "tokens.green" }} />
        {t("problems.panel.none")}
      </Typography>
    );
  }

  return (
    <Box
      component="ul"
      aria-label={t("problems.panel.problems")}
      sx={{ height: "100%", boxSizing: "border-box", overflowY: "auto", m: 0, py: "4px", px: 0, listStyle: "none" }}
    >
      {visible.map(({ group, subject }) => (
        <GroupRows
          key={group.key}
          group={group}
          subject={subject}
          open={!collapsedProblemGroups.includes(group.key)}
          onToggle={() => toggle(group.key)}
          selectedKey={selectedKey}
          onSelect={(key, problem) => {
            setSelectedKey(key);
            goTo(group.subject, problem?.tab);
          }}
        />
      ))}
      {hidden.length > 0 && (
        <Typography
          component="li"
          variant="body2"
          color="text.secondary"
          sx={{ height: ROW_HEIGHT, display: "flex", alignItems: "center", px: "12px", fontSize: "12px" }}
        >
          {hidden.length === 2
            ? t("problems.panel.hiddenTwo", { first: hidden[0], second: hidden[1] })
            : t("problems.panel.hiddenOne", { first: hidden[0] })}
        </Typography>
      )}
    </Box>
  );
};
