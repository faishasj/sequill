import {
  Autocomplete,
  AutocompleteRenderInputParams,
  MenuItem,
  Popper,
  TextField,
  Typography,
} from "@mui/material";
import { NodeButton, Value, Variable, VARIABLE_TYPE } from "@models";
import { getVariableLabel } from "@utils";
import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { VariableIcon } from "../variable-icon/variable-icon.component";
import { VariableMenuItem } from "../variable-menu-item/variable-menu-item.component";
import { ButtonSelect } from "../button-select/button-select.component";
import { TextValueField } from "../text-value-field/text-value-field.component";
import { getExpressionError } from "../../lib/runtime";

/** Offered in a Number value's dropdown; Number values are expressions. */
const RANDOM_TEMPLATE = "random(1, 6)";

const getVariableId = (value: string) => {
  const match = value.match(/^\{\{(.*?)\}\}$/);
  return match ? match[1] : null;
};

const isVariableObject = (value: unknown): value is Variable =>
  !!value && typeof value === "object" && !Array.isArray(value);

export const ValueSelect: React.FC<{
  value: Value;
  variables?: Variable[];
  buttons?: NodeButton[];
  type?: VARIABLE_TYPE;
  /** Types of variable offered in the dropdown; defaults to `type`. */
  variableTypes?: VARIABLE_TYPE[];
  placeholder?: string;
  disabled?: boolean;
  /** A Text value is edited over several lines in a popover (`TextValueField`); other types ignore it. */
  multiline?: boolean;
  /** Script functions a Number expression can call; a call to any other name that isn't a built-in is an error. */
  functions?: string[];
  onChange: (value: Value) => void;
}> = ({
  value,
  variables,
  buttons,
  type = VARIABLE_TYPE.TEXT,
  variableTypes,
  placeholder,
  disabled,
  multiline,
  functions,
  onChange,
}) => {
  const { t } = useTranslation();
  // Converts a raw stored value to its display form.
  // Returns a Variable object if it's a variable reference, otherwise the raw value.
  const convertValue = useCallback(
    (
      v: Value
    ): Variable | string | number | boolean | string[] | null => {
      if (typeof v === "string") {
        const variableId = getVariableId(v);
        if (variableId) {
          return variables?.find((variable) => variable.id === variableId) ?? null;
        }
      }
      return v;
    },
    [variables]
  );

  // Computed synchronously to avoid render lag
  const trueValue = useMemo(() => convertValue(value), [convertValue, value]);

  const filteredVariables = useMemo(
    () => (variables ? variables.filter((v) => (variableTypes ?? [type]).includes(v.type)) : null),
    [type, variableTypes, variables]
  );

  const handleChange = useCallback(
    (inputValue: string) => {
      const variableId = getVariableId(inputValue);
      if (variableId) {
        onChange(`{{${variableId}}}`);
        return;
      }
      if (type === VARIABLE_TYPE.BOOLEAN) {
        if (inputValue === "true") { onChange(true); return; }
        if (inputValue === "false") { onChange(false); return; }
      }
      if (type === VARIABLE_TYPE.LIST) {
        onChange(inputValue.split(",").map((item) => item.trim()));
        return;
      }
      onChange(inputValue);
    },
    [onChange, type]
  );

  const autocompleteValue = useMemo(() => {
    if (Array.isArray(value)) return value.join(", ");
    if (typeof value === "boolean") return String(value);
    if (typeof value === "number") return String(value);
    return value ?? "";
  }, [value]);

  const options = useMemo(() => {
    const varOptions =
      filteredVariables && filteredVariables.length
        ? [t("ui.valueSelect.orVariable"), ...filteredVariables.map((v) => `{{${v.id}}}`)]
        : [];
    if (type === VARIABLE_TYPE.BOOLEAN) {
      return ["true", "false", ...varOptions];
    }
    if (type === VARIABLE_TYPE.NUMBER) {
      return [t("ui.valueSelect.orRandom"), RANDOM_TEMPLATE, ...varOptions];
    }
    return varOptions;
  }, [filteredVariables, t, type]);

  const hasError = useMemo(() => {
    if (isVariableObject(trueValue)) return false;
    if (type === VARIABLE_TYPE.NUMBER) {
      return getExpressionError(String(value), functions) !== null;
    }
    if (type === VARIABLE_TYPE.BOOLEAN) {
      return (
        value !== true &&
        value !== false &&
        value !== "true" &&
        value !== "false" &&
        value !== ""
      );
    }
    return false;
  }, [functions, trueValue, type, value]);

  if (multiline && type === VARIABLE_TYPE.TEXT) {
    return (
      <TextValueField
        value={typeof value === "string" ? value : autocompleteValue}
        variables={filteredVariables ?? undefined}
        placeholder={placeholder}
        disabled={disabled}
        onChange={onChange}
      />
    );
  }

  return type === VARIABLE_TYPE.BUTTON ? (
    <ButtonSelect
      value={value as string}
      buttons={buttons}
      onChange={onChange}
    />
  ) : (
    <Autocomplete
      freeSolo
      disableClearable
      size="small"
      disabled={disabled}
      value={autocompleteValue}
      options={options}
      PopperComponent={({ style, ...props }) => (
        <Popper
          {...props}
          style={{
            ...style,
            width: "fit-content",
            minWidth: style?.width,
          }}
        />
      )}
      renderOption={(params, option) => {
        const { key, ...otherParams } =
          params as React.HTMLAttributes<HTMLLIElement> & { key: string };
        if (option === "true" || option === "false" || option === RANDOM_TEMPLATE) {
          return (
            <MenuItem key={key} {...otherParams}>
              <Typography variant="body2">{option}</Typography>
            </MenuItem>
          );
        }
        const optionValue = convertValue(option);
        return !isVariableObject(optionValue) ? (
          <MenuItem
            key={key}
            {...otherParams}
            disabled
            sx={{
              display: "flex",
              flexDirection: "row",
              justifyContent: "space-between",
            }}
          >
            <Typography
              variant="body2"
              sx={{
                flex: 1,
                marginRight: "16px",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                minWidth: 0,
              }}
            >
              {option}
            </Typography>
          </MenuItem>
        ) : (
          <VariableMenuItem
            key={key}
            variable={optionValue}
            {...otherParams}
          />
        );
      }}
      getOptionLabel={(option) => {
        if (Array.isArray(option)) return option.join(", ");
        if (typeof option === "boolean" || typeof option === "number") {
          return String(option);
        }
        const optionValue = convertValue(option);
        if (isVariableObject(optionValue)) return getVariableLabel(optionValue);
        return String(option);
      }}
      renderInput={(params) => {
        const { key, ...otherParams } =
          params as AutocompleteRenderInputParams & { key: string };
        return (
          <TextField
            key={key}
            error={hasError}
            {...otherParams}
            sx={{
              "& .MuiInputBase-input": {
                fontSize: "14px",
                fontStyle:
                  isVariableObject(trueValue) && (trueValue as Variable).isMagic
                    ? "italic"
                    : "normal",
              },
            }}
            InputProps={{
              ...params.InputProps,
              placeholder: disabled
                ? t("ui.valueSelect.selectOperator")
                : placeholder ||
                  (type === VARIABLE_TYPE.NUMBER
                    ? t("ui.valueSelect.number")
                    : type === VARIABLE_TYPE.LIST
                    ? t("ui.valueSelect.list")
                    : type === VARIABLE_TYPE.BOOLEAN
                    ? t("ui.valueSelect.boolean")
                    : t("ui.valueSelect.text")),
              endAdornment: isVariableObject(trueValue) ? (
                <VariableIcon
                  size="small"
                  type={(trueValue as Variable).type}
                />
              ) : (
                params.InputProps?.endAdornment
              ),
            }}
          />
        );
      }}
      onChange={(_, selectedValue) => handleChange(selectedValue as string)}
      onInputChange={(_, inputValue, reason) => {
        // Ignore Autocomplete resets; onChange owns option selection and preserves variable references.
        if (reason === "input") handleChange(inputValue);
      }}
    />
  );
};
