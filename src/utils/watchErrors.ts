export interface LoggedError {
  message: string;
  stack?: string;
}

/** Ignore Chromium's benign ResizeObserver delivery warning. */
const isHarmless = (message: string) => /^ResizeObserver loop/.test(message);

export const toLoggedError = (thrown: unknown): LoggedError => {
  if (thrown instanceof Error) return { message: `${thrown.name}: ${thrown.message}`, stack: thrown.stack };
  if (typeof thrown === "string") return { message: thrown };
  try {
    return { message: JSON.stringify(thrown) ?? String(thrown) };
  } catch {
    return { message: String(thrown) };
  }
};

/**
 * Log uncaught errors and unhandled rejections; Run frame script errors are handled separately. Returns
 * cleanup.
 */
export const watchErrors = (target: Window, log: (error: LoggedError) => void): (() => void) => {
  const onError = (event: ErrorEvent) => {
    const error = event.error !== undefined && event.error !== null ? toLoggedError(event.error) : { message: event.message };
    if (!error.message || isHarmless(error.message)) return;
    log(error);
  };
  const onRejection = (event: PromiseRejectionEvent) => log(toLoggedError(event.reason));
  target.addEventListener("error", onError);
  target.addEventListener("unhandledrejection", onRejection);
  return () => {
    target.removeEventListener("error", onError);
    target.removeEventListener("unhandledrejection", onRejection);
  };
};
