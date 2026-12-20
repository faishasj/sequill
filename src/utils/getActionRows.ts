import { t } from "@i18n";
import { Action, ACTION, ACTION_SHORTHAND, NodeData, Variable, VARIABLE_TYPE } from "@models";
import { ActionPhase, getActionVariables } from "./getActionVariables";
import { isPathless } from "./nodeRoles";
import {
  formatValue,
  getConditionsLabel,
  getTargetLabel,
  getTargetType,
  NodeLabels,
  PathLabelPart,
} from "./getPathLabel";

export interface ActionRow {
  phase: ActionPhase;
  parts: PathLabelPart[];
}

const operatorText = (action: Action, variable?: Variable): string => {
  const type = getTargetType(variable);
  const value = action.value === "" && type && type !== VARIABLE_TYPE.TEXT ? "?" : formatValue(action.value, type);
  switch (action.action) {
    case ACTION.UNSET:
      return "← ∅";
    case ACTION.SHUFFLE:
      return ACTION_SHORTHAND[ACTION.SHUFFLE];
    case ACTION.RANDOM:
      return type === VARIABLE_TYPE.NUMBER
        ? `← ${ACTION_SHORTHAND[ACTION.RANDOM]} ${value}–${action.to === undefined || action.to === "" ? "?" : formatValue(action.to, type)}`
        : `← ${ACTION_SHORTHAND[ACTION.RANDOM]} ${formatValue(action.value, VARIABLE_TYPE.LIST)}`;
    case ACTION.CALL:
      return `← ${ACTION_SHORTHAND[ACTION.CALL]} ${action.value || "?"}`;
    case ACTION.SET:
      return `← ${value}`;
    case ACTION.NOT:
      return `← ¬${value}`;
    default:
      return `${ACTION_SHORTHAND[action.action]}= ${value}`;
  }
};

/** `readable` names the magic variables a key can hold in this phase (`this node` on enter). */
const actionParts = (
  action: Action,
  variables: Variable[],
  readable: Variable[],
  nodeLabels?: NodeLabels,
): PathLabelPart[] => {
  if (!action.variable) return [{ text: "?" }];
  const variable = variables.find((v) => v.id === action.variable);
  return [
    {
      text: variable ? getTargetLabel(variable, action.key, readable, nodeLabels) : "?",
      variableType: variable?.type,
    },
    { text: ` ${action.action ? operatorText(action, variable) : "?"}` },
  ];
};

/** Canvas action rows, On enter before On exit; portal exits have none. */
export const getActionRows = (data: NodeData, variables: Variable[], nodeLabels?: NodeLabels): ActionRow[] =>
  (
    [
      ["enter", data.onEnter],
      ["exit", isPathless(data) ? undefined : data.onExit],
    ] as const
  ).flatMap(([phase, groups]) =>
    (groups ?? []).flatMap((group) => {
      const conditions = group.conditions ?? [];
      const readable = getActionVariables(phase, data.pathType, variables);
      const suffix: PathLabelPart[] = conditions.length
        ? [{ text: ` ${t("paths.if")} ` }, ...getConditionsLabel(conditions, data, readable, nodeLabels)]
        : [];
      return group.actions.map((action) => ({
        phase,
        parts: [...actionParts(action, variables, readable, nodeLabels), ...suffix],
      }));
    }),
  );
