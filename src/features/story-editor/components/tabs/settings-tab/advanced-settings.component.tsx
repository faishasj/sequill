import React from "react";
import { useTranslation } from "react-i18next";
import { Box, TextField, Typography } from "@mui/material";
import { useStore } from "@store";
import { selectStory } from "@features/story-editor/store/selectors";
import { doUpdateStory } from "@features/story-editor/store/actions";
import { EyeIcon, FieldLabel, Hint } from "@ui";
import { ListFormat, MapFormat, MAX_DECIMALS, NumberFormat, withFormatPart } from "@models";
import { getRunDisplay } from "../../../../../lib/engine";
import { formatValue, formatVariable } from "../../../../../lib/runtime";
import { CardLabel } from "../inspector-card/inspector-card.component";

const NUMBER_EXAMPLE = 1234567.891;

const FIELD_WIDTH = "88px";

const fieldSx = {
  width: FIELD_WIDTH,
  flexShrink: 0,
  "& .MuiInputBase-root": { height: "26px", fontSize: "12px" },
  "& .MuiInputBase-input": { padding: "0 8px", whiteSpace: "pre" },
};

const PartRow: React.FC<{ id: string; label: string; children: React.ReactNode }> = ({ id, label, children }) => (
  <Box sx={{ display: "flex", alignItems: "center", gap: "10px" }}>
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
    </Box>
    {children}
  </Box>
);

/** A text part of a format: kept as typed, spaces included; blank takes the default, which the placeholder shows. */
const TextPart: React.FC<{
  id: string;
  label: string;
  value: string | undefined;
  placeholder?: string;
  onChange: (value: string) => void;
}> = ({ id, label, value, placeholder, onChange }) => (
  <PartRow id={id} label={label}>
    <TextField
      id={id}
      size="small"
      value={value ?? ""}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      inputProps={{ spellCheck: false }}
      sx={fieldSx}
    />
  </PartRow>
);

const Group: React.FC<{
  label: string;
  kind: "list" | "number" | "map";
  example: string;
  children: React.ReactNode;
}> = ({ label, kind, example, children }) => {
  const { t } = useTranslation();
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: "4px" }}>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", minWidth: 0 }}>
        <CardLabel>{label}</CardLabel>
        <Box sx={{ display: "flex", alignItems: "center", gap: "6px", minWidth: 0, color: "text.secondary" }}>
          <EyeIcon sx={{ fontSize: "12px", flexShrink: 0 }} />
          <Typography
            data-format-example={kind}
            sx={{
              minWidth: 0,
              color: "inherit",
              fontFamily: "var(--sq-font-prose)",
              fontSize: "13px",
              whiteSpace: "pre",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {t("storySettings.formatExample", { example })}
          </Typography>
        </Box>
      </Box>
      {children}
    </Box>
  );
};

export const AdvancedSettings: React.FC = () => {
  const { t } = useTranslation();
  const story = useStore(selectStory);
  const updateStory = useStore(doUpdateStory);

  const display = getRunDisplay(story);
  const items = [
    t("storySettings.listExample.first"),
    t("storySettings.listExample.second"),
    t("storySettings.listExample.third"),
  ];
  const mapExample = { [items[0]]: 2, [items[1]]: 0.5 };

  const setList = (part: keyof ListFormat) => (value: string) =>
    updateStory({ listFormat: withFormatPart(story.listFormat, part, value) }, t("undo.setListFormat"));
  const setNumber = <K extends keyof NumberFormat>(part: K, value: NumberFormat[K] | "") =>
    updateStory({ numberFormat: withFormatPart(story.numberFormat, part, value) }, t("undo.setNumberFormat"));
  const setMap = (part: keyof MapFormat) => (value: string) =>
    updateStory({ mapFormat: withFormatPart(story.mapFormat, part, value) }, t("undo.setMapFormat"));

  return (
    <>
      <Hint>{t("storySettings.displayHint")}</Hint>

      <Group label={t("storySettings.lists")} kind="list" example={formatValue(items, "LIST", display)}>
        <TextPart
          id="story-list-separator"
          label={t("storySettings.listSeparator")}
          value={story.listFormat?.separator}
          placeholder={display.list.separator}
          onChange={setList("separator")}
        />
        <TextPart
          id="story-list-last-separator"
          label={t("storySettings.listLastSeparator")}
          value={story.listFormat?.lastSeparator}
          placeholder={display.list.lastSeparator}
          onChange={setList("lastSeparator")}
        />
        <TextPart
          id="story-list-empty"
          label={t("storySettings.listEmpty")}
          value={story.listFormat?.empty}
          onChange={setList("empty")}
        />
      </Group>

      <Group label={t("storySettings.numbers")} kind="number" example={formatValue(NUMBER_EXAMPLE, "NUMBER", display)}>
        <PartRow id="story-number-decimals" label={t("storySettings.numberDecimals")}>
          <TextField
            id="story-number-decimals"
            type="number"
            size="small"
            value={story.numberFormat?.decimals ?? ""}
            onChange={(e) => {
              const n = parseFloat(e.target.value);
              setNumber("decimals", isNaN(n) ? undefined : Math.min(MAX_DECIMALS, Math.max(0, Math.round(n))));
            }}
            inputProps={{ min: 0, max: MAX_DECIMALS, step: 1 }}
            sx={fieldSx}
          />
        </PartRow>
        <TextPart
          id="story-number-thousands"
          label={t("storySettings.numberThousands")}
          value={story.numberFormat?.thousands}
          onChange={(value) => setNumber("thousands", value)}
        />
        <TextPart
          id="story-number-decimal-mark"
          label={t("storySettings.numberDecimalMark")}
          value={story.numberFormat?.decimalMark}
          placeholder={display.number.decimalMark}
          onChange={(value) => setNumber("decimalMark", value)}
        />
      </Group>

      <Group
        label={t("storySettings.maps")}
        kind="map"
        example={formatVariable({ id: "example", type: "MAP", valueType: "NUMBER", value: mapExample }, display)}
      >
        <TextPart
          id="story-map-key-separator"
          label={t("storySettings.mapKeySeparator")}
          value={story.mapFormat?.keySeparator}
          placeholder={display.map.keySeparator}
          onChange={setMap("keySeparator")}
        />
        <TextPart
          id="story-map-separator"
          label={t("storySettings.mapSeparator")}
          value={story.mapFormat?.separator}
          placeholder={display.map.separator}
          onChange={setMap("separator")}
        />
        <TextPart
          id="story-map-empty"
          label={t("storySettings.mapEmpty")}
          value={story.mapFormat?.empty}
          onChange={setMap("empty")}
        />
      </Group>
    </>
  );
};
