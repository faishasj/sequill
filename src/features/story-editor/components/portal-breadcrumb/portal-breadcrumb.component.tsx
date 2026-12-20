import { useTranslation } from "react-i18next";
import { Box, IconButton, Link, Typography, useTheme } from "@mui/material";
import { ArrowLeftIcon } from "@ui";
import { Portal } from "@models";

interface PortalBreadcrumbProps {
  portal: Portal;
  onBack: () => void;
}

export const PortalBreadcrumb: React.FC<PortalBreadcrumbProps> = ({
  portal,
  onBack,
}) => {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <Box
      sx={{
        position: "absolute",
        top: "8px",
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 10,
        display: "flex",
        alignItems: "center",
        gap: "8px",
        backgroundColor: theme.palette.background.paper,
        border: `1px solid ${theme.palette.divider}`,
        padding: "4px 12px 4px 4px",
      }}
    >
      <IconButton size="small" onClick={onBack}>
        <ArrowLeftIcon fontSize="small" />
      </IconButton>
      <Link
        onClick={onBack}
        underline="hover"
        sx={{ color: "text.secondary", fontSize: "11px", cursor: "pointer" }}
      >
        {t("explorer.mainGraph")}
      </Link>
      <Typography
        variant="caption"
        sx={{ color: "text.secondary", fontSize: "11px" }}
      >
        /
      </Typography>
      <Typography
        variant="caption"
        sx={{ color: "text.secondary", fontSize: "11px", fontWeight: 700 }}
      >
        {portal.name}
      </Typography>
    </Box>
  );
};
