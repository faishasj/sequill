import { ACTION, COMPARATOR, getActions, getComparators, MapValueType, VARIABLE_TYPE } from "@models";

/** Type of a condition's value field, or null when it has none. `valueType` is the entry type of a map. */
export const getComparatorRightHandType = (
  leftHandType: VARIABLE_TYPE,
  comparator: COMPARATOR,
  valueType?: MapValueType,
): VARIABLE_TYPE | null => {
  if (comparator === COMPARATOR.MEANS) return leftHandType === VARIABLE_TYPE.TEXT ? VARIABLE_TYPE.TEXT : null;
  if (!leftHandType || !comparator || !getComparators(leftHandType, valueType).includes(comparator)) {
    return null;
  }
  if (leftHandType === VARIABLE_TYPE.MAP) {
    if (comparator === COMPARATOR.EXISTS || comparator === COMPARATOR.NOT_EXISTS) return null;
    return getComparatorRightHandType(valueType, comparator);
  }
  if (leftHandType === VARIABLE_TYPE.LIST) {
    if (comparator === COMPARATOR.CONTAINS) return VARIABLE_TYPE.TEXT;
    if (comparator === COMPARATOR.NOT_CONTAINS) return VARIABLE_TYPE.TEXT;
  }
  return leftHandType;
};

export type RightHandType = VARIABLE_TYPE | "FUNCTION";

/**
 * Type of an action's value field, `"FUNCTION"` for set by function, or null when it has none.
 * `valueType` is the entry type of a map.
 */
export const getActionRightHandType = (
  leftHandType: VARIABLE_TYPE,
  action: ACTION,
  valueType?: MapValueType,
): RightHandType | null => {
  if (action === ACTION.SET_MUSIC_VOLUME) return VARIABLE_TYPE.NUMBER;
  if (!leftHandType || !action || !getActions(leftHandType, valueType).includes(action)) {
    return null;
  }
  if (leftHandType === VARIABLE_TYPE.MAP) {
    if (action === ACTION.UNSET) return null;
    return getActionRightHandType(valueType, action);
  }
  if (action === ACTION.SHUFFLE) return null;
  if (action === ACTION.CALL) return "FUNCTION";
  if (action === ACTION.RANDOM && leftHandType === VARIABLE_TYPE.TEXT) return VARIABLE_TYPE.LIST;
  if (leftHandType === VARIABLE_TYPE.LIST) {
    if (action === ACTION.APPEND) return VARIABLE_TYPE.TEXT;
    if (action === ACTION.REMOVE) return VARIABLE_TYPE.TEXT;
  }
  return leftHandType;
};
