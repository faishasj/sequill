import { t } from "@i18n";
import { useEffect, useCallback, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { selectLocale, useStore } from "@store";
import { Story } from "@models";
import { NewStoryModal } from "@features/new-story/components";
import { AlertDialog, AlertDialogProps } from "@ui";
import { getStoryJson, openStoryFile } from "@utils";
import type { StoryFileRead } from "../../../story-files";
import { exampleStories } from "../../../examples";
import { storyFileWrites, useAutosave } from "./use-autosave";
import { commitDrafts } from "./use-draft-commit";
import { addStoryToRecent, keepOpenedStory } from "./keep-opened-story";
import { claimOpenRequest, newOpenRequest, OpenRequest } from "./open-request";
import { onStoryHandedOver } from "./picked-story";
import { getRecentTitle, Opening, pickStory, readStory } from "./opening-story";

/**
 * Render `dialogs`: the New story form, and the question before replacing unsaved changes. Flush
 * autosave first. The main process confirms close/reload.
 */
export const useStoryFileHandlers = () => {
  const navigate = useNavigate();
  const loadStory = useStore((state) => state.loadStory);
  const restoreStory = useStore((state) => state.restoreStory);
  const setFilePath = useStore((state) => state.setFilePath);
  const markSaved = useStore((state) => state.markSaved);
  const title = useStore((state) => state.story.title);
  const filePath = useStore((state) => state.filePath);
  const locale = useStore(selectLocale);
  const loadCount = useStore((state) => state.loadCount);

  const setLayout = useStore((state) => state.setLayout);

  const [dialog, setDialog] = useState<AlertDialogProps | null>(null);
  const [newStoryOpen, setNewStoryOpen] = useState(false);
  const { flush, settle, saveOnClose } = useAutosave();

  // Settle pending writes before asking to discard changes.
  const unlessDiscarding = useCallback(async (replace: () => void, stillWanted: () => boolean, opening?: Opening) => {
    const replaceIfWanted = () => {
      if (stillWanted()) replace();
      else opening?.hide();
    };
    if (await settle()) {
      replaceIfWanted();
      return;
    }
    opening?.hide();
    if (!stillWanted()) return;
    setDialog({
      title: t("files.discardTitle"),
      content: t("files.discardDetail"),
      confirmLabel: t("files.discardChanges"),
      onConfirm: opening ? () => void opening.show().then(replaceIfWanted) : replaceIfWanted,
    });
  }, [settle]);

  const handleNew = useCallback(() => setNewStoryOpen(true), []);

  useEffect(() => setNewStoryOpen(false), [loadCount]);

  const handleCreate = useCallback(
    (created: Story) =>
      unlessDiscarding(() => {
        loadStory(created, null);
        navigate("/edit/new", { replace: true });
      }, claimOpenRequest().isLatest),
    [unlessDiscarding, loadStory, navigate],
  );

  const handleOpenExample = useCallback(
    (themeId: string) => {
      const story = exampleStories.find((s) => s.theme === themeId);
      if (!story) return;
      unlessDiscarding(() => {
        loadStory(story, null);
        navigate("/edit/new", { replace: true });
      }, claimOpenRequest().isLatest);
    },
    [unlessDiscarding, loadStory, navigate],
  );

  // Recheck after autosave and discard confirmation. The final synchronous check cannot race the load.
  const openResult = useCallback(
    (read: StoryFileRead, opening: Opening, stillWanted: () => boolean) => {
      if (!stillWanted()) {
        opening.hide();
        return;
      }
      const opened = openStoryFile(read, getRecentTitle(read.filePath));
      if ("error" in opened) {
        opening.hide();
        setLayout({ errorMessage: opened.error });
        return;
      }
      const { story } = opened;
      unlessDiscarding(() => {
        const asked = useStore.getState();
        const load = (filePath: string | null) => {
          if (filePath) {
            loadStory(story, filePath);
            addStoryToRecent(filePath, story.title);
          } else {
            restoreStory(story, null);
          }
          navigate("/edit/opened", { replace: true });
        };
        // Persist web imports first. Drop superseded opens; recheck discard if the current story changed.
        const stillCurrent = () => mounted.current && stillWanted();
        keepOpenedStory(read.filePath, story.title, (filePath) => {
          if (!stillCurrent()) {
            opening.hide();
            return;
          }
          if (useStore.getState().story === asked.story) {
            load(filePath);
            return;
          }
          void unlessDiscarding(() => load(filePath), stillCurrent, opening);
        });
      }, stillWanted, opening);
    },
    [unlessDiscarding, loadStory, restoreStory, navigate, setLayout],
  );

  const handleOpen = useCallback(async () => {
    let request: OpenRequest | null = null;
    const picked = await pickStory(() => {
      request = claimOpenRequest();
    });
    if (picked) openResult(picked.read, picked.opening, request.isLatest);
  }, [openResult]);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Don't reopen the file being edited or supersede a newer request; recheck after reading and
  // before load.
  const handleOpenFile = useCallback(async () => {
    const request = newOpenRequest();
    const taken = await window.menuAPI.takeFileToOpen();
    if (!taken || !request.claim()) return;
    const { filePath } = taken;
    // File identity checking is async; at commit time ensure the checked path still matches the current story.
    let checkedPath: string | null = null;
    const isOpenFile = async () => {
      const current = useStore.getState().filePath;
      const same = current !== null && (await window.menuAPI.isSameFile(filePath, current));
      checkedPath = current;
      return same || useStore.getState().filePath !== current;
    };
    if (await isOpenFile()) return;
    const { read, opening } = await readStory(filePath);
    if (await isOpenFile()) {
      opening.hide();
      return;
    }
    openResult(read, opening, () => request.isLatest() && useStore.getState().filePath === checkedPath);
  }, [openResult]);

  // Record the save in Recent but keep the editor's path/state if it loaded another story or changed
  // destination.
  const applySave = useCallback(
    (
      result: Awaited<ReturnType<typeof window.menuAPI.saveStory>>,
      written: Story,
      loadCount: number,
      from: string | null,
    ) => {
      if (!result) return;
      if ("error" in result) {
        setLayout({ errorMessage: t("editor.saveFailed", { reason: result.error }) });
        return;
      }
      storyFileWrites.note(result.filePath, loadCount, getStoryJson(written));
      const now = useStore.getState();
      if (now.loadCount === loadCount && now.filePath === from) {
        setFilePath(result.filePath);
        markSaved(written);
      }
      addStoryToRecent(result.filePath, written.title);
    },
    [setLayout, setFilePath, markSaved],
  );

  // Serialize Save and Save As so quick successive saves cannot create duplicate files.
  const saving = useRef<Promise<void>>(Promise.resolve());
  const queueSave = useCallback((save: (onPicked: () => void) => Promise<void>) => {
    const next = saving.current.then(async () => {
      try {
        await save(() => setLayout({ savingFile: true }));
      } finally {
        setLayout({ savingFile: false });
      }
    });
    // A failed save is its caller's to report; the next one still runs.
    saving.current = next.catch((): void => undefined);
    return next;
  }, [setLayout]);

  // Wait for autosave, then read the current story and path together. Skip a save if its load was
  // replaced; track writes to the current file.
  const handleSave = useCallback(() => {
    const asked = useStore.getState().loadCount;
    return queueSave(async (onPicked) => {
      await flush();
      const { story: current, filePath: path, loadCount } = useStore.getState();
      if (loadCount !== asked) return;
      if (path !== null) onPicked();
      const json = JSON.stringify(current, null, 2);
      const result =
        path === null
          ? await window.menuAPI.saveStory(json, undefined, onPicked)
          : await storyFileWrites.write(
              path,
              loadCount,
              getStoryJson(current),
              () => window.menuAPI.saveStory(json, path),
              (saved) => !!saved && !("error" in saved),
            );
      applySave(result, current, loadCount, path);
    });
  }, [queueSave, flush, applySave]);

  const handleSaveAs = useCallback(() => {
    const asked = useStore.getState().loadCount;
    return queueSave(async (onPicked) => {
      await flush();
      const { story: current, filePath: path, loadCount } = useStore.getState();
      if (loadCount !== asked) return;
      const result = await window.menuAPI.saveStoryAs(JSON.stringify(current, null, 2), onPicked);
      applySave(result, current, loadCount, path);
    });
  }, [queueSave, flush, applySave]);

  const handleDownload = useCallback(() => {
    commitDrafts();
    const current = useStore.getState().story;
    window.menuAPI.downloadStory?.(JSON.stringify(current, null, 2), current.title);
  }, []);

  useEffect(() => {
    const unsubNew = window.menuAPI.onNew(handleNew);
    const unsubOpen = window.menuAPI.onOpen(handleOpen);
    const unsubOpenFile = window.menuAPI.onOpenFile(handleOpenFile);
    const unsubSave = window.menuAPI.onSave(handleSave);
    const unsubSaveAs = window.menuAPI.onSaveAs(handleSaveAs);
    const unsubOpenExample = window.menuAPI.onOpenExample(handleOpenExample);
    const unsubDownload = window.menuAPI.onDownload?.(handleDownload);
    // A file the OS asked to open before this listened, as while the Welcome screen offered the
    // recovery copy back.
    handleOpenFile();

    return () => {
      unsubNew();
      unsubOpen();
      unsubOpenFile();
      unsubSave();
      unsubSaveAs();
      unsubOpenExample();
      unsubDownload?.();
    };
  }, [handleNew, handleOpen, handleOpenFile, handleSave, handleSaveAs, handleOpenExample, handleDownload]);

  useEffect(
    () => onStoryHandedOver(({ read, opening, request }) => openResult(read, opening, request.isLatest)),
    [openResult],
  );

  useEffect(() => {
    const refuseUnload = (e: BeforeUnloadEvent) => {
      if (saveOnClose()) return;
      // Browsers ask on `preventDefault`; Electron and older browsers on `returnValue`.
      e.preventDefault();
      e.returnValue = false;
    };
    window.addEventListener("beforeunload", refuseUnload);
    return () => window.removeEventListener("beforeunload", refuseUnload);
  }, [saveOnClose]);

  useEffect(() => {
    if (filePath) {
      document.title = t("editor.windowTitle", { title });
    } else {
      document.title = "Sequill";
    }
  }, [filePath, title, locale]);

  return {
    handleNew,
    handleOpen,
    handleSave,
    handleSaveAs,
    handleDownload,
    dialogs: (
      <>
        <NewStoryModal open={newStoryOpen} onCreate={handleCreate} onClose={() => setNewStoryOpen(false)} />
        <AlertDialog open={!!dialog} dialog={dialog} onClose={() => setDialog(null)} />
      </>
    ),
  };
};
