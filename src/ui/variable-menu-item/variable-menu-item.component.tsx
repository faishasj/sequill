import { MenuItem, MenuItemProps, Typography } from "@mui/material";
import { VariableIcon } from "../variable-icon/variable-icon.component";
import { Variable } from "@models";
import { getVariableLabel } from "@utils";
import { forwardRef } from "react";

export const VariableMenuItem = forwardRef<
  HTMLLIElement,
  MenuItemProps & {
    variable: Variable;
    disabled?: boolean;
    displayIcon?: boolean;
    fontStyle?: "normal" | "italic";
  }
>((props, ref) => {
  const {
    variable,
    disabled,
    displayIcon = true,
    fontStyle,
    ...otherProps
  } = props;

  return (
    <MenuItem
      {...{
        ref,
        value: variable.id,
        disabled,
        ...otherProps,
        component: "div",
        sx: {
          display: "flex",
          flexDirection: "row",
          justifyContent: "space-between",
        },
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
          fontStyle: fontStyle || variable.isMagic ? "italic" : "normal",
        }}
      >
        {getVariableLabel(variable)}
      </Typography>
      {displayIcon && <VariableIcon type={variable.type} size="small" />}
    </MenuItem>
  );
});
