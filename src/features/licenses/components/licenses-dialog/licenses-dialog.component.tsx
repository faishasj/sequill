import React, { useCallback, useEffect, useId, useState } from "react";
import { Box, Button, Dialog, MenuItem, MenuList, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Hint, ModalFooter } from "@ui";
import { selectLayout, selectSetLayout, useStore } from "@store";
import { TITLE_BAR_HEIGHT } from "../../../../window-chrome";
import { IS_WEB } from "../../../../platform";
import { mergeLicenses, ThirdPartyLicense } from "../../../../third-party-licenses";

/** Open Chromium's 5 MB licence page in the browser. */
const CHROMIUM: ThirdPartyLicense = { name: "Chromium", license: "BSD-3-Clause", text: "" };

export const LicensesDialog: React.FC = () => {
  const { t } = useTranslation();
  const { licensesOpen } = useStore(selectLayout);
  const setLayout = useStore(selectSetLayout);
  const [licenses, setLicenses] = useState<ThirdPartyLicense[] | null>(null);
  const [selected, setSelected] = useState(0);
  const [chromiumMissing, setChromiumMissing] = useState(false);
  const titleId = useId();
  const textId = useId();

  const handleClose = useCallback(() => setLayout({ licensesOpen: false }), [setLayout]);

  const openChromium = useCallback(
    () => window.menuAPI.openChromiumLicenses().then((opened) => setChromiumMissing(!opened)),
    [],
  );

  useEffect(() => {
    if (licensesOpen && !licenses) {
      window.menuAPI
        .readThirdPartyLicenses()
        .then((list) => setLicenses(list.length && !IS_WEB ? mergeLicenses([list, [CHROMIUM]]) : list));
    }
  }, [licensesOpen, licenses]);

  const current = licenses?.[selected];

  return (
    <Dialog
      open={licensesOpen}
      onClose={handleClose}
      maxWidth={false}
      aria-labelledby={titleId}
      PaperProps={{
        sx: {
          width: "760px",
          maxWidth: "calc(100vw - 32px)",
          height: "600px",
          maxHeight: "calc(100vh - 64px)",
          backgroundColor: "background.paper",
        },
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
          {t("licenses.title")}
        </Typography>
      </Box>
      <Box sx={{ flex: "1 1 auto", minHeight: 0, display: "flex" }}>
        {licenses?.length === 0 && (
          <Box sx={{ p: "16px" }}>
            <Hint>{t("licenses.missing")}</Hint>
          </Box>
        )}
        {licenses && licenses.length > 0 && (
          <>
            <MenuList
              autoFocusItem
              aria-label={t("licenses.list")}
              sx={{
                width: "240px",
                flexShrink: 0,
                overflowY: "auto",
                borderRight: "1px solid",
                borderColor: "divider",
              }}
            >
              {licenses.map((entry, index) => (
                <MenuItem
                  key={`${entry.name}@${entry.version ?? ""}`}
                  selected={index === selected}
                  aria-controls={textId}
                  onFocus={() => setSelected(index)}
                  onClick={() => setSelected(index)}
                  sx={{ gap: "8px" }}
                >
                  <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                    {entry.name}
                  </Box>
                  {entry.version && (
                    <Box
                      component="span"
                      sx={{ ml: "auto", flexShrink: 0, color: index === selected ? "inherit" : "text.secondary" }}
                    >
                      {entry.version}
                    </Box>
                  )}
                </MenuItem>
              ))}
            </MenuList>
            {current && (
              <Box
                // Remount on selection so a new licence starts at the top.
                key={`${current.name}@${current.version ?? ""}`}
                id={textId}
                role="region"
                aria-label={current.name}
                tabIndex={0}
                sx={{ flex: "1 1 auto", minWidth: 0, overflowY: "auto", px: "16px", py: "12px" }}
              >
                <Typography sx={{ fontSize: "12px", fontWeight: 600 }}>
                  {current.version ? `${current.name} ${current.version}` : current.name}
                </Typography>
                <Typography sx={{ fontSize: "11px", color: "text.secondary", mb: "12px" }}>
                  {current.license}
                </Typography>
                {current === CHROMIUM ? (
                  <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "12px" }}>
                    <Typography sx={{ fontSize: "12px" }}>{t("licenses.chromium")}</Typography>
                    <Button size="small" variant="outlined" onClick={openChromium}>
                      {t("licenses.openChromium")}
                    </Button>
                    {chromiumMissing && <Hint>{t("licenses.chromiumMissing")}</Hint>}
                  </Box>
                ) : (
                  <Box
                    component="pre"
                    sx={{
                      m: 0,
                      fontFamily: "inherit",
                      fontSize: "11px",
                      whiteSpace: "pre-wrap",
                      overflowWrap: "anywhere",
                    }}
                  >
                    {current.text}
                  </Box>
                )}
              </Box>
            )}
          </>
        )}
      </Box>
      <ModalFooter>
        <Button size="small" variant="contained" disableElevation onClick={handleClose}>
          {t("licenses.close")}
        </Button>
      </ModalFooter>
    </Dialog>
  );
};
