import React from "react";
import { IconButton, Tooltip } from "@mui/material";
import { BookOpenIcon } from "@ui";
import type { DocsPage } from "../../../../../docs-links";

interface DocsButtonProps {
  page: DocsPage;
  title: string;
}

export const DocsButton: React.FC<DocsButtonProps> = ({ page, title }) => (
  <Tooltip title={title}>
    <IconButton
      aria-label={title}
      onClick={() => window.menuAPI.openDocs(page)}
      sx={{ width: "24px", height: "22px", p: 0, color: "text.secondary" }}
    >
      <BookOpenIcon sx={{ fontSize: "12px" }} />
    </IconButton>
  </Tooltip>
);
