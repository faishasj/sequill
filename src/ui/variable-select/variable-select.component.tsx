import { Box, Divider, ListSubheader, MenuItem, SvgIconProps, Typography, useTheme } from "@mui/material";
import { useTranslation } from "react-i18next";
import { ACTION, ACTION_LABEL, LinkResponseVariable, SoundActions, Variable } from "@models";
import { getVariableLabel } from "@utils";
import { VariableMenuItem } from "../variable-menu-item/variable-menu-item.component";
import { MusicIcon, SlidersIcon, StopIcon, VolumeIcon } from "../icons";
import { VariableIcon } from "../variable-icon/variable-icon.component";
import { OutlinedSelect, SelectCaret } from "../outlined-select/outlined-select.component";

/** The menu values of the Function and link rows; variable ids never take them. */
const FUNCTION_ROW = " function";
const LINK_ROW = " link";

const isSoundRow = (picked: string): picked is ACTION => SoundActions.includes(picked as ACTION);

const SOUND_ACTION_ICON: Partial<Record<ACTION, React.FC<SvgIconProps>>> = {
  [ACTION.PLAY_MUSIC]: MusicIcon,
  [ACTION.PLAY_SOUND]: VolumeIcon,
  [ACTION.STOP_MUSIC]: StopIcon,
  [ACTION.SET_MUSIC_VOLUME]: SlidersIcon,
};

const SoundActionIcon: React.FC<{ action: ACTION }> = ({ action }) => {
  const Icon = SOUND_ACTION_ICON[action];
  return <Icon sx={{ fontSize: "12px", mx: "2px", color: "tokens.cyan" }} />;
};

const subheaderSx = {
  backgroundColor: "transparent",
  color: "text.secondary",
  fontSize: "11px",
  fontWeight: 600,
  letterSpacing: "0.08em",
  lineHeight: "24px",
  px: "12px",
  position: "static",
  textTransform: "uppercase",
} as const;

/**
 * Optional Function, link and sound action choices convert the condition or action instead of selecting
 * a variable.
 */
export const VariableSelect: React.FC<{
  variables: Variable[];
  value: string;
  onChange: (value: string) => void;
  onPickFunction?: () => void;
  isFunction?: boolean;
  onPickLink?: () => void;
  isLink?: boolean;
  onPickSoundAction?: (action: ACTION) => void;
  soundAction?: ACTION;
}> = ({
  variables,
  value,
  onChange,
  onPickFunction,
  isFunction,
  onPickLink,
  isLink,
  onPickSoundAction,
  soundAction,
}) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const placeholder = onPickSoundAction ? t("ui.variableOrSound") : t("ui.variable");
  const linkAfter = variables.findIndex((v) => v.id === LinkResponseVariable.id);

  return (
    <OutlinedSelect
      displayEmpty
      value={isFunction ? FUNCTION_ROW : isLink ? LINK_ROW : soundAction ?? (value || "")}
      onChange={(e) => {
        const picked = e.target.value as string;
        if (picked === FUNCTION_ROW) onPickFunction?.();
        else if (picked === LINK_ROW) onPickLink?.();
        else if (onPickSoundAction && isSoundRow(picked)) onPickSoundAction(picked);
        else onChange(picked);
      }}
      error={!isFunction && !isLink && !soundAction && !variables.find((v) => v.id === value)}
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
        if (soundAction)
          return (
            <>
              <Box component="span" sx={{ display: "flex", alignItems: "center", gap: "6px", minWidth: 0 }}>
                <SoundActionIcon action={soundAction} />
                <Typography variant="body2" noWrap component="span" sx={{ fontSize: "inherit" }}>
                  {ACTION_LABEL[soundAction]}
                </Typography>
              </Box>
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
                {selectedVariable ? getVariableLabel(selectedVariable) : placeholder}
              </Typography>
            </Box>
            <SelectCaret />
          </>
        );
      }}
    >
      {!onPickSoundAction && (
        <MenuItem disabled value="">
          <Typography variant="body2" color={theme.palette.text.disabled}>
            {placeholder}
          </Typography>
        </MenuItem>
      )}
      {onPickSoundAction && [
        <ListSubheader key="sounds" sx={subheaderSx}>
          {t("sounds.sounds")}
        </ListSubheader>,
        ...SoundActions.map((action) => (
          <MenuItem key={action} value={action} sx={{ justifyContent: "space-between", gap: "16px" }}>
            {ACTION_LABEL[action]}
            <SoundActionIcon action={action} />
          </MenuItem>
        )),
        ...(variables.length
          ? [
              <Divider key="divider" />,
              <ListSubheader key="variables" sx={subheaderSx}>
                {t("explorer.variables")}
              </ListSubheader>,
            ]
          : []),
      ]}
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
