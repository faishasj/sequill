import { readSystemAppearance, watchSystemAppearance } from "@utils";

/** A fake `matchMedia` whose queries match while they're in `matching`. */
const fakeMedia = (matching: Set<string>) => {
  const listeners = new Map<string, Set<() => void>>();
  const matchMedia = (query: string) =>
    ({
      get matches() {
        return matching.has(query);
      },
      addEventListener: (_: string, listener: () => void) => {
        if (!listeners.has(query)) listeners.set(query, new Set());
        listeners.get(query)!.add(listener);
      },
      removeEventListener: (_: string, listener: () => void) => listeners.get(query)?.delete(listener),
    }) as unknown as MediaQueryList;
  const change = (query: string, on: boolean) => {
    if (on) matching.add(query);
    else matching.delete(query);
    listeners.get(query)?.forEach((listener) => listener());
  };
  const listenerCount = () => [...listeners.values()].reduce((n, set) => n + set.size, 0);
  return { matchMedia, change, listenerCount };
};

describe("readSystemAppearance", () => {
  it("reads dark from prefers-color-scheme", () => {
    expect(readSystemAppearance(fakeMedia(new Set(["(prefers-color-scheme: dark)"])).matchMedia)).toEqual({
      dark: true,
      highContrast: false,
    });
    expect(readSystemAppearance(fakeMedia(new Set()).matchMedia)).toEqual({ dark: false, highContrast: false });
  });

  it.each(["(prefers-contrast: more)", "(forced-colors: active)"])("reads high contrast from %s", (query) => {
    expect(readSystemAppearance(fakeMedia(new Set([query])).matchMedia).highContrast).toBe(true);
  });
});

describe("watchSystemAppearance", () => {
  it("reports the appearance at once and on each change, until unsubscribed", () => {
    const media = fakeMedia(new Set());
    const seen: unknown[] = [];
    const stop = watchSystemAppearance(media.matchMedia, (appearance) => seen.push(appearance));
    media.change("(prefers-color-scheme: dark)", true);
    media.change("(prefers-contrast: more)", true);
    stop();
    media.change("(prefers-contrast: more)", false);

    expect(seen).toEqual([
      { dark: false, highContrast: false },
      { dark: true, highContrast: false },
      { dark: true, highContrast: true },
    ]);
    expect(media.listenerCount()).toBe(0);
  });
});
