/** How long the splash shows at least, so its entrance animation plays through. */
export const SPLASH_MS = 3000;

/** How long the splash waits for an editor that never draws. */
export const SPLASH_MAX_MS = 15_000;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export const splashDone = async (ready: Promise<unknown>[]): Promise<void> => {
  await Promise.race([Promise.all([...ready, wait(SPLASH_MS)]), wait(SPLASH_MAX_MS)]);
};
