import { Variable } from "@models";

export const getVariableLabel = (variable: Pick<Variable, "name" | "label">): string =>
  variable.label ?? variable.name;
