import React, { Component } from "react";
import { useStore } from "@store";
import { serializeRecovery, toLoggedError } from "@utils";
import { selectHasUnsavedChanges } from "@features/story-editor/store";
import { stopAutosave } from "@features/story-editor/hooks/use-autosave";
import { ErrorScreen, StoryRecovery } from "../error-screen";

interface ErrorBoundaryState {
  error: Error | null;
  recovery: StoryRecovery;
}

/** React needs a class error boundary to catch render errors. */
export class ErrorBoundary extends Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null, recovery: { status: "pending" } };

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    const logged = toLoggedError(error);
    window.menuAPI.logError({
      message: logged.message,
      stack: [logged.stack, info.componentStack && `Component stack:${info.componentStack}`].filter(Boolean).join("\n"),
    });
    // Stop and settle autosave before writing recovery, to prevent an older write overwriting or deleting it.
    stopAutosave()
      .then(async (): Promise<StoryRecovery> => {
        const state = useStore.getState();
        if (!selectHasUnsavedChanges(state)) return { status: "none" };
        const failure = await window.menuAPI
          .writeRecovery(serializeRecovery({ story: state.story, filePath: state.filePath }))
          .catch((thrown: unknown) => String(thrown));
        return failure ? { status: "failed", reason: failure } : { status: "kept" };
      })
      .catch((thrown: unknown): StoryRecovery => ({ status: "failed", reason: String(thrown) }))
      .then((recovery) => this.setState({ recovery }));
  }

  render(): React.ReactNode {
    const { error, recovery } = this.state;
    if (!error) return this.props.children;
    return <ErrorScreen error={error} recovery={recovery} />;
  }
}
