import React, { Component, useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { selectSetLayout, useStore } from "@store";
import { afterPaint, fileNameOf, toLoggedError } from "@utils";
import { selectHasUnsavedChanges } from "@features/story-editor/store";

export interface WelcomeState {
  openError?: string;
}

interface CatcherProps {
  /** The story's `loadCount`: a crash caught belongs to the story loaded when it happened. */
  loadCount: number;
  /** Whether an error can be taken as the story being unreadable, read when it's caught. */
  canRecover: () => boolean;
  onRecover: () => void;
  children: React.ReactNode;
}

interface CatcherState {
  error: { thrown: unknown } | null;
  loadCount: number;
}

/**
 * React render errors require a class boundary. Reset on loadCount without remounting the editor and
 * discarding its state.
 */
class Catcher extends Component<CatcherProps, CatcherState> {
  state: CatcherState = { error: null, loadCount: this.props.loadCount };

  static getDerivedStateFromProps(
    props: CatcherProps,
    state: CatcherState,
  ): Partial<CatcherState> | null {
    return props.loadCount === state.loadCount
      ? null
      : { error: null, loadCount: props.loadCount };
  }

  static getDerivedStateFromError(thrown: unknown): Partial<CatcherState> {
    return { error: { thrown } };
  }

  componentDidCatch(thrown: unknown, info: React.ErrorInfo) {
    if (!this.props.canRecover()) return;
    const logged = toLoggedError(thrown);
    window.menuAPI.logError({
      message: logged.message,
      stack: [logged.stack, info.componentStack && `Component stack:${info.componentStack}`]
        .filter(Boolean)
        .join("\n"),
    });
    this.props.onRecover();
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (this.props.canRecover()) return null;
    throw error.thrown;
  }
}

/**
 * Before edits, return unreadable stories to Welcome. After edits or recovery, delegate to
 * ErrorBoundary to preserve unsaved changes.
 */
export const StoryErrorBoundary: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation();
  const loadCount = useStore((state) => state.loadCount);
  const navigate = useNavigate();
  const setLayout = useStore(selectSetLayout);

  const canRecover = useCallback(() => {
    const state = useStore.getState();
    return (
      state._undoStack.length === 0 &&
      state._redoStack.length === 0 &&
      !selectHasUnsavedChanges(state)
    );
  }, []);

  // The canvas measures its nodes in the first paint and draws them in the next.
  useEffect(() => {
    let current = true;
    void afterPaint()
      .then(afterPaint)
      .then(() => {
        if (current) setLayout({ openingTitle: null });
      });
    return () => {
      current = false;
    };
  }, [loadCount, setLayout]);

  // Navigate after the crash commits; navigating during the first render does nothing.
  const [openError, setOpenError] = useState<string | null>(null);

  const onRecover = useCallback(() => {
    const { filePath, story } = useStore.getState();
    const file = filePath ? fileNameOf(filePath, story?.title) : String(story?.title ?? "");
    setLayout({ openingTitle: null });
    setOpenError(t("mainMenu.unreadable", { file }));
  }, [setLayout, t]);

  useEffect(() => {
    if (openError === null) return;
    const state: WelcomeState = { openError };
    navigate("/", { replace: true, state });
  }, [openError, navigate]);

  return (
    <Catcher loadCount={loadCount} canRecover={canRecover} onRecover={onRecover}>
      {children}
    </Catcher>
  );
};
