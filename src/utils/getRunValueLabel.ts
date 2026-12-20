import { Variable, VARIABLE_TYPE, VisitsVariable } from "@models";
import { NodeLabels, toOneLine } from "./getPathLabel";

/** A run value on one line: Text quoted, lists bracketed, map entries as `key: value`. */
const formatRunValue = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map((item) => toOneLine(String(item))).join(", ")}]`;
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "string") return value === "" ? '""' : `"${toOneLine(value)}"`;
  if (value && typeof value === "object") {
    return Object.entries(value)
      .map(([key, entry]) => `${key}: ${formatRunValue(entry)}`)
      .join(", ");
  }
  return String(value);
};

/** Node values and visits keys use node labels; deleted nodes use IDs and no node is blank. */
export const getRunValueLabel = (variable: Variable, value: unknown, nodeLabels: NodeLabels): string => {
  const nodeLabel = (id: string) => (Object.prototype.hasOwnProperty.call(nodeLabels, id) ? nodeLabels[id] : id);
  if (variable.type === VARIABLE_TYPE.NODE) return typeof value === "string" ? nodeLabel(value) : formatRunValue(value);
  if (variable.id === VisitsVariable.id && value && typeof value === "object")
    return Object.entries(value as Record<string, number>)
      .map(([id, count]) => `${nodeLabel(id)}: ${count}`)
      .join(", ");
  return formatRunValue(value);
};
