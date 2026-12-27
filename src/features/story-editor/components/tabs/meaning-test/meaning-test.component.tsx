import { useTranslation } from "react-i18next";
import React, { useEffect, useId, useLayoutEffect, useMemo, useState } from "react";
import { Box, TextField, Typography } from "@mui/material";
import { selectNodeLabels, selectVariables } from "@features/story-editor/store";
import { useStore } from "@store";
import { FieldRow, Hint, useLoadingDelay, VariableIcon } from "@ui";
import { getMeaningTest, getTargetLabel, loadMeaningModel, MeaningTarget } from "@utils";
import { MeaningModel } from "../../../../../lib/meaning";
import { getMeaningModelInfo } from "../../../../../meaning-models";
import { MeaningModelProgress } from "../../meaning-model-progress";
import { inputSx } from "../inspector-card/inspector-card.component";

const TEST_PAUSE = 250;

export const useMeaningThreshold = (): number => {
  const modelId = useStore((s) => s.story.meaningModel);
  return useStore((s) => s.story.meaningThreshold) ?? getMeaningModelInfo(modelId).threshold;
};

export const MeaningTest: React.FC<{
  label: React.ReactNode;
  placeholder: string;
  phrases: string[];
  threshold: number;
  labelWidth: number;
  onResize?: () => void;
}> = ({ label, placeholder, phrases, threshold, labelWidth, onResize }) => {
  const { t } = useTranslation();
  const id = useId();
  const hintId = `${id}-hint`;
  const modelId = useStore((s) => s.story.meaningModel);
  const [text, setText] = useState("");
  const [model, setModel] = useState<MeaningModel | null | "failed">(null);

  useEffect(() => {
    let current = true;
    setModel(null);
    loadMeaningModel(modelId).then((loaded) => {
      if (current) setModel(loaded ? loaded.model : "failed");
    });
    return () => {
      current = false;
    };
  }, [modelId]);

  const showLoading = useLoadingDelay(model === null) && !!text.trim();

  // Debounce scoring; transformer embeddings take time.
  const [scored, setScored] = useState<{ phrases: string[]; scores: number[] } | null>(null);
  useEffect(() => {
    const typed = text.replace(/\s+/g, " ").trim();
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
      TEST_PAUSE,
    );
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [model, text, phrases]);

  const rows = useMemo(
    () => (scored && text.trim() ? getMeaningTest(scored.phrases, scored.scores, threshold) : []),
    [scored, text, threshold],
  );

  const percentWidth = Math.max(
    ...rows.map((row) => t("inspector.paths.percent", { percent: row.percent }).length),
  );

  useLayoutEffect(() => onResize?.(), [onResize, rows.length, showLoading, model]);

  return (
    <FieldRow
      label={label}
      htmlFor={id}
      labelWidth={labelWidth}
      below={
        model === "failed" ? (
          <Hint id={hintId} error>
            {t("inspector.paths.meaningModelMissing")}
          </Hint>
        ) : showLoading ? (
          <MeaningModelProgress modelId={modelId} />
        ) : rows.length ? (
          <Box id={hintId} role="list" sx={{ display: "flex", flexDirection: "column" }}>
            {rows.map((row) => (
              <Box
                key={row.phrase}
                role="listitem"
                data-wins={row.wins || undefined}
                sx={{
                  display: "flex",
                  gap: "8px",
                  padding: "2px 10px",
                  fontSize: "12px",
                  color: row.wins ? "tokens.onSelection" : row.passes ? "text.primary" : "text.secondary",
                  backgroundColor: row.wins ? "tokens.selection" : undefined,
                }}
              >
                <Typography
                  component="span"
                  sx={{ fontSize: "inherit", width: `${percentWidth}ch`, textAlign: "right", flexShrink: 0 }}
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
        id={id}
        size="small"
        fullWidth
        value={text}
        placeholder={placeholder}
        onChange={(e) => setText(e.target.value)}
        inputProps={{ "aria-describedby": hintId }}
        sx={inputSx}
      />
    </FieldRow>
  );
};

export const VariableMeaningTests: React.FC<{
  targets: MeaningTarget[];
  labelWidth?: number;
  onResize?: () => void;
}> = ({ targets, labelWidth = 88, onResize }) => {
  const { t } = useTranslation();
  const variables = useStore(selectVariables);
  const nodeLabels = useStore(selectNodeLabels);
  const threshold = useMeaningThreshold();
  return (
    <>
      {targets.map(({ variable, key, phrases }) => {
        const label = getTargetLabel(variable, key, variables, nodeLabels);
        return (
          <MeaningTest
            key={JSON.stringify([variable.id, key])}
            label={
              <Box component="span" title={label} sx={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <VariableIcon type={variable.type} size="small" />
                <Typography
                  component="span"
                  noWrap
                  sx={{ fontSize: "inherit", lineHeight: "1.4375em", fontStyle: variable.isMagic ? "italic" : undefined }}
                >
                  {label}
                </Typography>
              </Box>
            }
            placeholder={t("inspector.card.testValue")}
            phrases={phrases}
            threshold={threshold}
            labelWidth={labelWidth}
            onResize={onResize}
          />
        );
      })}
    </>
  );
};

export const ConditionMeaningTests: React.FC<{ targets: MeaningTarget[]; onResize?: () => void }> = ({
  targets,
  onResize,
}) =>
  targets.length ? (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        paddingTop: "8px",
        borderTop: "1px dashed",
        borderColor: "divider",
      }}
    >
      <VariableMeaningTests targets={targets} labelWidth={76} onResize={onResize} />
    </Box>
  ) : null;
