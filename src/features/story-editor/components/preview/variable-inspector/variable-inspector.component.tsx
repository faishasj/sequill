import React from "react";
import { useTranslation } from "react-i18next";
import { Box, Typography, useTheme } from "@mui/material";
import { Variable } from "@models";
import { getRunValueLabel, getVariableLabel } from "@utils";
import { useStore } from "@store";
import { useShallow } from "zustand/react/shallow";
import { selectNodeLabels } from "@features/story-editor/store";
import { RuntimeVariableMap } from "../../../../../lib/runtime";
import { VariableIcon } from "@ui";

interface VariableInspectorProps {
  runtimeVariables: RuntimeVariableMap;
  storyVariables: Variable[];
}

const SectionLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Typography variant="subtitle1" component="h3" sx={{ px: "12px", pt: "8px", pb: "4px", lineHeight: 1.4 }}>
    {children}
  </Typography>
);

export const VariableInspector: React.FC<VariableInspectorProps> = ({
  runtimeVariables,
  storyVariables,
}) => {
  const { t } = useTranslation();
  const nodeLabels = useStore(useShallow(selectNodeLabels));
  const theme = useTheme();

  const userVars = storyVariables.filter((v) => !v.isMagic);
  const magicVars = storyVariables.filter((v) => v.isMagic);

  const renderVariable = (variable: Variable) => {
    const runtime = runtimeVariables[variable.id];
    if (!runtime) return null;
    const value = getRunValueLabel(variable, runtime.value, nodeLabels);

    return (
      <Box
        component="li"
        key={`${variable.id}-${variable.name}`}
        sx={{
          height: "22px",
          display: "flex",
          alignItems: "center",
          gap: "8px",
          px: "12px",
          fontSize: "12px",
          "&:hover": { backgroundColor: "tokens.hover" },
        }}
      >
        <VariableIcon type={variable.type} size="small" />
        <Box
          component="span"
          sx={{
            flex: "0 1 auto",
            maxWidth: "50%",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            color: theme.palette.variables[variable.type]?.main ?? "text.primary",
          }}
        >
          {getVariableLabel(variable)}
        </Box>
        <Box
          component="span"
          title={value}
          sx={{
            flex: 1,
            minWidth: 0,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            color: "text.secondary",
          }}
        >
          {value}
        </Box>
      </Box>
    );
  };

  const listSx = { listStyle: "none", m: 0, p: 0 };

  return (
    <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", pb: "8px" }}>
      {userVars.length > 0 && (
        <>
          <SectionLabel>{t("run.story")}</SectionLabel>
          <Box component="ul" sx={listSx}>
            {userVars.map(renderVariable)}
          </Box>
        </>
      )}
      {magicVars.length > 0 && (
        <>
          <SectionLabel>{t("run.builtIn")}</SectionLabel>
          <Box component="ul" sx={listSx}>
            {magicVars.map(renderVariable)}
          </Box>
        </>
      )}
    </Box>
  );
};
