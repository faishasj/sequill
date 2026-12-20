import { styled, AccordionDetails as MuiAccordionDetails } from "@mui/material";

export const AccordionDetails = styled(MuiAccordionDetails)(({ theme }) => ({
  padding: theme.spacing(2),
  paddingTop: theme.spacing(1),
}));
