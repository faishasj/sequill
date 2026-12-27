import { t } from "@i18n";
import { useCallback, useEffect, useRef } from "react";
import { RootState, SaveStatus, useStore } from "@store";
import {
  Autosave,
  createAutosave,
  createStoryFileWrites,
  getStoryJson,
  Recovery,
  serializeRecovery,
  setRecentTitle,
  storyFileName,
} from "@utils";
import { IS_WEB } from "../../../platform";
import { selectHasUnsavedChanges } from "@features/story-editor/store";
import { commitDrafts } from "./use-draft-commit";

export const AUTOSAVE_DELAY = 2000;

type FileState = RootState & { filePath: string };

const savesToFile = (state: RootState): state is FileState =>
  state.filePath !== null && state.userData.autosave;

const setSaveStatus = (saveStatus: SaveStatus | null) => {
  const state = useStore.getState();
  if (state.layout.saveStatus !== saveStatus) state.setLayout({ saveStatus });
};

const report = (errorMessage: string) => useStore.getState().setLayout({ errorMessage });

const storyJson = (state: RootState) => JSON.stringify(state.story, null, 2);

/** Set once the editor fails (`stopAutosave`): autosave writes nothing more in this page. */
let stopped = false;
let inProgress: Promise<void> = Promise.resolve();

/** Stop autosave and settle its current write before error recovery writes a replacement copy. */
export const stopAutosave = (): Promise<void> => {
  stopped = true;
  return inProgress;
};

/** Guard unload until close-time writes settle. `releaseOnLoad` clears the guard once another story loads. */
const guardUnload = () => {
  const ask = (event: BeforeUnloadEvent) => {
    event.preventDefault();
    event.returnValue = "";
  };
  window.addEventListener("beforeunload", ask);
  let unsubscribe = (): void => undefined;
  const release = () => {
    unsubscribe();
    window.removeEventListener("beforeunload", ask);
  };
  const releaseOnLoad = (loadCount: number) => {
    if (useStore.getState().loadCount !== loadCount) {
      release();
      return;
    }
    unsubscribe = useStore.subscribe((state) => {
      if (state.loadCount !== loadCount) release();
    });
  };
  return { release, releaseOnLoad };
};

/** Wait for all autosave writes, including the final write on editor close. */
export const autosaveSettled = (): Promise<void> => inProgress;

const failureOf = (writing: Promise<string | null>): Promise<string | null> =>
  writing.catch((error: unknown) => (error instanceof Error && error.message ? error.message : String(error)));

export const storyFileWrites = createStoryFileWrites();

/**
 * In-memory story whose file and recovery writes both failed; offered until restored or discarded, with
 * unload guarded.
 */
export interface UnkeptStory {
  recovery: Recovery;
  reason: string;
  /** Stops the page asking before it closes, once the story is discarded. */
  release: () => void;
}

let unkept: UnkeptStory | null = null;

export const getUnkeptStory = (): UnkeptStory | null => unkept;

export const forgetUnkeptStory = () => {
  unkept = null;
};

/** Debounce edits and flush on blur; save to the story or recovery copy. Mount once in the editor. */
export const useAutosave = () => {
  const autosaveRef = useRef<Autosave | null>(null);

  useEffect(() => {
    // Until the first write, a recovery copy may be on disk from before a restore.
    let recoveryOnDisk = true;
    let fileFailed = false;
    let recoveryFailed = false;

    // Retry recovery-copy deletion on later writes if it fails.
    const clearRecovery = async () => {
      if (!recoveryOnDisk) return;
      try {
        await window.menuAPI.clearRecovery();
        recoveryOnDisk = false;
      } catch (error) {
        console.error("Couldn't delete the recovery copy:", error);
      }
    };

    const keepRecentTitle = (filePath: string, title: unknown) => {
      const { userData, setUserData } = useStore.getState();
      const recentFiles = setRecentTitle(userData.recentFiles, filePath, title);
      if (recentFiles === userData.recentFiles) return;
      const updated = { ...userData, recentFiles };
      setUserData(updated);
      void window.menuAPI.saveUserData(updated);
    };

    let failure = "";

    // On close, use the departing story state and leave the status bar alone. Return whether either
    // copy was kept.
    const write = async (state = useStore.getState(), closing = false): Promise<boolean> => {
      if (stopped) return true;
      const { story, filePath, loadCount, _savedStoryJson } = state;
      const setStatus = closing ? (): void => undefined : setSaveStatus;
      if (!selectHasUnsavedChanges(state)) {
        setStatus(savesToFile(state) ? "saved" : null);
        await clearRecovery();
        return true;
      }
      if (savesToFile(state)) {
        setStatus("saving");
        const error = await storyFileWrites.write(
          state.filePath,
          loadCount,
          getStoryJson(story),
          () => failureOf(window.menuAPI.autosaveStory(storyJson(state), state.filePath)),
          (reason) => !reason,
        );
        if (stopped) return true;
        const now = useStore.getState();
        if (!error) {
          fileFailed = false;
          keepRecentTitle(filePath, story.title);
          // Don't update saved state if the story or its destination changed during the write.
          if (
            now.loadCount === loadCount &&
            now.filePath === filePath &&
            now._savedStoryJson === _savedStoryJson
          ) {
            now.markSaved(story);
          }
          setStatus(selectHasUnsavedChanges(useStore.getState()) ? "saving" : "saved");
          await clearRecovery();
          return true;
        }
        setStatus("failed");
        // Report close-time failures on Welcome instead of the unmounted editor.
        if (!fileFailed && !closing) {
          report(t("editor.autosaveFailed", { file: storyFileName(state.filePath, story.title), reason: error }));
        }
        fileFailed = true;
      } else {
        setStatus(null);
      }
      if (stopped) return true;
      const error = await failureOf(window.menuAPI.writeRecovery(serializeRecovery({ story, filePath })));
      if (error) {
        if (!recoveryFailed && !closing) {
          report(t(IS_WEB ? "editor.recoveryFailedWeb" : "editor.recoveryFailed", { reason: error }));
        }
        recoveryFailed = true;
        failure = error;
        return false;
      }
      recoveryFailed = false;
      recoveryOnDisk = true;
      return true;
    };

    const track = (writing: Promise<unknown>): Promise<void> => {
      inProgress = writing.then((): void => undefined, (): void => undefined);
      return writing.then((): void => undefined);
    };

    const autosave = createAutosave(() => track(write()), AUTOSAVE_DELAY);
    autosaveRef.current = autosave;

    const unsubscribe = useStore.subscribe((state, prev) => {
      if (state.story !== prev.story && state.loadCount === prev.loadCount) {
        if (savesToFile(state)) setSaveStatus("saving");
        autosave.schedule();
      } else if (
        state.loadCount !== prev.loadCount ||
        state.filePath !== prev.filePath ||
        state._savedStoryJson !== prev._savedStoryJson ||
        state.userData.autosave !== prev.userData.autosave
      ) {
        autosave.schedule();
        void autosave.flush();
      }
    });

    const onBlur = (): void => void autosave.flush();
    window.addEventListener("blur", onBlur);

    autosave.schedule();
    void autosave.flush();

    return () => {
      unsubscribe();
      window.removeEventListener("blur", onBlur);
      // On unmount, settle pending writes then save the departing story unless error recovery owns it.
      const leaving = useStore.getState();
      autosave.dispose();
      // Guard unload through the final write; retain the guard if neither copy can be kept.
      const guard = guardUnload();
      // Track the whole close-time chain, not just its first write.
      inProgress = autosave
        .idle()
        // Compare against the file after pending writes settle, including edits undone while writing.
        .then(() => storyFileWrites.settled(leaving.filePath, leaving.loadCount, leaving._savedStoryJson))
        .then((written) => write({ ...leaving, _savedStoryJson: written }, true))
        .catch((error: unknown) => {
          failure = error instanceof Error && error.message ? error.message : String(error);
          return false;
        })
        .then((kept) => {
          storyFileWrites.release(leaving.loadCount);
          if (kept) {
            guard.release();
            return;
          }
          // Neither copy was kept; offer the in-memory story on Welcome and retain the unload guard.
          guard.releaseOnLoad(leaving.loadCount);
          unkept = {
            recovery: { story: leaving.story, filePath: leaving.filePath },
            reason: failure,
            release: guard.release,
          };
        });
      autosaveRef.current = null;
      setSaveStatus(null);
    };
  }, []);

  const flush = useCallback(() => {
    commitDrafts();
    return autosaveRef.current?.flush() ?? Promise.resolve();
  }, []);

  /** Synchronous close-time autosave; true when no unsaved changes remain. */
  const saveOnClose = useCallback((): boolean => {
    commitDrafts();
    const state = useStore.getState();
    // A pending write may contain a different version even if the story appears saved.
    const landing = storyFileWrites.landingOther(state.filePath, getStoryJson(state.story));
    if (!selectHasUnsavedChanges(state) && !landing) return true;
    if (!savesToFile(state)) return false;
    if (window.menuAPI.autosaveStoryOnClose(storyJson(state), state.filePath)) return false;
    state.markSaved(state.story);
    return true;
  }, []);

  /** Flush autosave and pending file writes; compare the current story against what actually landed. */
  const settle = useCallback(async (): Promise<boolean> => {
    await flush();
    const { filePath, loadCount, _savedStoryJson } = useStore.getState();
    const held = await storyFileWrites.settled(filePath, loadCount, _savedStoryJson);
    const now = useStore.getState();
    return (
      now.loadCount === loadCount &&
      now.filePath === filePath &&
      getStoryJson(now.story) === held
    );
  }, [flush]);

  return { flush, settle, saveOnClose };
};
