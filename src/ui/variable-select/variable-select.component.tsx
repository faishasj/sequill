import { Box, MenuItem, Typography, useTheme } from "@mui/material";
import { useTranslation } from "react-i18next";
import { LinkResponseVariable, Variable } from "@models";
import { getVariableLabel } from "@utils";
import { VariableMenuItem } from "../variable-menu-item/variable-menu-item.component";
import { VariableIcon } from "../variable-icon/variable-icon.component";
import { OutlinedSelect, SelectCaret } from "../outlined-select/outlined-select.component";

/** The menu values of the Function and link rows; variable ids never take them. */
const FUNCTION_ROW = " function";
const LINK_ROW = " link";

/** Optional Function and link choices convert the condition instead of selecting a variable. */
export const VariableSelect: React.FC<{
  variables: Variable[];
  value: string;
  onChange: (value: string) => void;
  onPickFunction?: () => void;
  isFunction?: boolean;
  onPickLink?: () => void;
  isLink?: boolean;
}> = ({ variables, value, onChange, onPickFunction, isFunction, onPickLink, isLink }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const linkAfter = variables.findIndex((v) => v.id === LinkResponseVariable.id);

  return (
    <OutlinedSelect
      displayEmpty
      value={isFunction ? FUNCTION_ROW : isLink ? LINK_ROW : value || ""}
      onChange={(e) => {
        const picked = e.target.value as string;
        if (picked === FUNCTION_ROW) onPickFunction?.();
        else if (picked === LINK_ROW) onPickLink?.();
        else onChange(picked);
      }}
      error={!isFunction && !isLink && !variables.find((v) => v.id === value)}
      renderValue={(selected) => {
        if (selected === FUNCTION_ROW)
          return (
            <>
              <Typography variant="body2" noWrap component="span" sx={{ fontSize: "inherit" }}>
                {t("ui.functionRow")}
              </Typography>
              <SelectCaret />
            </>
          );
        const selectedVariable =
          selected === LINK_ROW ? LinkResponseVariable : variables.find((v) => v.id === selected);
        return (
          <>
            <Box
              component="span"
              sx={{ display: "flex", alignItems: "center", gap: "6px", minWidth: 0 }}
            >
              {selectedVariable && <VariableIcon type={selectedVariable.type} size="small" />}
              <Typography
                variant="body2"
                noWrap
                component="span"
                sx={{
                  fontSize: "inherit",
                  color: selectedVariable ? "inherit" : theme.palette.text.disabled,
                  fontStyle: selectedVariable?.isMagic ? "italic" : "normal",
                }}
              >
                {selectedVariable ? getVariableLabel(selectedVariable) : t("ui.variable")}
              </Typography>
            </Box>
            <SelectCaret />
          </>
        );
      }}
    >
      <MenuItem disabled value="">
        <Typography variant="body2" color={theme.palette.text.disabled}>
          {t("ui.variable")}
        </Typography>
      </MenuItem>
      {variables.flatMap((v, i) => [
        <VariableMenuItem key={v.id} value={v.id} variable={v} />,
        ...(onPickLink && i === Math.max(linkAfter, 0)
          ? [<VariableMenuItem key={LINK_ROW} value={LINK_ROW} variable={LinkResponseVariable} />]
          : []),
      ])}
      {onPickFunction && <MenuItem value={FUNCTION_ROW}>{t("ui.functionRow")}</MenuItem>}
    </OutlinedSelect>
  );
};
