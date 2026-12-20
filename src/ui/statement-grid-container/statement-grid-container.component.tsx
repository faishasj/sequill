import { Box, styled } from "@mui/material";

export const StatementGridContainer = styled(Box)({
  display: "grid",
  gridTemplateColumns:
    "45px minmax(80px, auto) minmax(100px, auto) minmax(100px, 1fr) minmax(80px, auto)",
  gap: "8px",
  alignItems: "center",
  padding: "16px",
});
