import { COMPARATOR, CONNECTIVE, getDefaultValue, PATH_TYPE, Value, Variable, VARIABLE_TYPE } from "@models";

/** Variable test or function condition, never both. */
export interface Condition {
  id?: string;
  variable?: string;
  comparator?: COMPARATOR;
  /** Set on a condition on a map: the entry's key, with `{{id}}` placeholders filled in at run time. */
  key?: string;
  value?: Value;
  /** The script function whose `true` makes the condition hold; "" until one is picked. */
  function?: string;
  /**
   * On a Text node's link condition, `value` is the link ID rather than typed response text. Stored as
   * true or absent.
   */
  choice?: true;
  connective?: CONNECTIVE;
}

export const isFunctionCondition = (condition: Condition): boolean => condition.function !== undefined;

export const newFunctionCondition = (): Condition => ({
  id: crypto.randomUUID(),
  connective: CONNECTIVE.AND,
  function: "",
});

/** A condition selecting choice `choiceId`; on a Text node, where the choice is a link, it's marked `choice`. */
export const newChoiceCondition = (choiceId: string, pathType: PATH_TYPE): Condition => ({
  id: crypto.randomUUID(),
  connective: CONNECTIVE.AND,
  variable: "response",
  comparator: COMPARATOR.EQUAL_TO,
  value: choiceId,
  ...(pathType === PATH_TYPE.TEXT && { choice: true as const }),
});

export const newCondition = (variable: Variable): Condition => {
  switch (variable.type) {
    case VARIABLE_TYPE.MAP: {
      const valueType = variable.valueType ?? VARIABLE_TYPE.TEXT;
      return {
        ...newCondition({ ...variable, type: valueType, initialValue: getDefaultValue(valueType) }),
        key: "",
      };
    }
    case VARIABLE_TYPE.TEXT:
      return {
        id: crypto.randomUUID(),
        connective: CONNECTIVE.AND,
        comparator: COMPARATOR.EQUAL_TO,
        variable: variable.id,
        value: "",
      };
    case VARIABLE_TYPE.NUMBER:
      return {
        id: crypto.randomUUID(),
        connective: CONNECTIVE.AND,
        comparator: COMPARATOR.EQUAL_TO,
        variable: variable.id,
        value: 0,
      };
    case VARIABLE_TYPE.BOOLEAN:
      return {
        id: crypto.randomUUID(),
        connective: CONNECTIVE.AND,
        comparator: COMPARATOR.EQUAL_TO,
        variable: variable.id,
        value: true,
      };
    case VARIABLE_TYPE.LIST:
      return {
        id: crypto.randomUUID(),
        connective: CONNECTIVE.AND,
        comparator: COMPARATOR.EQUAL_TO,
        variable: variable.id,
        value: [],
      };
  }
};
