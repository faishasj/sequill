import React, { useCallback, useEffect, useId, useState } from "react";
import { Box, Button, ButtonBase, Dialog, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { ExternalLinkIcon, ModalFooter, Wordmark } from "@ui";
import { selectLayout, selectSetLayout, useStore } from "@store";
import { IS_WEB } from "../../../../platform";
import { TITLE_BAR_HEIGHT } from "../../../../window-chrome";

declare const BUILD_YEAR: number;

const linkSx = {
  display: "inline-flex",
  alignItems: "center",
  gap: "4px",
  px: "2px",
  mx: "-2px",
  fontSize: "12px",
  color: "primary.light",
  "&:hover": { textDecoration: "underline" },
  "&:focus-visible, &.Mui-focusVisible": {
    outline: "none",
    backgroundColor: "tokens.selection",
    color: "tokens.onSelection",
  },
} as const;

export const AboutDialog: React.FC = () => {
  const { t } = useTranslation();
  const { aboutOpen } = useStore(selectLayout);
  const setLayout = useStore(selectSetLayout);
  const [version, setVersion] = useState("");
  const titleId = useId();

  const handleClose = useCallback(() => setLayout({ aboutOpen: false }), [setLayout]);

  useEffect(() => {
    if (aboutOpen && !version) window.menuAPI.getVersion().then(setVersion);
  }, [aboutOpen, version]);

  return (
    <Dialog
      open={aboutOpen}
      onClose={handleClose}
      maxWidth={false}
      aria-labelledby={titleId}
      PaperProps={{
        sx: { width: "360px", maxWidth: "calc(100vw - 32px)", backgroundColor: "background.paper" },
      }}
    >
      <Box
        sx={{
          height: `${TITLE_BAR_HEIGHT}px`,
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          px: "16px",
          borderBottom: "1px solid",
          borderColor: "divider",
          backgroundColor: "tokens.chrome",
        }}
      >
        <Typography id={titleId} component="h2" noWrap sx={{ fontWeight: 500, fontSize: "13px" }}>
          {t("about.title")}
        </Typography>
      </Box>
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          gap: "12px",
          px: "16px",
          py: "20px",
          fontSize: "12px",
        }}
      >
        <Box sx={{ color: "text.primary" }}>
          <Wordmark scale={4} />
        </Box>
        <Typography sx={{ fontSize: "12px", color: "text.secondary" }}>{t("splash.tagline")}</Typography>
        <Box>
          <Typography sx={{ fontSize: "12px" }} data-about-version>
            {version ? t(IS_WEB ? "about.webVersion" : "about.version", { version }) : "\u00a0"}
          </Typography>
          <Typography sx={{ fontSize: "12px", color: "text.secondary" }}>{t("about.copyright", { year: BUILD_YEAR })}</Typography>
          <Typography sx={{ fontSize: "12px", color: "text.secondary" }}>{t("about.license")}</Typography>
        </Box>
        <Box sx={{ display: "flex", flexWrap: "wrap", columnGap: "16px", rowGap: "4px", mt: "4px" }}>
          <ButtonBase onClick={() => window.menuAPI.openLink("website")} sx={linkSx}>
            {t("about.website")}
            <ExternalLinkIcon sx={{ fontSize: "12px" }} />
          </ButtonBase>
          <ButtonBase onClick={() => window.menuAPI.openLink("source")} sx={linkSx}>
            {t("about.source")}
            <ExternalLinkIcon sx={{ fontSize: "12px" }} />
          </ButtonBase>
          <ButtonBase onClick={() => setLayout({ licensesOpen: true })} sx={linkSx}>
            {t("about.licenses")}
          </ButtonBase>
        </Box>
      </Box>
      <ModalFooter>
        <Button size="small" variant="contained" disableElevation onClick={handleClose}>
          {t("about.close")}
        </Button>
      </ModalFooter>
    </Dialog>
  );
};
