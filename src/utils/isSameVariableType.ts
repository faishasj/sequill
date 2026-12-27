import { Variable } from "@models";

export const isSameVariableType = (a: Variable | undefined, b: Variable | undefined): boolean =>
  !!a && !!b && a.type === b.type && a.valueType === b.valueType;
