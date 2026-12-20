import { useTranslation } from "react-i18next";
import React from "react";
import { SvgIconProps } from "@mui/material";
import { ProblemSeverity } from "@utils";
import { CircleAlertSolidIcon, WarningDiamondSolidIcon } from "../icons";

const SEVERITY = {
  error: { Icon: CircleAlertSolidIcon, colour: "tokens.red" },
  warning: { Icon: WarningDiamondSolidIcon, colour: "tokens.amber" },
} as const;

export interface SeverityIconProps extends Omit<SvgIconProps, "fontSize"> {
  severity: ProblemSeverity;
  /** Draws in `currentColor` instead of the severity's colour (selected rows, zero counts). */
  inherit?: boolean;
}

export const SeverityIcon: React.FC<SeverityIconProps> = ({ severity, inherit, sx, ...props }) => {
  const { t } = useTranslation();
  const { Icon, colour } = SEVERITY[severity];
  const label = t(`ui.severity.${severity}`);
  return (
    <Icon
      titleAccess={label}
      {...props}
      sx={[
        { fontSize: "12px", flexShrink: 0, color: inherit ? "inherit" : colour },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    />
  );
};
