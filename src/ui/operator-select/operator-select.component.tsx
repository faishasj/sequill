import { useTranslation } from "react-i18next";
import { OutlinedSelect, SelectCaret } from "../outlined-select/outlined-select.component";
import {
  ACTION,
  ACTION_LABEL,
  ACTION_SHORTHAND,
  COMPARATOR,
  COMPARATOR_LABEL,
  COMPARATOR_SHORTHAND,
  getActions,
  getComparators,
  MapValueType,
  VARIABLE_TYPE,
  withMeansComparator,
} from "@models";
import { MenuItem, Typography, useTheme } from "@mui/material";

interface OperatorSelectProps<T extends COMPARATOR | ACTION> {
  value: T;
  onChange: (value: T) => void;
  operators: T[];
  getLabel: (operator: T) => string;
  placeholder?: string;
  isError?: (operator: T) => boolean;
}

export const OperatorSelect = <T extends COMPARATOR | ACTION>({
  value,
  onChange,
  operators,
  getLabel,
  placeholder: placeholderProp,
}: OperatorSelectProps<T>) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const placeholder = placeholderProp ?? t("ui.operator");
  return (
    <OutlinedSelect
      displayEmpty
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
      error={!!value && !operators.includes(value)}
      renderValue={(selected) => (
        <>
          <Typography
            variant="body2"
            noWrap
            component="span"
            sx={{ fontSize: "inherit" }}
            color={selected ? "inherit" : theme.palette.text.disabled}
          >
            {selected ? getLabel(selected) : placeholder}
          </Typography>
          <SelectCaret />
        </>
      )}
    >
      <MenuItem disabled value={""}>
        <Typography variant="body2" color={theme.palette.text.disabled}>
          {placeholder}
        </Typography>
      </MenuItem>
      {operators.map((operator) => (
        <MenuItem key={operator} value={operator}>
          <Typography variant="body2">{getLabel(operator)}</Typography>
        </MenuItem>
      ))}
    </OutlinedSelect>
  );
};

const withSymbol = (symbol: string, label: string) => (symbol === label ? label : `${symbol} ${label}`);

export const ComparatorSelect: React.FC<{
  value: COMPARATOR;
  onChange: (value: COMPARATOR) => void;
  leftHandType: VARIABLE_TYPE;
  /** Entry type, when `leftHandType` is a map. */
  valueType?: MapValueType;
  /** Offer **means** too: a condition on a Text node's reply, on one of its paths. */
  meaning?: boolean;
}> = ({ value, onChange, leftHandType, valueType, meaning }) => {
  const { t } = useTranslation();
  const comparators = leftHandType ? getComparators(leftHandType, valueType) : [];
  return (
    <OperatorSelect<COMPARATOR>
      value={value}
      onChange={onChange}
      operators={meaning ? withMeansComparator(comparators) : comparators}
      getLabel={(comparator) => withSymbol(COMPARATOR_SHORTHAND[comparator], COMPARATOR_LABEL[comparator])}
      placeholder={t("ui.comparison")}
    />
  );
};

export const ActionSelect: React.FC<{
  value: ACTION;
  onChange: (value: ACTION) => void;
  leftHandType: VARIABLE_TYPE;
  /** Entry type, when `leftHandType` is a map. */
  valueType?: MapValueType;
}> = ({ value, onChange, leftHandType, valueType }) => {
  const { t } = useTranslation();
  return (
    <OperatorSelect<ACTION>
      value={value}
      onChange={onChange}
      operators={leftHandType ? getActions(leftHandType, valueType) : []}
      getLabel={(action) => withSymbol(ACTION_SHORTHAND[action], ACTION_LABEL[action])}
      placeholder={t("ui.action")}
    />
  );
};
