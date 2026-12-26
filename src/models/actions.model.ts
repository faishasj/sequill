import { MessageKey, messageRecord } from "@i18n";
import { Condition, Variable } from "@models";
import { MapValueType, Value, VARIABLE_TYPE } from "./variables.model";

export enum ACTION {
  SET = "SET",

  APPEND = "APPEND",
  REMOVE = "REMOVE",

  ADD = "ADD",
  SUBTRACT = "SUBTRACT",
  MULTIPLY = "MULTIPLY",
  DIVIDE = "DIVIDE",

  OR = "OR",
  NOT = "NOT",
  AND = "AND",

  /** Number: an integer from `value` to `to`; Text: an item of the list in `value`. */
  RANDOM = "RANDOM",
  /** List only; no right-hand value. */
  SHUFFLE = "SHUFFLE",

  /** Map entries only; no right-hand value. */
  UNSET = "UNSET",

  /** Sets the variable to what the script function named in `value` returns, given its current value. */
  CALL = "CALL",

  PLAY_MUSIC = "PLAY_MUSIC",
  PLAY_SOUND = "PLAY_SOUND",
  STOP_MUSIC = "STOP_MUSIC",
  /** `value` is a percentage. */
  SET_MUSIC_VOLUME = "SET_MUSIC_VOLUME",
}

export const ACTION_LABEL = messageRecord(
  Object.fromEntries(Object.values(ACTION).map((a) => [a, `labels.actions.${a}`])) as Record<
    ACTION,
    MessageKey
  >,
);

/** Single-symbol shorthand, prefixed to the inspector label so a truncated label stays identifiable. */
export const ACTION_SHORTHAND: Record<ACTION, string> = {
  [ACTION.SET]: "←",
  [ACTION.APPEND]: "+",
  [ACTION.REMOVE]: "−",
  [ACTION.ADD]: "+",
  [ACTION.SUBTRACT]: "−",
  [ACTION.MULTIPLY]: "×",
  [ACTION.DIVIDE]: "÷",
  [ACTION.OR]: "∨",
  [ACTION.NOT]: "¬",
  [ACTION.AND]: "∧",
  [ACTION.RANDOM]: "⚄",
  [ACTION.SHUFFLE]: "⇄",
  [ACTION.UNSET]: "∅",
  [ACTION.CALL]: "ƒ",
  [ACTION.PLAY_MUSIC]: "♫",
  [ACTION.PLAY_SOUND]: "♪",
  [ACTION.STOP_MUSIC]: "♫",
  [ACTION.SET_MUSIC_VOLUME]: "♫",
};

export const TextActions = [ACTION.SET, ACTION.APPEND, ACTION.RANDOM, ACTION.CALL];

export const NumberActions = [
  ACTION.SET,
  ACTION.ADD,
  ACTION.SUBTRACT,
  ACTION.MULTIPLY,
  ACTION.DIVIDE,
  ACTION.RANDOM,
  ACTION.CALL,
];

export const BooleanActions = [ACTION.SET, ACTION.AND, ACTION.OR, ACTION.NOT, ACTION.CALL];

export const ListActions = [ACTION.SET, ACTION.APPEND, ACTION.REMOVE, ACTION.SHUFFLE, ACTION.CALL];

export const SoundActions = [ACTION.PLAY_MUSIC, ACTION.PLAY_SOUND, ACTION.STOP_MUSIC, ACTION.SET_MUSIC_VOLUME];

export interface Action {
  action: ACTION;
  /** Blank on a sound action. */
  variable: string;
  /** Sound actions only: the sound's id, blank until one is picked. `STOP_MUSIC` without it stops all music. */
  sound?: string;
  /** Set on an action on a map: the entry's key, with `{{id}}` placeholders filled in at run time. */
  key?: string;
  value: Value;
  /** `RANDOM` on a Number only: the inclusive upper end, as `value` is the lower. */
  to?: Value;
}

export interface ActionGroup {
  id?: string;
  actions: Action[];
  conditions?: Condition[];
}

export const Actions = {
  [VARIABLE_TYPE.TEXT]: TextActions,
  [VARIABLE_TYPE.NUMBER]: NumberActions,
  [VARIABLE_TYPE.BOOLEAN]: BooleanActions,
  [VARIABLE_TYPE.LIST]: ListActions,
  [VARIABLE_TYPE.MAP]: [] as ACTION[],
};

/** Actions on a variable of `type`; a map's are those of its entry, by `valueType`. */
export const getActions = (type: VARIABLE_TYPE, valueType?: MapValueType): ACTION[] =>
  type === VARIABLE_TYPE.MAP
    ? valueType
      ? [...Actions[valueType], ACTION.UNSET]
      : []
    : (Actions[type as keyof typeof Actions] ?? []);

export const isSoundAction = ({ action }: Pick<Action, "action">): boolean => SoundActions.includes(action);

export const newSoundAction = (action: ACTION, sound?: string): Action => ({
  action,
  variable: "",
  value: "",
  sound: sound ?? "",
});

export const newAction = (variable: Variable): Action => {
  return {
    action: ACTION.SET,
    variable: variable.id,
    ...(variable.type === VARIABLE_TYPE.MAP && { key: "" }),
    value: "",
  };
};
