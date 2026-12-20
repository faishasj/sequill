import { useTranslation } from "react-i18next";
import { MessageKey } from "@i18n";
import React from "react";
import { Box, ButtonBase, Typography } from "@mui/material";
import { CountBadge } from "@ui";
import { PAGE_HOOKS, PageHook, PageHookGroup, StoryHooks, getStoryHookList } from "@utils";

const GROUPS: { id: PageHookGroup; label: MessageKey; empty?: MessageKey }[] = [
  { id: "anchors", label: "run.anchors", empty: "run.anchorsEmpty" },
  { id: "tags", label: "run.tags", empty: "run.tagsEmpty" },
  { id: "variables", label: "run.variables", empty: "run.variablesEmpty" },
  { id: "state", label: "run.state" },
  { id: "page", label: "run.page" },
];

const listSx = { listStyle: "none", m: 0, p: 0 };

export interface HookListProps {
  hooks: StoryHooks;
  onPick: (selector: string) => void;
}

export const HookList: React.FC<HookListProps> = ({ hooks, onPick }) => {
  const { t } = useTranslation();
  const all: PageHook[] = [...getStoryHookList(hooks), ...PAGE_HOOKS];

  return (
    <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", pb: "8px" }}>
      {GROUPS.map((group) => {
        const items = all.filter((hook) => hook.group === group.id);
        const counted = group.empty !== undefined;
        return (
          <React.Fragment key={group.id}>
            <Typography
              variant="subtitle1"
              component="h3"
              sx={{ display: "flex", alignItems: "center", gap: "6px", px: "12px", pt: "8px", pb: "4px", lineHeight: 1.4 }}
            >
              {t(group.label)}
              {counted && items.length > 0 && <CountBadge count={items.length} />}
            </Typography>
            {items.length === 0 ? (
              <Typography sx={{ px: "12px", fontSize: "12px", color: "text.secondary" }}>{t(group.empty)}</Typography>
            ) : (
              <Box component="ul" sx={listSx}>
                {items.map((hook) => (
                  <li key={hook.selector}>
                    <ButtonBase
                      title={hook.detail}
                      onClick={() => onPick(hook.selector)}
                      sx={{
                        width: "100%",
                        height: "22px",
                        px: "12px",
                        gap: "8px",
                        justifyContent: "flex-start",
                        fontSize: "12px",
                        "&:hover, &.Mui-focusVisible": { backgroundColor: "tokens.hover" },
                      }}
                    >
                      <Box component="span" sx={{ flexShrink: 0, maxWidth: "60%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {hook.selector}
                      </Box>
                      <Box
                        component="span"
                        sx={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "text.secondary", textAlign: "left" }}
                      >
                        {hook.detail}
                      </Box>
                    </ButtonBase>
                  </li>
                ))}
              </Box>
            )}
          </React.Fragment>
        );
      })}
    </Box>
  );
};
