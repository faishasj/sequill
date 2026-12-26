import { useTranslation } from "react-i18next";
import React, { useCallback, useState } from "react";
import { Box, List, ListItemButton, Typography } from "@mui/material";
import {
  COUNTER_MAGIC_VARIABLES,
  createVariable,
  LastNodeVariable,
  LastResponseVariable,
  NextNodeVariable,
  ResponseVariable,
  VARIABLE_TYPE,
  Variable,
} from "@models";
import { useStore } from "@store";
import {
  AlertDialog,
  AlertDialogProps,
  CountBadge,
  PencilIcon,
  PlusIcon,
  rowMenuProps,
  TrashIcon,
  useRowMenu,
  VariableIcon,
} from "@ui";
import {
  formatInitialValue,
  fromVariableDraft,
  getVariableDeletionWarning,
  getVariableLabel,
  toVariableDraft,
  VariableDraft,
  VariableDraftError,
} from "@utils";
import { selectStory } from "@features/story-editor/store/selectors";
import {
  doAddVariable,
  doDeleteVariable,
  doReorderVariables,
  doUpdateVariable,
} from "@features/story-editor/store/actions";
import { VariableEditor } from "./variable-editor.component";
import {
  EmptyRow,
  GroupToggle,
  HOVER_ROW_SX,
  indent,
  ROW_HEIGHT,
  RowAction,
  RowActions,
  SectionHeader,
  SortableItem,
  SortableList,
} from "./explorer-rows.component";

/** `ButtonResponseVariable` and `ThisNodeVariable` are left out: they share a listed variable's slot and prose name. */
const BUILT_IN_VARIABLES: Variable[] = [
  ResponseVariable,
  LastResponseVariable,
  LastNodeVariable,
  NextNodeVariable,
  ...COUNTER_MAGIC_VARIABLES,
];

const VariableName: React.FC<{ variable: Variable }> = ({ variable }) => (
  <>
    <VariableIcon type={variable.type} size="small" />
    <Typography noWrap variant="body2" sx={{ flex: 1, minWidth: 0, fontSize: "12px" }}>
      {getVariableLabel(variable)}
    </Typography>
  </>
);

export const VariablesSection: React.FC<{
  isOpen: (key: string) => boolean;
  toggle: (key: string) => void;
  open: (key: string) => void;
}> = ({ isOpen, toggle, open }) => {
  const { t } = useTranslation();
  const story = useStore(selectStory);
  const addVariable = useStore(doAddVariable);
  const updateVariable = useStore(doUpdateVariable);
  const deleteVariable = useStore(doDeleteVariable);
  const reorderVariables = useStore(doReorderVariables);

  const [draft, setDraft] = useState<VariableDraft | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState<VariableDraftError | null>(null);
  const [dialog, setDialog] = useState<AlertDialogProps | null>(null);
  const { open: openMenu, element: menu } = useRowMenu();

  const edit = useCallback((next: VariableDraft | null, creating = false) => {
    setDraft(next);
    setIsNew(creating);
    setError(null);
  }, []);

  const startNew = useCallback(() => {
    open("variables");
    edit(toVariableDraft(createVariable(VARIABLE_TYPE.TEXT)), true);
  }, [open, edit]);

  const save = useCallback(() => {
    if (!draft) return;
    const result = fromVariableDraft(draft, story.variables);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    if (isNew) addVariable(result.variable);
    else updateVariable(result.variable.id, result.variable, t("undo.editVariable"));
    edit(null);
  }, [draft, isNew, story.variables, addVariable, updateVariable, edit, t]);

  const change = useCallback((next: VariableDraft) => {
    setDraft(next);
    setError(null);
  }, []);

  const remove = useCallback(
    (variable: Variable) => {
      const confirm = () => {
        if (draft?.id === variable.id) edit(null);
        deleteVariable(variable.id);
      };
      const warning = getVariableDeletionWarning(story, variable.id);
      if (!warning) {
        confirm();
        return;
      }
      setDialog({
        title: t("explorer.deleteVariableTitle", { name: getVariableLabel(variable) }),
        content: warning,
        confirmLabel: t("explorer.deleteVariable"),
        onConfirm: confirm,
      });
    },
    [draft, story, deleteVariable, edit, t],
  );

  const variables = story.variables;

  const sectionOpen = isOpen("variables");
  const builtInOpen = isOpen("builtIn");

  const editor = draft && (
    <VariableEditor
      draft={draft}
      isNew={isNew}
      error={error}
      onChange={change}
      onSave={save}
      onCancel={() => edit(null)}
    />
  );

  return (
    <>
      <SectionHeader
        title={t("explorer.variables")}
        open={sectionOpen}
        onToggle={() => toggle("variables")}
        count={story.variables.length}
        onMenu={(position) =>
          openMenu([{ label: t("explorer.newVariable"), action: startNew }], position)
        }
      >
        <RowAction label={t("explorer.newVariable")} onClick={startNew}>
          <PlusIcon />
        </RowAction>
      </SectionHeader>
      {sectionOpen && (
        <List dense disablePadding sx={{ flex: 1, minHeight: 0, overflowY: "auto", pb: "8px" }}>
          <Box sx={{ height: ROW_HEIGHT, display: "flex", alignItems: "center", pl: "10px", gap: "8px", color: "text.secondary" }}>
            <GroupToggle
              open={builtInOpen}
              onToggle={() => toggle("builtIn")}
              label={builtInOpen ? t("explorer.collapseBuiltIn") : t("explorer.expandBuiltIn")}
            />
            <Typography variant="body2" sx={{ fontSize: "12px", color: "inherit" }}>
              {t("explorer.builtIn")}
            </Typography>
            <Box component="span" sx={{ fontSize: "11px" }}>
              <CountBadge count={BUILT_IN_VARIABLES.length} />
            </Box>
          </Box>
          {builtInOpen &&
            BUILT_IN_VARIABLES.map((variable) => (
              <Box
                key={variable.name}
                sx={{ height: ROW_HEIGHT, display: "flex", alignItems: "center", gap: "8px", pl: indent(2), pr: "12px" }}
              >
                <VariableName variable={variable} />
              </Box>
            ))}
          {isNew && editor}
          <SortableList id="variables" onMove={reorderVariables}>
            {variables.map((variable, index) => (
              <SortableItem
                key={variable.id}
                id={variable.id}
                index={index}
                disabled={!!draft || variables.length < 2}
              >
                {(handleProps) =>
                  !isNew && draft?.id === variable.id ? (
                    editor
                  ) : (
                    <Box
                      {...handleProps}
                      {...rowMenuProps((position) =>
                        openMenu(
                          [
                            { label: t("explorer.editVariable"), action: () => edit(toVariableDraft(variable)) },
                            { label: t("explorer.deleteVariable"), action: () => remove(variable) },
                          ],
                          position,
                        ),
                      )}
                      sx={HOVER_ROW_SX}
                    >
                      <ListItemButton
                        onClick={() => edit(toVariableDraft(variable))}
                        sx={{
                          flex: 1,
                          minWidth: 0,
                          height: "100%",
                          pl: indent(1),
                          pr: "8px",
                          gap: "8px",
                          "&:hover": { backgroundColor: "transparent" },
                        }}
                      >
                        <VariableName variable={variable} />
                        <Typography
                          noWrap
                          variant="body2"
                          sx={{ maxWidth: "40%", fontSize: "12px", color: "text.secondary" }}
                        >
                          {formatInitialValue(variable)}
                        </Typography>
                      </ListItemButton>
                      <RowActions>
                        <RowAction label={t("explorer.editVariableNamed", { name: variable.name })} onClick={() => edit(toVariableDraft(variable))}>
                          <PencilIcon />
                        </RowAction>
                        <RowAction label={t("explorer.deleteVariableNamed", { name: variable.name })} onClick={() => remove(variable)}>
                          <TrashIcon />
                        </RowAction>
                      </RowActions>
                    </Box>
                  )
                }
              </SortableItem>
            ))}
          </SortableList>
          {variables.length === 0 && !isNew && (
            <EmptyRow depth={1}>{t("explorer.noVariables")}</EmptyRow>
          )}
        </List>
      )}
      <AlertDialog open={!!dialog} dialog={dialog} onClose={() => setDialog(null)} />
      {menu}
    </>
  );
};
