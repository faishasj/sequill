import { NodeData, Path, PATH_TYPE, Story } from "@models";
import { getContentLinks, getPathsSelecting } from "./getNodeChoices";
import { getImageUses } from "./images";
import { getSoundNameCheck, getSoundUses, getVariableUses } from "./getStoryProblems";
import { t } from "@i18n";

/** Changing Choice to another path type deletes buttons; Auto disables links. Their paths remain. */
export const getPathTypeWarning = (
  data: NodeData,
  outgoing: Path[],
  pathType: PATH_TYPE,
): string | null => {
  if (pathType === data.pathType) return null;
  const buttons = data.pathType === PATH_TYPE.BUTTON ? data.pathOptions?.buttons ?? [] : [];
  const hadClickableLinks = data.pathType === PATH_TYPE.BUTTON || data.pathType === PATH_TYPE.TEXT;
  const links = hadClickableLinks && pathType === PATH_TYPE.AUTO ? getContentLinks(data.content) : [];
  const selecting = getPathsSelecting(outgoing, [...buttons, ...links].map((c) => c.id)).length;
  const linksSelected = getPathsSelecting(outgoing, links.map((l) => l.id)).length > 0;
  const changes = [
    buttons.length > 0 && t("warnings.choicesDeleted", { count: buttons.length }),
    linksSelected && t("warnings.linksUnclickable"),
  ].filter((change): change is string => !!change);
  if (changes.length === 0) return null;
  const joined = changes.length === 2 ? t("warnings.bothChanges", { first: changes[0], second: changes[1] }) : changes[0];
  const sentence =
    selecting > 0
      ? t("warnings.changesBreakPaths", { changes: joined, count: selecting })
      : t("warnings.changes", { changes: joined });
  return `${sentence[0].toUpperCase()}${sentence.slice(1)}`;
};

/** Marking a node as end or portal exit deletes its outgoing paths. */
export const getPathlessWarning = (outgoing: Path[]): string | null =>
  outgoing.length ? t("warnings.outgoingDeleted", { count: outgoing.length }) : null;

/** Deleting a choice leaves the paths that select it. */
export const getChoiceDeletionWarning = (choiceId: string, outgoing: Path[]): string | null => {
  const selecting = getPathsSelecting(outgoing, [choiceId]).length;
  return selecting ? t("warnings.choicePathsBreak", { count: selecting }) : null;
};

/** Deleting a variable leaves its uses, which then point at nothing. */
export const getVariableDeletionWarning = (story: Story, variableId: string): string | null => {
  const nodes = getVariableUses(story).get(variableId)?.size ?? 0;
  return nodes ? t("warnings.variableStillUsed", { count: nodes }) : null;
};

export const getSoundDeletionWarning = (story: Story, soundId: string): string | null => {
  const nodes = getSoundUses(story).get(soundId)?.size ?? 0;
  const name = story.sounds?.find((sound) => sound.id === soundId)?.name;
  const uses = [
    nodes > 0 && t("warnings.soundStillUsed", { count: nodes }),
    !!name && getSoundNameCheck(story.script)(name) && t("warnings.soundInScript"),
  ].filter((use): use is string => !!use);
  return uses.length ? uses.join(" ") : null;
};

export const getImageDeletionWarning = (story: Story, imageId: string): string | null => {
  const nodes = getImageUses(story.nodes).get(imageId)?.length ?? 0;
  const uses = [
    nodes > 0 && t("images.stillUsed", { count: nodes }),
    story.icon === imageId && t("images.usedAsIcon"),
  ].filter((use): use is string => !!use);
  return uses.length ? uses.join(" ") : null;
};
