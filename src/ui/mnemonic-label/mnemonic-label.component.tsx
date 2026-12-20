import React from "react";
import { Box } from "@mui/material";

/** Single inline element to keep labels on one line inside MUI's column-flex Tabs. */
export const MnemonicLabel: React.FC<{ label: string; letter?: string }> = ({
  label,
  letter,
}) => {
  const index = letter ? label.toLowerCase().indexOf(letter.toLowerCase()) : -1;
  if (index === -1) return <span>{label}</span>;

  return (
    <span>
      {label.slice(0, index)}
      <Box
        component="span"
        sx={{
          color: "tokens.amber",
          textDecoration: "underline",
          textUnderlineOffset: "3px",
        }}
      >
        {label[index]}
      </Box>
      {label.slice(index + 1)}
    </span>
  );
};
