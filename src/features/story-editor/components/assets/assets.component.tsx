import { useTranslation } from "react-i18next";
import React, { useEffect, useState } from "react";
import { Box } from "@mui/material";
import { selectLayout, selectSetLayout, useStore } from "@store";
import { FilterField } from "@ui";
import { selectLoadCount, selectSounds } from "@features/story-editor/store/selectors";
import { SectionStack, useOpenSections } from "../section-stack";
import { ImagesSection } from "./images-section.component";
import { SoundsSection } from "./sounds-section.component";

export const Assets: React.FC = () => <StoryAssets key={useStore(selectLoadCount)} />;

const StoryAssets: React.FC = () => {
  const { t } = useTranslation();
  const hasSounds = useStore(selectSounds).length > 0;
  const { soundsFraction, assetsFocus } = useStore(selectLayout);
  const setLayout = useStore(selectSetLayout);

  const [filter, setFilter] = useState("");
  const { isOpen, toggle, open } = useOpenSections(hasSounds ? [] : ["sounds"]);

  useEffect(() => {
    if (hasSounds) open("sounds");
  }, [hasSounds, open]);
  useEffect(() => {
    if (!assetsFocus) return;
    open(assetsFocus);
    setLayout({ assetsFocus: null });
  }, [assetsFocus, open, setLayout]);

  const sections = { filter, isOpen, toggle, open };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: 0, flex: 1 }}>
      <Box sx={{ p: "10px 10px 6px" }}>
        <FilterField label={t("images.filterAssets")} value={filter} onChange={setFilter} />
      </Box>
      <SectionStack
        bottom={<SoundsSection {...sections} />}
        bottomLabel={t("sounds.sounds")}
        bottomOpen={isOpen("sounds")}
        fraction={soundsFraction}
        resizeLabel={t("sounds.resize")}
        onResize={(fraction) => setLayout({ soundsFraction: fraction })}
      >
        <Box component="section" aria-label={t("images.images")}>
          <ImagesSection {...sections} />
        </Box>
      </SectionStack>
    </Box>
  );
};
