import { getIntlLocale, t } from "@i18n";
import { MEANING_MODEL_LABEL, Story } from "@models";
import { getMeaningModelInfo } from "../meaning-models";
import { getImageBytes } from "../image-files";
import { getSoundBytes } from "../sound-files";
import type { AssetsPane, SettingsField } from "../store/slices/layout-slice";
import { DEFAULT_THEME_ID, themes } from "../themes";
import { getCssSummary, getScriptSummary } from "./codeSummary";
import { DEFAULT_ICON, getStoryIcon, getUsedImages } from "./images";
import { usesMeaning } from "./meaningConditions";
import { formatFileSize } from "./sounds";
import { getLanguageName } from "./storyLanguage";

export interface ExportSummaryRow {
  field: SettingsField | AssetsPane;
  label: string;
  value: string;
}

const getAssetsRow = (field: AssetsPane, label: string, bytes: number[]): ExportSummaryRow[] =>
  bytes.length
    ? [{ field, label, value: `${bytes.length} (${formatFileSize(bytes.reduce((total, size) => total + size, 0))})` }]
    : [];

/** Show only assets and settings the export carries, omitting default English. */
export const getExportSummary = (story: Story): ExportSummaryRow[] => {
  const themeId = story.theme ?? DEFAULT_THEME_ID;
  const meaning: ExportSummaryRow[] = usesMeaning(story)
    ? [{ field: "meaningModel", label: t("export.meaningModel"), value: MEANING_MODEL_LABEL[getMeaningModelInfo(story.meaningModel).id] }]
    : [];
  const icon = getStoryIcon(story);
  const images = new Set([...getUsedImages(story.nodes, story.images), ...(icon === DEFAULT_ICON ? [] : [icon])]);
  return [
    { field: "icon", label: t("export.icon"), value: icon.name },
    { field: "theme", label: t("export.theme"), value: themes.find((theme) => theme.id === themeId)?.name ?? themeId },
    { field: "customCss", label: t("export.customCss"), value: getCssSummary(story.customCss) },
    { field: "script", label: t("export.script"), value: getScriptSummary(story.script) },
    ...meaning,
    ...getAssetsRow("images", t("images.images"), [...images].map(({ data }) => getImageBytes(data))),
    ...getAssetsRow("sounds", t("sounds.sounds"), (story.sounds ?? []).map(({ data }) => getSoundBytes(data))),
    { field: "typewriter", label: t("export.typewriter"), value: story.typewriter ? t("export.on") : t("export.off") },
    {
      field: "rememberProgress",
      label: t("export.progress"),
      value: story.rememberProgress === false ? t("export.notRemembered") : t("export.remembered"),
    },
    ...(story.language
      ? [{ field: "language" as const, label: t("export.language"), value: getLanguageName(story.language, getIntlLocale()) }]
      : []),
  ];
};

/**
 * When the last export was written, to go before its path: `Exported at 10:58 PM` today, else
 * `Exported 28 Nov at 10:58 PM` (`Exported 28 Nov 2025 at …` in another year).
 */
export const getExportedLabel = (
  exportedAt: string,
  now: Date = new Date(),
  locale: string = getIntlLocale(),
  timeZone?: string,
): string => {
  const at = new Date(exportedAt);
  if (isNaN(at.getTime())) return t("export.exported");
  const parts = (date: Date) =>
    new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  const time = at.toLocaleTimeString(locale, { timeZone, hour: "numeric", minute: "2-digit" });
  if (parts(at) === parts(now)) return t("export.exportedAt", { time });
  const sameYear = parts(at).slice(0, 4) === parts(now).slice(0, 4);
  const date = at.toLocaleDateString(locale, {
    timeZone,
    day: "numeric",
    month: "short",
    ...(!sameYear && { year: "numeric" }),
  });
  return t("export.exportedOn", { date, time });
};
