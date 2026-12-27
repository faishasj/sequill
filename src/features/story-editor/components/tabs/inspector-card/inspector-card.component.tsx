import { useTranslation } from "react-i18next";
import { t as translate } from "@i18n";
import React, { useEffect, useRef } from "react";
import { Box, IconButton, MenuItem, SxProps, Theme, Typography } from "@mui/material";
import { DraggableProvidedDragHandleProps } from "@hello-pangea/dnd";
import {
  CheckIcon,
  ComparatorSelect,
  ContextMenuPosition,
  CopyIcon,
  DragIndicatorIcon,
  FunctionSelect,
  OutlinedSelect,
  rowMenuProps,
  SelectCaret,
  TrashIcon,
  ValueSelect,
  VariableSelect,
} from "@ui";
import {
  COMPARATOR,
  CONNECTIVE,
  CONNECTIVE_LABEL,
  Condition,
  LinkResponseVariable,
  Connectives,
  NodeButton,
  Value,
  Variable,
  VARIABLE_TYPE,
  VisitsVariable,
  isFunctionCondition,
} from "@models";
import { selectNodes, selectPortals, selectScriptFunctionNames } from "@features/story-editor/store";
import { useStore } from "@store";
import { getComparatorRightHandType, getNodeLabel, getVariableLabel, isEditableTarget, isSameVariableType } from "@utils";

export const sectionSx: SxProps<Theme> = { display: "flex", flexDirection: "column", gap: "8px" };

export const smallButtonSx: SxProps<Theme> = {
  height: "22px",
  minWidth: 0,
  padding: "0 6px",
  fontSize: "11px",
  color: "text.primary",
};

export const iconButtonSx = {
  flexShrink: 0,
  width: "24px",
  height: "26px",
  color: "text.secondary",
};

export const fieldRowSx: SxProps<Theme> = {
  display: "flex",
  alignItems: "center",
  gap: "4px",
  "& .MuiInputBase-root": { height: "26px", fontSize: "12px" },
  "& .MuiSelect-select": { padding: "0 6px !important" },
  "& .MuiAutocomplete-root .MuiAutocomplete-inputRoot": { padding: "0 8px" },
  "& .MuiAutocomplete-root .MuiInputBase-input": { padding: "0 !important" },
};

export const ruleSx: SxProps<Theme> = { flex: 1, borderTop: "1px dashed", borderColor: "divider" };

export const CardLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Typography variant="subtitle1" component="span" sx={{ lineHeight: 1.4 }}>
    {children}
  </Typography>
);

export const inputSx: SxProps<Theme> = {
  "& .MuiInputBase-root": { height: "30px", fontSize: "12px" },
  "& .MuiInputBase-input": { padding: "0 10px" },
};

export const Field: React.FC<{ grow?: number; children: React.ReactNode }> = ({
  grow = 1,
  children,
}) => (
  <Box sx={{ flex: `${grow} 1 0`, minWidth: 0, "& > *": { width: "100%" } }}>{children}</Box>
);

export const pastedSx = { outline: "1px solid", outlineColor: "tokens.accentText", borderColor: "tokens.accentText" };

/** Leaves out fields, and menus the card opened, whose events React bubbles here through their portals. */
const cardMenuProps = (onMenu: (position: ContextMenuPosition) => void) => {
  const { onContextMenu, onKeyDown } = rowMenuProps(onMenu);
  const isOnCard = (e: React.SyntheticEvent<HTMLElement>) =>
    e.currentTarget.contains(e.target as HTMLElement) && !isEditableTarget(e.target);
  return {
    onContextMenu: (e: React.MouseEvent<HTMLElement>) => {
      if (isOnCard(e)) onContextMenu(e);
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      if (isOnCard(e)) onKeyDown(e);
    },
  };
};

export const CardButtons: React.FC<{
  copyLabel: string;
  isCopied: boolean;
  onCopy: () => void;
  deleteLabel: string;
  onDelete: () => void;
}> = ({ copyLabel, isCopied, onCopy, deleteLabel, onDelete }) => (
  <Box sx={{ display: "flex", flexShrink: 0, marginLeft: "auto" }}>
    <IconButton
      aria-label={isCopied ? translate("inspector.card.copied") : copyLabel}
      onClick={onCopy}
      sx={{ ...iconButtonSx, height: "28px", ...(isCopied && { color: "tokens.green" }) }}
    >
      {isCopied ? <CheckIcon sx={{ fontSize: "12px" }} /> : <CopyIcon sx={{ fontSize: "12px" }} />}
    </IconButton>
    <IconButton aria-label={deleteLabel} onClick={onDelete} sx={{ ...iconButtonSx, width: "28px", height: "28px" }}>
      <TrashIcon sx={{ fontSize: "12px" }} />
    </IconButton>
  </Box>
);

export const InspectorCard: React.FC<{
  dragLabel: string;
  dragHandleProps?: DraggableProvidedDragHandleProps | null;
  isDragging: boolean;
  isPasted: boolean;
  onMenu: (position: ContextMenuPosition) => void;
  header: React.ReactNode;
  children: React.ReactNode;
}> = ({ dragLabel, dragHandleProps, isDragging, isPasted, onMenu, header, children }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (isPasted) ref.current?.scrollIntoView({ block: "nearest" });
  }, [isPasted]);
  return (
    <Box
      ref={ref}
      {...cardMenuProps(onMenu)}
      sx={{
        border: "1px solid",
        borderColor: isDragging ? "tokens.accentText" : "tokens.borderStrong",
        backgroundColor: "background.paper",
        ...(isPasted && pastedSx),
      }}
    >
      <Box
        sx={{
          height: "30px",
          boxSizing: "border-box",
          display: "flex",
          alignItems: "center",
          gap: "6px",
          paddingLeft: "4px",
          backgroundColor: "tokens.raised",
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        <Box
          {...dragHandleProps}
          aria-label={dragLabel}
          sx={{ display: "flex", color: "text.secondary", cursor: "grab" }}
        >
          <DragIndicatorIcon sx={{ fontSize: "12px" }} />
        </Box>
        {header}
      </Box>
      {children}
    </Box>
  );
};

const KEY_VARIABLE_TYPES = [VARIABLE_TYPE.TEXT, VARIABLE_TYPE.NUMBER, VARIABLE_TYPE.NODE];

/** The key of a map entry: typed text (which can hold `{{name}}`s) or a picked variable, stored as `{{id}}`. */
export const KeyField: React.FC<{
  value: string | undefined;
  variables: Variable[];
  onChange: (key: string) => void;
}> = ({ value, variables, onChange }) => (
  <Field grow={0.8}>
    <ValueSelect
      value={value ?? ""}
      variables={variables}
      variableTypes={KEY_VARIABLE_TYPES}
      placeholder={translate("inspector.card.key")}
      onChange={(key) => onChange(String(key))}
    />
  </Field>
);

/** Store node IDs or `{{id}}` for a node variable. */
const NodeField: React.FC<{
  value: string | undefined;
  variables: Variable[];
  grow?: number;
  onChange: (value: string) => void;
}> = ({ value, variables, grow, onChange }) => {
  const { t } = useTranslation();
  const nodes = useStore(selectNodes);
  const portals = useStore(selectPortals);
  const options = [
    ...variables
      .filter((v) => v.type === VARIABLE_TYPE.NODE)
      .map((v) => ({ key: `{{${v.id}}}`, label: getVariableLabel(v) })),
    ...nodes.map((n) => ({ key: n.id, label: getNodeLabel(n, portals) })),
  ];
  const selected = options.find((o) => o.key === value);
  return (
    <Field grow={grow}>
      <OutlinedSelect
        value={selected ? selected.key : ""}
        displayEmpty
        onChange={(e) => onChange(e.target.value as string)}
        renderValue={() => (
          <>
            <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {selected ? selected.label : value ? t("inspector.card.deletedNode") : t("inspector.card.node")}
            </Box>
            <SelectCaret />
          </>
        )}
        inputProps={{ "aria-label": t("inspector.card.node") }}
        sx={{ width: "100%" }}
      >
        {options.map((o) => (
          <MenuItem key={o.key} value={o.key}>
            {o.label}
          </MenuItem>
        ))}
      </OutlinedSelect>
    </Field>
  );
};

/** The `key` for a row switched to this variable: blank on a map, absent otherwise. */
export const keyFor = (variableId: string, variables: Variable[]): string | undefined =>
  variables.some((v) => v.id === variableId && v.type === VARIABLE_TYPE.MAP) ? "" : undefined;

export const withoutSelfReference = <T extends Value | undefined>(variableId: string, value: T): T | "" =>
  value === `{{${variableId}}}` ? "" : value;

export const blankCondition = (): Condition => ({
  id: crypto.randomUUID(),
  variable: "",
  connective: CONNECTIVE.AND,
  comparator: "" as COMPARATOR,
  value: "",
});

/** Splits conditions at each `or`, matching the runtime: `and` binds tighter. */
const groupConditions = (conditions: Condition[]) =>
  conditions.reduce<{ condition: Condition; index: number }[][]>((groups, condition, index) => {
    if (index === 0 || condition.connective === CONNECTIVE.OR) groups.push([]);
    groups[groups.length - 1].push({ condition, index });
    return groups;
  }, []);

/** Fields of a variable test, cleared when a condition becomes a function condition. */
const NO_VARIABLE_TEST: Partial<Condition> = {
  variable: undefined,
  key: undefined,
  comparator: undefined,
  value: undefined,
  choice: undefined,
};

const VariableTestFields: React.FC<{
  condition: Condition;
  variable: Variable | undefined;
  variableList: Variable[];
  buttons?: NodeButton[];
  functions: string[];
  onUpdate: (data: Partial<Condition>) => void;
}> = ({ condition: c, variable, variableList, buttons, functions, onUpdate }) => {
  const rightHandType = getComparatorRightHandType(variable?.type, c.comparator, variable?.valueType);
  return (
    <>
      {variable?.id === VisitsVariable.id ? (
        <NodeField value={c.key} variables={variableList} grow={0.8} onChange={(key) => onUpdate({ key })} />
      ) : (
        variable?.type === VARIABLE_TYPE.MAP && (
          <KeyField
            value={c.key}
            variables={variableList.filter((v) => v.id !== c.variable)}
            onChange={(key) => onUpdate({ key })}
          />
        )
      )}
      <Field>
        <ComparatorSelect
          value={c.comparator}
          onChange={(comparator) => onUpdate({ comparator })}
          leftHandType={variable?.type}
          valueType={variable?.valueType}
        />
      </Field>
      {rightHandType === VARIABLE_TYPE.NODE ? (
        <NodeField
          value={typeof c.value === "string" ? c.value : undefined}
          variables={variableList.filter((v) => v.id !== c.variable)}
          onChange={(value) => onUpdate({ value })}
        />
      ) : (rightHandType || !c.comparator) && (
        <Field>
          <ValueSelect
            value={c.value}
            disabled={!c.comparator}
            variables={variableList.filter((v) => v.id !== c.variable && (v.isMagic || v.type === rightHandType))}
            type={rightHandType}
            buttons={buttons}
            multiline
            functions={functions}
            onChange={(value) => onUpdate({ value })}
          />
        </Field>
      )}
    </>
  );
};

/** Render IF/OR groups. Text-node paths support link tests on response (`choice`). */
export const ConditionList: React.FC<{
  conditions: Condition[];
  variableList: Variable[];
  buttons?: NodeButton[];
  links?: NodeButton[];
  onUpdate: (index: number, data: Partial<Condition>) => void;
  onDelete: (index: number) => void;
}> = ({ conditions, variableList, buttons, links, onUpdate, onDelete }) => {
  const { t } = useTranslation();
  const functions = useStore(selectScriptFunctionNames);
  return (
    <>
      {groupConditions(conditions).map((group, g) => (
        <React.Fragment key={group[0].condition.id ?? String(group[0].index)}>
          <Box sx={{ display: "flex", alignItems: "center", gap: "6px" }}>
            {g === 0 ? (
              <CardLabel>{t("inspector.card.if")}</CardLabel>
            ) : (
              <ConnectiveSelect
                value={CONNECTIVE.OR}
                onChange={(connective) => onUpdate(group[0].index, { connective })}
              />
            )}
            <Box component="span" sx={ruleSx} />
          </Box>
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-start",
              gap: "4px",
              paddingLeft: "6px",
              borderLeft: "2px solid",
              borderColor: "tokens.borderStrong",
            }}
          >
            {group.map(({ condition: c, index: i }, k) => {
              const variable = c.choice ? LinkResponseVariable : variableList.find((v) => v.id === c.variable);
              return (
                <React.Fragment key={c.id ?? String(i)}>
                  {k > 0 && (
                    <ConnectiveSelect
                      value={CONNECTIVE.AND}
                      onChange={(connective) => onUpdate(i, { connective })}
                    />
                  )}
                  <Box sx={{ ...fieldRowSx, alignSelf: "stretch" }}>
                    <Field grow={1.3}>
                      <VariableSelect
                        variables={variableList}
                        value={c.variable}
                        isFunction={isFunctionCondition(c)}
                        onPickFunction={() => onUpdate(i, { ...NO_VARIABLE_TEST, function: "" })}
                        isLink={!!c.choice}
                        onPickLink={
                          links?.length || c.choice
                            ? () =>
                                onUpdate(i, {
                                  variable: LinkResponseVariable.id,
                                  key: undefined,
                                  comparator: COMPARATOR.EQUAL_TO,
                                  value: "",
                                  function: undefined,
                                  choice: true,
                                })
                            : undefined
                        }
                        onChange={(id) => {
                          const isSameType = isSameVariableType(variable, variableList.find((v) => v.id === id));
                          onUpdate(i, {
                            variable: id,
                            key: keyFor(id, variableList),
                            comparator: isSameType ? c.comparator : ("" as COMPARATOR),
                            value: isSameType ? withoutSelfReference(id, c.value) : "",
                            function: undefined,
                            choice: undefined,
                          });
                        }}
                      />
                    </Field>
                    {isFunctionCondition(c) ? (
                      <Field grow={2}>
                        <FunctionSelect
                          functions={functions}
                          value={c.function}
                          onChange={(name) => onUpdate(i, { function: name })}
                        />
                      </Field>
                    ) : (
                      <VariableTestFields
                        condition={c}
                        variable={variable}
                        variableList={variableList}
                        buttons={c.choice ? links : buttons}
                        functions={functions}
                        onUpdate={(data) => onUpdate(i, data)}
                      />
                    )}
                    <IconButton
                      aria-label={t("inspector.card.deleteCondition")}
                      onClick={() => onDelete(i)}
                      sx={iconButtonSx}
                    >
                      <TrashIcon sx={{ fontSize: "12px" }} />
                    </IconButton>
                  </Box>
                </React.Fragment>
              );
            })}
          </Box>
        </React.Fragment>
      ))}
    </>
  );
};

const ConnectiveSelect: React.FC<{
  value: CONNECTIVE;
  onChange: (connective: CONNECTIVE) => void;
}> = ({ value, onChange }) => (
  <OutlinedSelect
    aria-label={translate("inspector.card.connective")}
    value={value}
    onChange={(e) => onChange(e.target.value as CONNECTIVE)}
    renderValue={() => (
      <>
        {CONNECTIVE_LABEL[value]}
        <SelectCaret />
      </>
    )}
    sx={{
      height: "20px",
      fontSize: "11px",
      backgroundColor: "transparent",
      "& .MuiSelect-select": { padding: "0 6px !important" },
      ...(value === CONNECTIVE.OR
        ? { fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase" }
        : { color: "text.secondary" }),
    }}
  >
    {Connectives.map((connective) => (
      <MenuItem key={connective} value={connective}>
        {CONNECTIVE_LABEL[connective]}
      </MenuItem>
    ))}
  </OutlinedSelect>
);
