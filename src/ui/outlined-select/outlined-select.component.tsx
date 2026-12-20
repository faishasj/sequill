import { Box, Select, styled } from "@mui/material";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const OutlinedSelect = styled(Select<any>)({
  height: "38px",
  cursor: "pointer",
  border: 0,
  "& .MuiSelect-select": {
    display: "flex",
    flexDirection: "row",
    padding: "0px 10px !important",
    alignItems: "center",
    justifyContent: "space-between",
  },
  "& .MuiSelect-icon": {
    display: "none",
  },
});

/** `OutlinedSelect` hides MUI's arrow icon; its `renderValue` ends with this instead. */
export const SelectCaret = () => (
  <Box component="span" aria-hidden sx={{ flexShrink: 0, ml: "6px", color: "text.secondary" }}>
    ▾
  </Box>
);
