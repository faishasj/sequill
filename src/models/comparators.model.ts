import { MessageKey, messageRecord } from "@i18n";
import { MapValueType, VARIABLE_TYPE } from "./variables.model";

export enum COMPARATOR {
  EQUAL_TO = "EQUAL_TO",
  NOT_EQUAL_TO = "NOT_EQUAL_TO",

  CONTAINS = "CONTAINS",
  NOT_CONTAINS = "NOT_CONTAINS",

  CONTAINS_WORD = "CONTAINS_WORD",
  NOT_CONTAINS_WORD = "NOT_CONTAINS_WORD",

  STARTS_WITH = "STARTS_WITH",
  ENDS_WITH = "ENDS_WITH",

  GREATER_THAN = "GREATER_THAN",
  LESS_THAN = "LESS_THAN",
  GEQ_TO = "GEQ_TO",
  LEQ_TO = "LEQ_TO",

  /** Map entries only; no right-hand value. */
  EXISTS = "EXISTS",
  NOT_EXISTS = "NOT_EXISTS",

  /** A Text node's paths only, on `response`: the reply is closest in meaning to this phrase. */
  MEANS = "MEANS",
}

export const COMPARATOR_LABEL = messageRecord(
  Object.fromEntries(Object.values(COMPARATOR).map((c) => [c, `labels.comparators.${c}`])) as Record<
    COMPARATOR,
    MessageKey
  >,
);

/** Symbols for the canvas shorthand; comparators without one show their inspector label. */
const COMPARATOR_SYMBOL: Partial<Record<COMPARATOR, string>> = {
  [COMPARATOR.EQUAL_TO]: "=",
  [COMPARATOR.NOT_EQUAL_TO]: "≠",
  [COMPARATOR.GREATER_THAN]: ">",
  [COMPARATOR.LESS_THAN]: "<",
  [COMPARATOR.GEQ_TO]: "≥",
  [COMPARATOR.LEQ_TO]: "≤",
  [COMPARATOR.MEANS]: "≈",
};

export const COMPARATOR_SHORTHAND = messageRecord(
  Object.fromEntries(
    Object.values(COMPARATOR).map((c) => {
      const symbol = COMPARATOR_SYMBOL[c];
      return [c, symbol ? () => symbol : `labels.comparators.${c}`];
    }),
  ) as Record<COMPARATOR, MessageKey | (() => string)>,
);

export enum CONNECTIVE {
  AND = "AND",
  OR = "OR",
}

export const CONNECTIVE_LABEL = messageRecord({
  [CONNECTIVE.AND]: "labels.connectives.AND",
  [CONNECTIVE.OR]: "labels.connectives.OR",
});

/** Offer `means` after `is` (or last if absent). */
export const withMeansComparator = (comparators: COMPARATOR[]): COMPARATOR[] => {
  const at = comparators.indexOf(COMPARATOR.EQUAL_TO) + 1 || comparators.length;
  return [...comparators.slice(0, at), COMPARATOR.MEANS, ...comparators.slice(at)];
};

export const TextComparators = [
  COMPARATOR.EQUAL_TO,
  COMPARATOR.NOT_EQUAL_TO,
  COMPARATOR.CONTAINS,
  COMPARATOR.NOT_CONTAINS,
  COMPARATOR.CONTAINS_WORD,
  COMPARATOR.NOT_CONTAINS_WORD,
  COMPARATOR.STARTS_WITH,
  COMPARATOR.ENDS_WITH,
];

export const NumberComparators = [
  COMPARATOR.EQUAL_TO,
  COMPARATOR.NOT_EQUAL_TO,
  COMPARATOR.GREATER_THAN,
  COMPARATOR.LESS_THAN,
  COMPARATOR.GEQ_TO,
  COMPARATOR.LEQ_TO,
];

export const BooleanComparators = [
  COMPARATOR.EQUAL_TO,
  COMPARATOR.NOT_EQUAL_TO,
];

export const ListComparators = [
  COMPARATOR.EQUAL_TO,
  COMPARATOR.NOT_EQUAL_TO,
  COMPARATOR.CONTAINS,
  COMPARATOR.NOT_CONTAINS,
];

export const ButtonComparators = [COMPARATOR.EQUAL_TO, COMPARATOR.NOT_EQUAL_TO];

export const NodeComparators = [COMPARATOR.EQUAL_TO, COMPARATOR.NOT_EQUAL_TO];

export const Comparators = {
  [VARIABLE_TYPE.TEXT]: TextComparators,
  [VARIABLE_TYPE.NUMBER]: NumberComparators,
  [VARIABLE_TYPE.BOOLEAN]: BooleanComparators,
  [VARIABLE_TYPE.LIST]: ListComparators,
  [VARIABLE_TYPE.MAP]: [] as COMPARATOR[],
  [VARIABLE_TYPE.BUTTON]: ButtonComparators,
  [VARIABLE_TYPE.NODE]: NodeComparators,
};

/** Comparators for a condition on a variable of `type`; a map's are those of its entry, by `valueType`. */
export const getComparators = (type: VARIABLE_TYPE, valueType?: MapValueType): COMPARATOR[] =>
  type === VARIABLE_TYPE.MAP
    ? valueType
      ? [...Comparators[valueType], COMPARATOR.EXISTS, COMPARATOR.NOT_EXISTS]
      : []
    : (Comparators[type] ?? []);

export const Connectives = [CONNECTIVE.AND, CONNECTIVE.OR];
