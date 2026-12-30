/** Makes `new Image()` load at once, at the size given for its data. */
export const stubImageSizes = (sizes: Record<string, [width: number, height: number]>) => {
  const original = global.Image;
  global.Image = class {
    onload: (() => void) | null = null;
    naturalWidth = 0;
    naturalHeight = 0;
    set src(data: string) {
      [this.naturalWidth, this.naturalHeight] = sizes[data] ?? [32, 32];
      this.onload?.();
    }
  } as unknown as typeof Image;
  return () => {
    global.Image = original;
  };
};
