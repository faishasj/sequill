import {
  ButtonResponseVariable,
  COUNTER_MAGIC_VARIABLES,
  LastNodeVariable,
  LastResponseVariable,
  NextNodeVariable,
  PATH_TYPE,
  ResponseVariable,
  ThisNodeVariable,
  Variable,
} from "@models";

export type ActionPhase = "enter" | "exit";

/** Variables an action group's conditions and values can read: magic variables for the phase and the counters, then the story's. */
export const getActionVariables = (
  phase: ActionPhase,
  pathType: PATH_TYPE,
  variables: Variable[],
): Variable[] =>
  phase === "enter"
    ? [LastResponseVariable, LastNodeVariable, ThisNodeVariable, ...COUNTER_MAGIC_VARIABLES, ...variables]
    : [
        pathType === PATH_TYPE.BUTTON ? ButtonResponseVariable : ResponseVariable,
        NextNodeVariable,
        ...COUNTER_MAGIC_VARIABLES,
        ...variables,
      ];
