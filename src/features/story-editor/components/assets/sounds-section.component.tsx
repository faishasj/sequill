import { useTranslation } from "react-i18next";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Box, List, ListItemButton, Typography } from "@mui/material";
import { DEFAULT_SOUND_VOLUME, getSoundVolume, Sound } from "@models";
import { useStore } from "@store";
import {
  AlertDialog,
  AlertDialogProps,
  LoadingBar,
  MusicIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  rowMenuProps,
  StopIcon,
  TrashIcon,
  useRowMenu,
} from "@ui";
import {
  filterByName,
  formatDuration,
  fromSoundDraft,
  getNewSoundName,
  getSoundDeletionWarning,
  SoundDraft,
  toSoundDraft,
} from "@utils";
import { selectSounds, selectStory } from "@features/story-editor/store/selectors";
import { doAddSound, doDeleteSound, doReorderSounds, doUpdateSound } from "@features/story-editor/store/actions";
import { useSoundPicker } from "../../hooks/use-sound-picker";
import { useSoundPreview } from "../../hooks/use-sound-preview";
import {
  EmptyRow,
  HOVER_ROW_SX,
  indent,
  ROW_HEIGHT,
  RowAction,
  RowActions,
  SectionHeader,
  SortableItem,
  SortableList,
} from "../explorer/explorer-rows.component";
import { SoundEditor } from "./sound-editor.component";

const NEW_SOUND = "new";

export const SoundsSection: React.FC<{
  filter: string;
  isOpen: (key: string) => boolean;
  toggle: (key: string) => void;
  open: (key: string) => void;
}> = ({ filter, isOpen, toggle, open }) => {
  const { t } = useTranslation();
  const story = useStore(selectStory);
  const sounds = useStore(selectSounds);
  const addSound = useStore(doAddSound);
  const updateSound = useStore(doUpdateSound);
  const deleteSound = useStore(doDeleteSound);
  const reorderSounds = useStore(doReorderSounds);
  const { pick: pickSound, reading } = useSoundPicker<string>();
  const preview = useSoundPreview();

  const [draft, setDraft] = useState<SoundDraft | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<AlertDialogProps | null>(null);
  const { open: openMenu, element: menu } = useRowMenu();
  const { playingId, play, stop, setVolume } = preview;

  const edit = useCallback(
    (next: SoundDraft | null, creating = false) => {
      stop();
      setDraft(next);
      setIsNew(creating);
      setError(null);
    },
    [stop],
  );

  const adding = reading?.target === NEW_SOUND ? reading.file : null;
  useEffect(() => {
    if (adding !== null) open("sounds");
  }, [adding, open]);

  const startNew = useCallback(async () => {
    const picked = await pickSound(NEW_SOUND);
    if (!picked) return;
    open("sounds");
    const name = getNewSoundName(picked.file, useStore.getState().story.sounds ?? []);
    edit({ id: crypto.randomUUID(), name, ...picked, volume: DEFAULT_SOUND_VOLUME }, true);
  }, [pickSound, open, edit]);

  const replace = useCallback(async () => {
    const id = draft?.id;
    const picked = await pickSound(id);
    if (!picked) return;
    stop();
    setDraft((current) => (current?.id === id ? { ...current, ...picked } : current));
  }, [draft?.id, pickSound, stop]);

  const save = useCallback(() => {
    if (!draft) return;
    const result = fromSoundDraft(draft, sounds);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    if (isNew) addSound(result.sound);
    else updateSound(result.sound.id, result.sound);
    edit(null);
  }, [draft, sounds, isNew, addSound, updateSound, edit]);

  const change = useCallback(
    (next: SoundDraft) => {
      setDraft(next);
      setError(null);
      if (playingId === next.id) setVolume(next.volume);
    },
    [playingId, setVolume],
  );

  const togglePlay = useCallback(
    (sound: Sound) => {
      if (playingId === sound.id) stop();
      else void play(sound.id, sound.data, getSoundVolume(sound));
    },
    [playingId, play, stop],
  );

  const remove = useCallback(
    (sound: Sound) => {
      const confirm = () => {
        if (draft?.id === sound.id) edit(null);
        if (playingId === sound.id) stop();
        deleteSound(sound.id);
      };
      const warning = getSoundDeletionWarning(story, sound.id);
      if (!warning) {
        confirm();
        return;
      }
      setDialog({
        title: t("sounds.deleteTitle", { name: sound.name }),
        content: warning,
        confirmLabel: t("sounds.delete"),
        onConfirm: confirm,
      });
    },
    [draft, playingId, story, deleteSound, edit, stop, t],
  );

  const shown = useMemo(() => {
    const matching = new Set(filterByName(sounds, filter));
    return sounds.filter((sound) => matching.has(sound) || sound.id === draft?.id);
  }, [sounds, filter, draft?.id]);
  const sectionOpen = isOpen("sounds");

  const editor = draft && (
    <SoundEditor
      draft={draft}
      isNew={isNew}
      error={error}
      reading={reading?.target === draft.id ? reading.file : null}
      playing={playingId === draft.id}
      onChange={change}
      onPlay={() => togglePlay(draft)}
      onReplace={replace}
      onSave={save}
      onCancel={() => edit(null)}
    />
  );

  return (
    <>
      <SectionHeader
        title={t("sounds.sounds")}
        open={sectionOpen}
        onToggle={() => {
          stop();
          toggle("sounds");
        }}
        count={sounds.length}
        onMenu={(position) => openMenu([{ label: t("sounds.add"), action: startNew }], position)}
      >
        <RowAction label={t("sounds.add")} onClick={startNew}>
          <PlusIcon />
        </RowAction>
      </SectionHeader>
      {sectionOpen && (
        <List dense disablePadding sx={{ flex: 1, minHeight: 0, overflowY: "auto", pb: "8px" }}>
          {adding !== null && (
            <Box
              role="status"
              sx={{
                height: ROW_HEIGHT,
                display: "flex",
                alignItems: "center",
                gap: "8px",
                pl: indent(1),
                pr: "12px",
                backgroundColor: "tokens.raised",
              }}
            >
              <MusicIcon sx={{ fontSize: "12px", color: "tokens.cyan" }} />
              <Typography noWrap variant="body2" sx={{ flex: 1, minWidth: 0, fontSize: "12px" }}>
                {t("sounds.adding", { file: adding })}
              </Typography>
              <LoadingBar size="small" />
            </Box>
          )}
          {isNew && editor}
          <SortableList id="sounds" onMove={reorderSounds}>
            {shown.map((sound, index) => {
              const playing = playingId === sound.id;
              return (
                <SortableItem key={sound.id} id={sound.id} index={index} disabled={!!draft || !!filter || sounds.length < 2}>
                  {(handleProps) =>
                    !isNew && draft?.id === sound.id ? (
                      editor
                    ) : (
                      <Box
                        {...handleProps}
                        {...rowMenuProps((position) =>
                          openMenu(
                            [
                              { label: t(playing ? "sounds.stop" : "sounds.play"), action: () => togglePlay(sound) },
                              { label: t("sounds.edit"), action: () => edit(toSoundDraft(sound)) },
                              { label: t("sounds.delete"), action: () => remove(sound) },
                            ],
                            position,
                          ),
                        )}
                        sx={HOVER_ROW_SX}
                      >
                        <ListItemButton
                          onClick={() => edit(toSoundDraft(sound))}
                          sx={{
                            flex: 1,
                            minWidth: 0,
                            height: "100%",
                            pl: indent(1),
                            pr: "8px",
                            gap: "8px",
                            "&:hover": { backgroundColor: "transparent" },
                          }}
                        >
                          <MusicIcon sx={{ fontSize: "12px", color: "tokens.cyan" }} />
                          <Typography noWrap variant="body2" sx={{ flex: 1, minWidth: 0, fontSize: "12px" }}>
                            {sound.name}
                          </Typography>
                          <Typography variant="body2" sx={{ fontSize: "12px", color: "text.secondary" }}>
                            {formatDuration(sound.duration)}
                          </Typography>
                        </ListItemButton>
                        <RowActions>
                          <RowAction
                            label={t(playing ? "sounds.stopNamed" : "sounds.playNamed", { name: sound.name })}
                            onClick={() => togglePlay(sound)}
                          >
                            {playing ? <StopIcon /> : <PlayIcon />}
                          </RowAction>
                          <RowAction
                            label={t("sounds.editNamed", { name: sound.name })}
                            onClick={() => edit(toSoundDraft(sound))}
                          >
                            <PencilIcon />
                          </RowAction>
                          <RowAction label={t("sounds.deleteNamed", { name: sound.name })} onClick={() => remove(sound)}>
                            <TrashIcon />
                          </RowAction>
                        </RowActions>
                      </Box>
                    )
                  }
                </SortableItem>
              );
            })}
          </SortableList>
          {shown.length === 0 && !isNew && adding === null && (
            <EmptyRow depth={1}>{t(sounds.length ? "ui.noMatches" : "sounds.none")}</EmptyRow>
          )}
        </List>
      )}
      <AlertDialog open={!!dialog} dialog={dialog} onClose={() => setDialog(null)} />
      {menu}
    </>
  );
};
