import { t } from "@i18n";
import { MapValue, MapValueType, PROSE_MAGIC_VARIABLES, Value, Variable, VARIABLE_TYPE, VariableType } from "@models";
import { toOneLine } from "./getPathLabel";

/**
 * A variable being edited in the Explorer; `value` is the initial value as typed. A map's is
 * `key: value; key: value`, its list values comma-separated.
 */
export interface VariableDraft {
  id: string;
  name: string;
  type: VariableType;
  valueType?: MapValueType;
  value: string;
  /** Bounds as typed, read for Number variables and Number maps; blank is unbounded. */
  min: string;
  max: string;
}

const typedValue = (value: Value): string => (Array.isArray(value) ? value.join(", ") : String(value));

export const toVariableDraft = (variable: Variable): VariableDraft => {
  const value = variable.initialValue;
  return {
    id: variable.id,
    name: variable.name,
    type: variable.type as VariableType,
    ...(variable.type === VARIABLE_TYPE.MAP && { valueType: variable.valueType ?? VARIABLE_TYPE.TEXT }),
    value:
      variable.type === VARIABLE_TYPE.MAP
        ? Object.entries(value as MapValue)
            .map(([k, v]) => `${k}: ${typedValue(v)}`)
            .join("; ")
        : typedValue(value as Value),
    min: variable.min === undefined ? "" : String(variable.min),
    max: variable.max === undefined ? "" : String(variable.max),
  };
};

export const isBoundable = (type: VARIABLE_TYPE, valueType?: MapValueType): boolean =>
  type === VARIABLE_TYPE.NUMBER || (type === VARIABLE_TYPE.MAP && valueType === VARIABLE_TYPE.NUMBER);

export const formatBounds = (min?: number, max?: number): string => {
  if (min !== undefined && max !== undefined) return `${min}–${max}`;
  if (min !== undefined) return `≥ ${min}`;
  if (max !== undefined) return `≤ ${max}`;
  return "";
};

const formatValue = (value: Value, type?: VARIABLE_TYPE): string => {
  if (Array.isArray(value)) return `[${value.join(", ")}]`;
  if (type === VARIABLE_TYPE.TEXT) return `"${toOneLine(String(value))}"`;
  return String(value);
};

export const formatInitialValue = (variable: Variable): string => {
  const value =
    variable.type === VARIABLE_TYPE.MAP
      ? `{${Object.entries(variable.initialValue as MapValue)
          .map(([k, v]) => `${k}: ${formatValue(v, variable.valueType)}`)
          .join(", ")}}`
      : formatValue(variable.initialValue as Value, variable.type);
  const bounds = formatBounds(variable.min, variable.max);
  return bounds ? `${value} (${bounds})` : value;
};

export interface VariableDraftError {
  field: "name" | "value" | "min" | "max";
  message: string;
}

const nameError = (message: string) => ({ error: { field: "name", message } as const });
const valueError = (message: string) => ({ error: { field: "value", message } as const });

const parseList = (value: string): string[] =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

const parseMap = (text: string, valueType: MapValueType): { value: MapValue } | { error: VariableDraftError } => {
  const map: MapValue = {};
  for (const entry of text.split(";").map((e) => e.trim()).filter(Boolean)) {
    const colon = entry.indexOf(":");
    const key = entry.slice(0, colon).trim();
    if (colon < 0 || !key) return valueError(t("variables.mapEntryFormat", { entry }));
    if (Object.prototype.hasOwnProperty.call(map, key)) return valueError(t("variables.mapKeyTwice", { key }));
    const raw = entry.slice(colon + 1).trim();
    let value: Value = raw;
    if (valueType === VARIABLE_TYPE.NUMBER) {
      value = Number(raw);
      if (raw === "" || Number.isNaN(value)) return valueError(t("variables.mapEntryNumber", { key }));
    } else if (valueType === VARIABLE_TYPE.BOOLEAN) {
      if (raw !== "true" && raw !== "false") return valueError(t("variables.mapEntryBoolean", { key }));
      value = raw === "true";
    } else if (valueType === VARIABLE_TYPE.LIST) {
      value = parseList(raw);
    }
    // An own property, so a key like "__proto__" stays an entry.
    Object.defineProperty(map, key, { value, writable: true, enumerable: true, configurable: true });
  }
  return { value: map };
};

type Bounds = { min?: number; max?: number };

const parseBounds = (draft: VariableDraft): { bounds: Bounds } | { error: VariableDraftError } => {
  const bounds: Bounds = {};
  for (const field of ["min", "max"] as const) {
    const text = draft[field].trim();
    if (!text) continue;
    const number = Number(text);
    if (Number.isNaN(number)) return {
        error: { field, message: field === "min" ? t("variables.minNumber") : t("variables.maxNumber") },
      };
    bounds[field] = number;
  }
  if (bounds.min !== undefined && bounds.max !== undefined && bounds.min > bounds.max)
    return { error: { field: "min", message: t("variables.minAboveMax") } };
  return { bounds };
};

const outOfBounds = (value: number, { min, max }: Bounds) =>
  (min !== undefined && value < min) || (max !== undefined && value > max);

const boundsPhrase = ({ min, max }: Bounds) =>
  min !== undefined && max !== undefined
    ? t("variables.between", { min, max })
    : min !== undefined
      ? t("variables.atLeast", { min })
      : t("variables.atMost", { max });

export const fromVariableDraft = (
  draft: VariableDraft,
  variables: Variable[],
): { variable: Variable } | { error: VariableDraftError } => {
  const name = draft.name.trim();
  if (!name) return nameError(t("variables.nameEmpty"));
  if (/\s/.test(name)) return nameError(t("variables.nameSpaces"));
  if (/[.[\]{}]/.test(name)) return nameError(t("variables.nameMapSyntax", { open: "{", close: "}" }));
  if (variables.some((v) => v.id !== draft.id && v.name === name)) {
    return nameError(t("variables.nameUnique"));
  }
  if (PROSE_MAGIC_VARIABLES.some((v) => v.name === name)) {
    return nameError(t("variables.nameBuiltIn", { name }));
  }

  const base = { id: draft.id, name, type: draft.type };
  const parsedBounds = isBoundable(draft.type, draft.valueType) ? parseBounds(draft) : { bounds: {} };
  if ("error" in parsedBounds) return parsedBounds;
  const { bounds } = parsedBounds;
  switch (draft.type) {
    case VARIABLE_TYPE.TEXT:
      return { variable: { ...base, initialValue: draft.value } };
    case VARIABLE_TYPE.NUMBER: {
      const number = Number(draft.value);
      if (draft.value.trim() === "" || Number.isNaN(number)) {
        return valueError(t("variables.initialNumber"));
      }
      if (outOfBounds(number, bounds)) return valueError(t("variables.initialBounds", { bounds: boundsPhrase(bounds) }));
      return { variable: { ...base, initialValue: number, ...bounds } };
    }
    case VARIABLE_TYPE.BOOLEAN:
      return { variable: { ...base, initialValue: draft.value === "true" } };
    case VARIABLE_TYPE.LIST:
      return { variable: { ...base, initialValue: parseList(draft.value) } };
    case VARIABLE_TYPE.MAP: {
      const valueType = draft.valueType ?? VARIABLE_TYPE.TEXT;
      const parsed = parseMap(draft.value, valueType);
      if ("error" in parsed) return parsed;
      const outside = Object.keys(parsed.value).find((k) => outOfBounds(parsed.value[k] as number, bounds));
      if (outside !== undefined) return valueError(t("variables.entryBounds", { key: outside, bounds: boundsPhrase(bounds) }));
      return { variable: { ...base, valueType, initialValue: parsed.value, ...bounds } };
    }
  }
};
