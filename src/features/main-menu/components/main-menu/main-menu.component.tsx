import { Box } from "@mui/material";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import type { WelcomeState } from "@features/story-editor";
import { Welcome } from "../welcome/welcome.component";
import { ThemePickerModal } from "../theme-picker-modal";
import { RestoreDialog } from "../restore-dialog";
import { CrashNotice } from "@features/crash/components";
import type { CrashNotice as Notice } from "../../../../crash-reports";
import { TITLE_BAR_HEIGHT } from "../../../../window-chrome";
import { selectSetLayout, selectUserData, useStore } from "@store";
import { openStoryFile, parseRecovery, Recovery } from "@utils";
import type { StoryFileRead } from "../../../../story-files";
import { newStory } from "../../../../store/initial";
import { exampleStories } from "../../../../examples";
import { addStoryToRecent, keepOpenedStory } from "@features/story-editor/hooks/keep-opened-story";
import {
  autosaveSettled,
  forgetUnkeptStory,
  getUnkeptStory,
} from "@features/story-editor/hooks/use-autosave";

export const MainMenu = () => {
  const userData = useStore(selectUserData);
  const loadStory = useStore((state) => state.loadStory);
  const restoreStory = useStore((state) => state.restoreStory);
  const setLayout = useStore(selectSetLayout);
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState<string | null>(
    () => (location.state as WelcomeState | null)?.openError ?? null,
  );
  const [themePickerOpen, setThemePickerOpen] = useState(false);
  const [recovery, setRecovery] = useState<Recovery | null>(null);
  const [unkeptReason, setUnkeptReason] = useState<string | null>(null);
  const [recoveryRead, setRecoveryRead] = useState(false);
  const [crashNotice, setCrashNotice] = useState<Notice | null>(null);
  const [crashNoticeRead, setCrashNoticeRead] = useState(false);
  // Return pending file requests to the editor once Welcome unmounts.
  const showing = useRef(true);
  // Block story opens until recovery and crash notices are read and dismissed; opening early can
  // discard them.
  const ready = recoveryRead && !recovery && crashNoticeRead && !crashNotice;
  const readyRef = useRef(ready);
  readyRef.current = ready;

  const handleRestore = useCallback(
    (restored: Recovery) => {
      setRecovery(null);
      setUnkeptReason(null);
      forgetUnkeptStory();
      restoreStory(restored.story, restored.filePath);
      navigate("/edit/restored", { replace: true });
    },
    [restoreStory, navigate],
  );

  const handleDiscardRecovery = useCallback(() => {
    setRecovery(null);
    setUnkeptReason(null);
    // A story the editor couldn't keep is in neither place: discarding it lets the page close.
    getUnkeptStory()?.release();
    forgetUnkeptStory();
    window.menuAPI
      .clearRecovery()
      .catch((error) => console.error("Couldn't delete the recovery copy:", error));
  }, []);

  const handleNew = useCallback(() => {
    if (!readyRef.current) return;
    setThemePickerOpen(true);
  }, []);

  const handleThemeConfirm = useCallback(
    (themeId: string) => {
      setThemePickerOpen(false);
      loadStory({ ...newStory(userData.newNodes, userData.newStories), theme: themeId }, null);
      navigate("/edit/new", { replace: true });
    },
    [loadStory, navigate, userData.newNodes, userData.newStories],
  );

  const handleOpenExample = useCallback(
    (themeId: string) => {
      if (!readyRef.current) return;
      const story = exampleStories.find((s) => s.theme === themeId);
      if (!story) return;
      loadStory(story, null);
      navigate("/edit/new", { replace: true });
    },
    [loadStory, navigate],
  );

  const openResult = useCallback(
    (read: StoryFileRead | null) => {
      if (!read) return;
      const opened = openStoryFile(read);
      if ("error" in opened) {
        setError(opened.error);
        return;
      }
      const { story } = opened;
      const { loadCount } = useStore.getState();
      keepOpenedStory(read.filePath, story.title, (filePath) => {
        // A completed import remains in Recent but must not replace a story opened meanwhile.
        if (!showing.current || useStore.getState().loadCount !== loadCount) return;
        if (filePath) {
          loadStory(story, filePath);
          addStoryToRecent(filePath, story.title);
        } else {
          restoreStory(story, null);
        }
        navigate("/edit/opened", { replace: true });
      });
    },
    [loadStory, restoreStory, navigate],
  );

  const handleOpen = useCallback(async () => {
    if (!readyRef.current) return;
    const result = await window.menuAPI.openStory();
    // A recovery prompt can appear while the picker is open; defer opening until ready.
    if (readyRef.current) openResult(result);
  }, [openResult]);

  const openFileRequest = useRef(0);

  // The latest OS file-open request wins; let the editor confirm replacement of unsaved stories.
  const handleOpenFile = useCallback(async () => {
    const taken = await window.menuAPI.takeFileToOpen();
    if (!taken) return;
    const { filePath } = taken;
    if (!showing.current) {
      window.menuAPI.giveBackFileToOpen(filePath, taken.request);
      return;
    }
    // An empty take must not cancel a request already in flight.
    const request = ++openFileRequest.current;
    const result = await window.menuAPI.openStoryByPath(filePath);
    if (request !== openFileRequest.current) return;
    if (!showing.current) {
      window.menuAPI.giveBackFileToOpen(filePath, taken.request);
      return;
    }
    openResult(result);
  }, [openResult]);

  useEffect(() => {
    showing.current = true;
    return () => {
      showing.current = false;
    };
  }, []);

  useEffect(() => {
    window.menuAPI
      .getCrashNotice()
      .then(setCrashNotice)
      .catch((error) => console.error("Couldn't read the crash notice:", error))
      .finally(() => setCrashNoticeRead(true));
  }, []);

  const handleCloseCrashNotice = useCallback(() => {
    setCrashNotice(null);
    window.menuAPI.dismissCrashNotice();
  }, []);

  // Prefer an unkept in-memory story over older recovery copies; wait for close-time writes.
  useEffect(() => {
    autosaveSettled()
      .then(() => {
        const unkept = getUnkeptStory();
        if (unkept) {
          setUnkeptReason(unkept.reason);
          return unkept.recovery;
        }
        return window.menuAPI.readRecovery().then(parseRecovery);
      })
      .then(setRecovery)
      .catch((error) => console.error("Couldn't read the recovery copy:", error))
      .finally(() => setRecoveryRead(true));
  }, []);

  useEffect(() => {
    if (!ready) return;
    const unsubNew = window.menuAPI.onNew(handleNew);
    const unsubOpen = window.menuAPI.onOpen(handleOpen);
    const unsubOpenFile = window.menuAPI.onOpenFile(handleOpenFile);
    const unsubOpenExample = window.menuAPI.onOpenExample(handleOpenExample);
    handleOpenFile();
    return () => {
      unsubNew();
      unsubOpen();
      unsubOpenFile();
      unsubOpenExample();
    };
  }, [ready, handleNew, handleOpen, handleOpenFile, handleOpenExample]);

  return (
    <>
      <CrashNotice notice={crashNotice} onClose={handleCloseCrashNotice} />
      <RestoreDialog
        recovery={crashNotice ? null : recovery}
        unkeptReason={unkeptReason}
        onRestore={handleRestore}
        onDiscard={handleDiscardRecovery}
      />
      <ThemePickerModal
        open={themePickerOpen}
        onConfirm={handleThemeConfirm}
        onClose={() => setThemePickerOpen(false)}
      />
      <Box
        sx={{
          height: "100vh",
          boxSizing: "border-box",
          pt: `${TITLE_BAR_HEIGHT}px`,
          display: "flex",
          flexDirection: "column",
          backgroundColor: "background.default",
        }}
      >
        <Welcome
          onNew={handleNew}
          onOpen={handleOpen}
          onOpenExample={handleOpenExample}
          onSettings={() => setLayout({ settingsOpen: true })}
          error={error}
          onError={setError}
          ready={ready}
        />
      </Box>
    </>
  );
};
