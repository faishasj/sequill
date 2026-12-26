export const LOADING_DELAY = 300;

const NO_FRAME_DELAY = 100;

export const afterPaint = (): Promise<void> =>
  new Promise((resolve) => {
    // A hidden page gets no frames.
    const noFrame = setTimeout(resolve, NO_FRAME_DELAY);
    requestAnimationFrame(() =>
      setTimeout(() => {
        clearTimeout(noFrame);
        resolve();
      }),
    );
  });
