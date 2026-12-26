import { useTranslation } from "react-i18next";
import React, { useEffect, useMemo, useState } from "react";
import { Box, TextField, Typography } from "@mui/material";
import { Path, PathOptions } from "@models";
import { useStore } from "@store";
import { FieldRow, Hint, PercentField, useLoadingDelay } from "@ui";
import { getMeaningPhrases, getMeaningTest, loadMeaningModel } from "@utils";
import { MeaningModel } from "../../../../../lib/meaning";
import { getMeaningModelInfo } from "../../../../../meaning-models";
import { MeaningModelProgress } from "../../meaning-model-progress";
import { inputSx } from "../inspector-card/inspector-card.component";

const TEST_REPLY_PAUSE = 250;

export const MeaningRows: React.FC<{
  paths: Path[];
  pathOptions?: PathOptions;
  setPathOptions: (modifier: (pathOptions: PathOptions) => PathOptions, name: string) => void;
  labelWidth: number;
}> = ({ paths, pathOptions, setPathOptions, labelWidth }) => {
  const { t } = useTranslation();
  const modelId = useStore((s) => s.story.meaningModel);
  const storyThreshold = useStore((s) => s.story.meaningThreshold) ?? getMeaningModelInfo(modelId).threshold;
  const [reply, setReply] = useState("");
  const [model, setModel] = useState<MeaningModel | null | "failed">(null);

  const phrases = useMemo(() => getMeaningPhrases(paths), [paths]);
  const threshold = pathOptions?.meaningThreshold ?? storyThreshold;
  const shown = phrases.length > 0;

  useEffect(() => {
    if (!shown) return;
    let current = true;
    setModel(null);
    loadMeaningModel(modelId).then((loaded) => {
      if (current) setModel(loaded ? loaded.model : "failed");
    });
    return () => {
      current = false;
    };
  }, [shown, modelId]);

  const showLoading = useLoadingDelay(shown && model === null) && !!reply.trim();

  // Debounce scoring; transformer embeddings take time.
  const [scored, setScored] = useState<{ phrases: string[]; scores: number[] } | null>(null);
  useEffect(() => {
    const typed = reply.replace(/\s+/g, " ").trim();
    if (!model || model === "failed" || !typed) {
      setScored(null);
      return;
    }
    let current = true;
    const timer = setTimeout(
      () =>
        model.warm([typed, ...phrases], () => {
          if (current) setScored({ phrases, scores: model.similarity(typed, phrases) });
        }),
      TEST_REPLY_PAUSE,
    );
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [model, reply, phrases]);

  const rows = useMemo(
    () => (scored && reply.trim() ? getMeaningTest(scored.phrases, scored.scores, threshold) : []),
    [scored, reply, threshold],
  );

  if (!shown) return null;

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
      <FieldRow
        label={t("inspector.paths.testReply")}
        htmlFor="node-test-reply"
        labelWidth={labelWidth}
        below={
          model === "failed" ? (
            <Hint id="node-test-reply-hint" error>
              {t("inspector.paths.meaningModelMissing")}
            </Hint>
          ) : showLoading ? (
            <MeaningModelProgress modelId={modelId} />
          ) : rows.length ? (
            <Box id="node-test-reply-hint" role="list" sx={{ display: "flex", flexDirection: "column" }}>
              {rows.map((row) => (
                <Box
                  key={row.phrase}
                  role="listitem"
                  data-wins={row.wins || undefined}
                  sx={{
                    display: "flex",
                    gap: "8px",
                    padding: "2px 6px",
                    fontSize: "12px",
                    color: row.wins ? "tokens.onSelection" : row.passes ? "text.primary" : "text.secondary",
                    backgroundColor: row.wins ? "tokens.selection" : undefined,
                  }}
                >
                  <Typography
                    component="span"
                    sx={{ fontSize: "inherit", width: "36px", textAlign: "right", flexShrink: 0 }}
                  >
                    {t("inspector.paths.percent", { percent: row.percent })}
                  </Typography>
                  <Typography component="span" noWrap sx={{ fontSize: "inherit" }}>
                    {t("inspector.paths.quotedPhrase", { phrase: row.phrase })}
                  </Typography>
                </Box>
              ))}
            </Box>
          ) : undefined
        }
      >
        <TextField
          id="node-test-reply"
          size="small"
          fullWidth
          value={reply}
          placeholder={t("inspector.paths.testReplyPlaceholder")}
          onChange={(e) => setReply(e.target.value)}
          inputProps={{ "aria-describedby": "node-test-reply-hint" }}
          sx={inputSx}
        />
      </FieldRow>
    </>
  );
};
