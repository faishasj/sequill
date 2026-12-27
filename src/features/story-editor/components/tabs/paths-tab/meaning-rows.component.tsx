import { useTranslation } from "react-i18next";
import React, { useMemo } from "react";
import { selectVariables } from "@features/story-editor/store";
import { Path, PathOptions } from "@models";
import { useStore } from "@store";
import { FieldRow, PercentField } from "@ui";
import { getMeaningPhrases } from "@utils";
import { MeaningTest, useMeaningThreshold } from "../meaning-test/meaning-test.component";

export const MeaningRows: React.FC<{
  paths: Path[];
  pathOptions?: PathOptions;
  setPathOptions: (modifier: (pathOptions: PathOptions) => PathOptions, name: string) => void;
  labelWidth: number;
}> = ({ paths, pathOptions, setPathOptions, labelWidth }) => {
  const { t } = useTranslation();
  const storyThreshold = useMeaningThreshold();
  const variables = useStore(selectVariables);
  const phrases = useMemo(() => getMeaningPhrases(paths, variables), [paths, variables]);

  if (!phrases.length) return null;

  return (
    <>
      <FieldRow label={t("inspector.paths.matchAt")} htmlFor="node-similarity" labelWidth={labelWidth}>
        <PercentField
          id="node-similarity"
          value={pathOptions?.meaningThreshold}
          placeholder={storyThreshold}
          onChange={(meaningThreshold) =>
            setPathOptions((p) => ({ ...p, meaningThreshold }), t("undo.setMeaningThreshold"))
          }
        />
      </FieldRow>
      <MeaningTest
        label={t("inspector.paths.testReply")}
        placeholder={t("inspector.paths.testReplyPlaceholder")}
        phrases={phrases}
        threshold={pathOptions?.meaningThreshold ?? storyThreshold}
        labelWidth={labelWidth}
      />
    </>
  );
};
