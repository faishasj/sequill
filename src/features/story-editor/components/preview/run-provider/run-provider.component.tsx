import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { Story } from "@models";
import { useStore } from "@store";
import {
  getBlurbHtml,
  getMuteLabel,
  getPageLanguage,
  getRestartLabel,
  isEditableTarget,
  loadMeaningModel,
  usesMeaning,
  usesMeaningBeforeReply,
} from "@utils";
import { selectStory } from "@features/story-editor/store/selectors";
import { doUpdateStory } from "@features/story-editor/store/actions";
import { routeCommandKey } from "@features/commands/use-command-shortcuts";
import { buildRunStory, RunState, RunStory } from "../../../../../lib/engine";
import { EMPTY_RUN_HISTORY, keepShownImages, reduceRunHistory, RunHistory } from "../../../../../lib/run-history";
import { FrameCommand, FrameReport } from "../../../../../lib/story-frame";
import { compileRunFrame, getSoundData } from "../../../../../utils/compileStory";
import { getThemeCss } from "../../../../../themes";
import { IS_WEB } from "../../../../../platform";
import { getMeaningModelInfo } from "../../../../../meaning-models";

interface RunFrame {
  key: number;
  srcdoc: string;
}

export interface RunSession {
  /** `null` until the Run frame reports the run's first state, and while the story has no start node. */
  state: RunState | null;
  runStory: RunStory;
  canRun: boolean;
  canStepBack: boolean;
  draftCss: string;
  setDraftCss: (css: string) => void;
  commitCss: () => void;
  draftScript: string;
  setDraftScript: (script: string) => void;
  commitScript: () => void;
  scriptErrors: string[];
  /** The Run frame's document; a new `key` reloads it. */
  frame: RunFrame;
  drawnFrame: RunFrame | null;
  attachFrame: (win: Window | null) => void;
  clearDrawnFrame: () => void;
  restart: () => void;
  stepBack: () => void;
  jumpTo: (nodeId: string) => void;
  meaningLoading: boolean;
  startWaiting: boolean;
  hasSounds: boolean;
  muted: boolean;
  setMuted: (muted: boolean) => void;
}

const DRAFT_COMMIT_DELAY = 1000;
const MAX_SCRIPT_ERRORS = 50;

const RunContext = createContext<RunSession | null>(null);

export const useRun = (): RunSession => {
  const session = useContext(RunContext);
  if (!session) throw new Error("useRun must be used inside <RunProvider>");
  return session;
};

/** Commit the draft after idle time or on `commit`; follow undo, redo and loads. Blank is undefined. */
const useStoryDraft = (field: "customCss" | "script", undoName: string) => {
  const value = useStore((s) => s.story[field] ?? "");
  const updateStory = useStore(doUpdateStory);
  const [draft, setDraftState] = useState(value);
  const draftRef = useRef(draft);
  const setDraft = useCallback((next: string) => {
    draftRef.current = next;
    setDraftState(next);
  }, []);

  // A subscription sees every change, including a commit undone before React renders.
  useEffect(
    () =>
      useStore.subscribe((next, prev) => {
        if (next.story[field] !== prev.story[field]) setDraft(next.story[field] ?? "");
      }),
    [field, setDraft],
  );

  // Read current refs; blur can occur before React applies a story change.
  const commit = useCallback(() => {
    const next = draftRef.current;
    if (next !== (useStore.getState().story[field] ?? ""))
      updateStory({ [field]: next || undefined } as Partial<Story>, undoName);
  }, [field, undoName, updateStory]);

  useEffect(() => {
    if (draft === value) return;
    const id = setTimeout(commit, DRAFT_COMMIT_DELAY);
    return () => clearTimeout(id);
  }, [draft, value, commit]);

  return [draft, setDraft, commit] as const;
};

/** Stays the same object until a file changes, since sending it to the frame copies megabytes. */
const useSoundData = (sounds: Story["sounds"]) => {
  const next = useMemo(() => getSoundData({ sounds }), [sounds]);
  const ref = useRef(next);
  const ids = Object.keys(next);
  if (ids.length !== Object.keys(ref.current).length || ids.some((id) => next[id] !== ref.current[id])) ref.current = next;
  return ref.current;
};

/** Steps already shown keep images that the story has since changed or lost. */
const useRunStory = (story: Story, history: RunHistory): RunStory => {
  const latestHistory = useRef(history);
  latestHistory.current = history;
  const shown = useRef<RunStory["images"]>({});
  return useMemo(() => {
    const runStory = buildRunStory(story);
    shown.current = keepShownImages(runStory.images, shown.current, latestHistory.current);
    return { ...runStory, images: shown.current };
  }, [story]);
};

/** Ignore reported shortcuts unless the Run frame has focus. */
const hasFocus = (frame: Window) => {
  const active = document.activeElement;
  return document.hasFocus() && active instanceof HTMLIFrameElement && active.contentWindow === frame;
};

/**
 * Shared docked/pop-out Run state. Edits update the frame in place; restart, Go to, script changes and
 * showing it again reload the frame. Resume unless asked to start.
 */
export const RunProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation();
  const story = useStore(selectStory);
  const runRequest = useStore((s) => s.layout.runRequest);
  const runPoppedOut = useStore((s) => s.layout.runPoppedOut);

  const [history, dispatch] = useReducer(reduceRunHistory, EMPTY_RUN_HISTORY);
  const { state, past } = history;
  const [draftCss, setDraftCss, commitCss] = useStoryDraft("customCss", t("undo.updateStoryCss"));
  const [draftScript, setDraftScript, commitScript] = useStoryDraft("script", t("undo.updateStoryScript"));
  const [scriptErrors, setScriptErrors] = useState<string[]>([]);
  const [meaning, setMeaning] = useState<{ id: string; bytes: Uint8Array } | null>(null);
  const [meaningFailed, setMeaningFailed] = useState(false);

  const frameRef = useRef<Window | null>(null);
  const sentMeaningRef = useRef<{ frame: Window; model: Uint8Array } | null>(null);
  /** What the next frame to load starts with: `null` resumes the current state. */
  const startRef = useRef<{ nodeId?: string } | null>(null);
  const playRequested = useRef(false);

  const runStory = useRunStory(story, history);
  const srcdoc = useMemo(() => compileRunFrame(story.script), [story.script]);
  const [frame, setFrame] = useState<RunFrame>({ key: 0, srcdoc });
  const [drawnFrame, setDrawnFrame] = useState<RunFrame | null>(null);
  const { blurb, language, restartLabel, muteLabel, sounds } = story;
  const soundData = useSoundData(sounds);
  const hasSounds = Object.keys(soundData).length > 0;
  const muted = useStore((s) => s.userData.runMuted);
  const mute = getMuteLabel({ muteLabel, sounds });
  const style = useMemo(
    () => ({
      themeCss: getThemeCss(story.theme),
      customCss: draftCss,
      title: story.title,
      blurb: getBlurbHtml({ blurb }),
      page: { ...getPageLanguage({ language }), restart: getRestartLabel({ restartLabel }), mute },
    }),
    [story.theme, draftCss, story.title, blurb, language, restartLabel, mute],
  );
  const meaningId = usesMeaning(story) ? getMeaningModelInfo(story.meaningModel).id : null;
  const meaningModel = meaning && meaning.id === meaningId ? meaning.bytes : null;
  const meaningLoading = !!meaningId && !meaningModel && !meaningFailed;
  const needsMeaningToStart = usesMeaningBeforeReply(story);
  const startWaiting = meaningLoading && needsMeaningToStart && drawnFrame !== frame;
  const snapshot = {
    state,
    runStory,
    style,
    meaningId,
    meaningModel,
    meaningLoading,
    needsMeaningToStart,
    srcdoc,
    frame,
    soundData,
    muted,
  };
  const latest = useRef(snapshot);
  latest.current = snapshot;

  const send = useCallback((command: FrameCommand) => frameRef.current?.postMessage(command, "*"), []);
  /** Sends a frame the same model once: another copy would embed every text again. */
  const sendMeaning = useCallback(
    (model: Uint8Array) => {
      const frame = frameRef.current;
      if (sentMeaningRef.current?.frame === frame && sentMeaningRef.current.model === model) return;
      sentMeaningRef.current = { frame, model };
      send({ type: "meaning", model });
    },
    [send],
  );
  const sendFocus = useCallback(
    () => send({ type: "focus", allowed: playRequested.current && !isEditableTarget(document.activeElement) }),
    [send],
  );
  const setPlayRequested = useCallback(
    (requested: boolean) => {
      playRequested.current = requested;
      sendFocus();
    },
    [sendFocus],
  );
  const attachFrame = useCallback((win: Window | null) => {
    frameRef.current = win;
  }, []);
  const clearDrawnFrame = useCallback(() => setDrawnFrame(null), []);

  const reload = useCallback(() => {
    setScriptErrors([]);
    if (frameRef.current && hasFocus(frameRef.current)) playRequested.current = true;
    send({ type: "stop" });
    setFrame(({ key }) => ({ key: key + 1, srcdoc: latest.current.srcdoc }));
  }, [send]);

  const startAgain = useCallback(() => {
    startRef.current = {};
    reload();
  }, [reload]);

  const restart = useCallback(() => {
    setPlayRequested(true);
    startAgain();
  }, [setPlayRequested, startAgain]);

  const jumpTo = useCallback(
    (nodeId: string) => {
      setPlayRequested(true);
      startRef.current = { nodeId };
      reload();
    },
    [setPlayRequested, reload],
  );

  const setMuted = useCallback((runMuted: boolean) => {
    const { userData, setUserData } = useStore.getState();
    setUserData({ runMuted });
    void window.menuAPI.saveUserData({ ...userData, runMuted });
  }, []);

  const stepBack = useCallback(() => {
    const target = past[past.length - 1];
    if (!target) return;
    dispatch({ type: "stepBack" });
    setPlayRequested(true);
    send({ type: "resume", story: runStory, state: target });
  }, [past, runStory, send, setPlayRequested]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (!frameRef.current || e.source !== frameRef.current) return;
      // The web Run page requests its document after loading.
      if (IS_WEB && (e.data as { type?: unknown } | null)?.type === "loaded") {
        frameRef.current.postMessage({ type: "document", html: latest.current.srcdoc }, "*");
        return;
      }
      const report = e.data as FrameReport;
      switch (report.type) {
        case "ready": {
          const frame = frameRef.current;
          send({ type: "style", ...latest.current.style });
          sendFocus();
          sentMeaningRef.current = null;
          if (latest.current.meaningModel) sendMeaning(latest.current.meaningModel);
          if (latest.current.meaningLoading) send({ type: "meaningLoading", loading: true });
          send({ type: "sounds", sounds: latest.current.soundData });
          send({ type: "mute", muted: latest.current.muted });
          const begin = () => {
            const { state: current, runStory: playing } = latest.current;
            const start = startRef.current;
            startRef.current = null;
            const nodeId = start?.nodeId ?? playing.startNodeId;
            if (current && !start) send({ type: "resume", story: playing, state: current });
            else if (playing.nodes[nodeId]) send({ type: "start", story: playing, nodeId });
            else dispatch({ type: "clear" });
          };
          const beginWithMeaning = () => {
            const { meaningId: id, meaningModel: model, needsMeaningToStart: waits } = latest.current;
            if (!id || model || !waits) return begin();
            void loadMeaningModel(id).then((loaded) => {
              if (frameRef.current !== frame) return;
              if (latest.current.meaningId !== id) return beginWithMeaning();
              if (loaded) sendMeaning(loaded.bytes);
              begin();
            });
          };
          beginWithMeaning();
          break;
        }
        case "state":
          dispatch({ type: "posted", state: report.state, cause: report.cause });
          break;
        case "drawn":
          setDrawnFrame(latest.current.frame);
          break;
        case "error":
          setScriptErrors((errors) => [...errors, report.message].slice(-MAX_SCRIPT_ERRORS));
          break;
        case "restart":
          startAgain();
          break;
        case "muted":
          setMuted(report.muted);
          break;
        case "key": {
          if (!hasFocus(frameRef.current)) break;
          const { editable, ...chord } = report.key;
          routeCommandKey(chord, editable);
          break;
        }
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [send, sendFocus, sendMeaning, startAgain, setMuted]);

  useEffect(() => {
    const onLeave = () => setPlayRequested(false);
    document.addEventListener("focusin", onLeave);
    document.addEventListener("pointerdown", onLeave, true);
    return () => {
      document.removeEventListener("focusin", onLeave);
      document.removeEventListener("pointerdown", onLeave, true);
    };
  }, [setPlayRequested]);

  useEffect(() => {
    setPlayRequested(false);
    send({ type: "story", story: runStory });
  }, [runStory, send, setPlayRequested]);

  // The meaning model loads once a condition matches by meaning; a frame already playing gets it then.
  useEffect(() => {
    if (!meaningId || meaningModel) return;
    let current = true;
    setMeaningFailed(false);
    loadMeaningModel(meaningId).then((loaded) => {
      if (!current) return;
      if (loaded) setMeaning({ id: meaningId, bytes: loaded.bytes });
      else setMeaningFailed(true);
    });
    return () => {
      current = false;
    };
  }, [meaningId, meaningModel]);
  useEffect(() => {
    if (meaningModel) sendMeaning(meaningModel);
  }, [meaningModel, sendMeaning]);
  useEffect(() => send({ type: "meaningLoading", loading: meaningLoading }), [meaningLoading, send]);
  useEffect(() => send({ type: "style", ...style }), [style, send]);
  useEffect(() => send({ type: "sounds", sounds: soundData }), [soundData, send]);
  useEffect(() => send({ type: "mute", muted }), [muted, send]);

  const handledRequest = useRef(runRequest);
  useEffect(() => {
    if (runRequest === handledRequest.current) return;
    handledRequest.current = runRequest;
    restart();
  }, [runRequest, restart]);

  const shownPoppedOut = useRef(runPoppedOut);
  useEffect(() => {
    if (runPoppedOut === shownPoppedOut.current) return;
    shownPoppedOut.current = runPoppedOut;
    setPlayRequested(true);
  }, [runPoppedOut, setPlayRequested]);

  const loadedScript = useRef(story.script);
  useEffect(() => {
    if (story.script === loadedScript.current) return;
    loadedScript.current = story.script;
    reload();
  }, [story.script, reload]);

  useEffect(() => {
    if (state && !runStory.nodes[state.currentNodeId]) startAgain();
  }, [state, runStory, startAgain]);

  const session = useMemo<RunSession>(
    () => ({
      state,
      runStory,
      canRun: !!state || !!runStory.nodes[runStory.startNodeId],
      canStepBack: past.length > 0,
      draftCss,
      setDraftCss,
      commitCss,
      draftScript,
      setDraftScript,
      commitScript,
      scriptErrors,
      frame,
      drawnFrame,
      attachFrame,
      clearDrawnFrame,
      restart,
      stepBack,
      jumpTo,
      meaningLoading,
      startWaiting,
      hasSounds,
      muted,
      setMuted,
    }),
    [
      state,
      runStory,
      past.length,
      draftCss,
      setDraftCss,
      commitCss,
      draftScript,
      setDraftScript,
      commitScript,
      scriptErrors,
      frame,
      drawnFrame,
      attachFrame,
      clearDrawnFrame,
      restart,
      stepBack,
      jumpTo,
      meaningLoading,
      startWaiting,
      hasSounds,
      muted,
      setMuted,
    ],
  );

  return <RunContext.Provider value={session}>{children}</RunContext.Provider>;
};
