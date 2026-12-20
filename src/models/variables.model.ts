import { MessageKey, messageRecord, t } from "@i18n";
import { v4 as uuidv4 } from "uuid";

export enum VARIABLE_TYPE {
  TEXT = "TEXT",
  NUMBER = "NUMBER",
  BOOLEAN = "BOOLEAN",
  LIST = "LIST",
  MAP = "MAP",
  BUTTON = "BUTTON", // only for magic variables
  NODE = "NODE",
}

export type VariableType =
  | VARIABLE_TYPE.TEXT
  | VARIABLE_TYPE.NUMBER
  | VARIABLE_TYPE.BOOLEAN
  | VARIABLE_TYPE.LIST
  | VARIABLE_TYPE.MAP;

export const VariableTypes: VariableType[] = [
  VARIABLE_TYPE.TEXT,
  VARIABLE_TYPE.NUMBER,
  VARIABLE_TYPE.BOOLEAN,
  VARIABLE_TYPE.LIST,
  VARIABLE_TYPE.MAP,
];

export type MapValueType = Exclude<VariableType, VARIABLE_TYPE.MAP>;

export const MapValueTypes: MapValueType[] = [
  VARIABLE_TYPE.TEXT,
  VARIABLE_TYPE.NUMBER,
  VARIABLE_TYPE.BOOLEAN,
  VARIABLE_TYPE.LIST,
];

/** A value held by a non-map variable, a map entry, or a condition or action's right-hand side. */
export type Value = string | number | boolean | string[];

export type MapValue = Record<string, Value>;

export const VARIABLE_TYPE_LABEL = messageRecord(
  Object.fromEntries(Object.values(VARIABLE_TYPE).map((v) => [v, `labels.variableTypes.${v}`])) as Record<
    VARIABLE_TYPE,
    MessageKey
  >,
);

export interface Variable {
  id: string;
  name: string;
  type: VARIABLE_TYPE;
  initialValue: Value | MapValue;
  /** Type of every entry; set on maps only. */
  valueType?: MapValueType;
  /** Number variables and Number maps (each entry): actions clamp to these. Absent when unbounded. */
  min?: number;
  max?: number;
  isMagic?: boolean;
  /** UI text for magic variables; read through `getVariableLabel`. `name` stays the `{{…}}` identifier in prose. */
  label?: string;
}

/* Magic variables */

export const ResponseVariable = {
  id: "response",
  name: "response",
  type: VARIABLE_TYPE.TEXT,
  initialValue: "",
  isMagic: true,
  get label() {
    return t("labels.magic.response");
  },
};

export const ButtonResponseVariable = {
  id: "response",
  name: "response",
  type: VARIABLE_TYPE.BUTTON,
  initialValue: "",
  isMagic: true,
  get label() {
    return t("labels.magic.response");
  },
};

/**
 * A Text node's link condition (`Condition.choice`): `response` holding the id of the link clicked.
 * Shown as its own **link** row beside `response`, never listed with the variables.
 */
export const LinkResponseVariable = {
  id: "response",
  name: "response",
  type: VARIABLE_TYPE.BUTTON,
  initialValue: "",
  isMagic: true,
  get label() {
    return t("labels.magic.link");
  },
};

export const LastResponseVariable = {
  id: "response",
  name: "lastResponse",
  type: VARIABLE_TYPE.TEXT,
  initialValue: "",
  isMagic: true,
  get label() {
    return t("labels.magic.lastResponse");
  },
};

export const LastNodeVariable = {
  id: "lastNode",
  name: "lastNode",
  type: VARIABLE_TYPE.NODE,
  initialValue: "",
  isMagic: true,
  get label() {
    return t("labels.magic.lastNode");
  },
};

export const NextNodeVariable = {
  id: "nextNode",
  name: "nextNode",
  type: VARIABLE_TYPE.NODE,
  initialValue: "",
  isMagic: true,
  get label() {
    return t("labels.magic.nextNode");
  },
};

/** `nextNode` as On enter reads it: the engine sets it before On enter runs, so it is the node being entered. */
export const ThisNodeVariable = {
  ...NextNodeVariable,
  get label() {
    return t("labels.magic.thisNode");
  },
};

/** Arrivals at each node this run, keyed by node id; the engine counts an arrival before On enter. */
export const VisitsVariable: Variable = {
  id: "visits",
  name: "visits",
  type: VARIABLE_TYPE.MAP,
  valueType: VARIABLE_TYPE.NUMBER,
  initialValue: {},
  isMagic: true,
  get label() {
    return t("labels.magic.visits");
  },
};

/** Replies that moved the run; unmatched replies don't count. */
export const TurnsVariable: Variable = {
  id: "turns",
  name: "turns",
  type: VARIABLE_TYPE.NUMBER,
  initialValue: 0,
  isMagic: true,
  get label() {
    return t("labels.magic.turns");
  },
};

/** Magic variables every condition can read, whatever the phase. */
export const COUNTER_MAGIC_VARIABLES = [VisitsVariable, TurnsVariable];

/** Magic variables the runtime resolves in `{{…}}` prose, alongside the story's own. */
export const PROSE_MAGIC_VARIABLES = [
  ResponseVariable,
  LastNodeVariable,
  NextNodeVariable,
  ...COUNTER_MAGIC_VARIABLES,
];

/** What a new variable of `type` starts as, and what a map entry that was never set reads as. */
export const getDefaultValue = (type: MapValueType): Value => {
  switch (type) {
    case VARIABLE_TYPE.TEXT:
      return "";
    case VARIABLE_TYPE.NUMBER:
      return 0;
    case VARIABLE_TYPE.BOOLEAN:
      return false;
    case VARIABLE_TYPE.LIST:
      return [];
  }
};

export const createVariable = (type: VariableType): Variable =>
  type === VARIABLE_TYPE.MAP
    ? { id: uuidv4(), name: "", type, valueType: VARIABLE_TYPE.TEXT, initialValue: {} }
    : { id: uuidv4(), name: "", type, initialValue: getDefaultValue(type) };
