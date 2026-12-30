import { useTranslation } from "react-i18next";
import React, { useEffect, useMemo, useState } from "react";
import { useStore } from "@store";
import { selectIcon, selectImages } from "@features/story-editor/store/selectors";
import { WarningHint } from "@ui";
import { getStoryIcon, isIconStretched, isIconTooLarge } from "@utils";
import type { ExportFormat } from "../../../../export-files";

interface Dimensions {
  data: string;
  width: number;
  height: number;
}

const useDimensions = (data: string): Dimensions | null => {
  const [dimensions, setDimensions] = useState<Dimensions | null>(null);

  useEffect(() => {
    const image = new Image();
    image.onload = () => setDimensions({ data, width: image.naturalWidth, height: image.naturalHeight });
    image.src = data;
    return () => {
      image.onload = null;
    };
  }, [data]);

  return dimensions?.data === data ? dimensions : null;
};

/** `format` leaves out warnings about the other one. */
export const IconWarnings: React.FC<{ format?: ExportFormat }> = ({ format }) => {
  const { t } = useTranslation();
  const icon = useStore(selectIcon);
  const images = useStore(selectImages);
  const { data } = useMemo(() => getStoryIcon({ icon, images }), [icon, images]);
  const dimensions = useDimensions(data);
  const stretched = useMemo(
    () => !!dimensions && isIconStretched(data, dimensions.width, dimensions.height),
    [data, dimensions],
  );

  return (
    <>
      {format !== "zip" && isIconTooLarge(data) && <WarningHint>{t("images.iconTooLarge")}</WarningHint>}
      {stretched && <WarningHint>{t("images.iconStretched")}</WarningHint>}
    </>
  );
};
