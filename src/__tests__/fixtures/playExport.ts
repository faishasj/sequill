import { Story } from "@models";
import { compileStory } from "../../utils/compileStory";

export const memoryStorage = (): Storage => {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    key: (i) => Array.from(items.keys())[i] ?? null,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, String(value)),
    removeItem: (key) => void items.delete(key),
    clear: () => items.clear(),
  };
};

/** An entry's text as the reader sees it, leaving out what the typewriter hasn't typed yet. */
export const visibleText = (el: Element) => {
  const copy = el.cloneNode(true) as Element;
  copy.querySelectorAll('span[style*="hidden"]').forEach((span) => span.remove());
  return copy.textContent;
};

export interface PlayExportOptions {
  /** The page's `localStorage`; a fresh `memoryStorage()` unless given, `null` for none. */
  storage?: Storage | null;
  location?: { reload: () => void };
  meaningModel?: string;
}

/**
 * Load the export in jsdom: model first, then player/script, then DOMContentLoaded. Skip invalid story
 * scripts.
 */
export const playExport = (s: Story, options: PlayExportOptions = {}) => {
  const { html, js, script, meaning, sounds } = compileStory(s, { embedJs: false, embedCss: false }, options.meaningModel);
  document.documentElement.innerHTML = html.replace(/^<html[^>]*>|<\/html>$/g, "");
  delete (window as { sequillMeaningModel?: string }).sequillMeaningModel;
  if (meaning) new Function(meaning)();
  delete (window as { sequillSounds?: unknown }).sequillSounds;
  if (sounds) new Function(sounds)();
  const storage = options.storage === undefined ? memoryStorage() : options.storage;
  new Function("localStorage", "location", js)(storage, options.location ?? { reload: jest.fn() });
  if (script) {
    let run: () => void;
    try {
      run = new Function(script) as () => void;
    } catch {
      run = undefined;
    }
    run?.();
  }
  document.dispatchEvent(new Event("DOMContentLoaded"));
  jest.advanceTimersByTime(0);

  const shown = (id: string) => document.getElementById(id).style.display !== "none";
  return {
    /** Entries as `classes: text`, leaving out `current`, which "marks the current entry" covers. */
    output: () =>
      Array.from(document.querySelectorAll("#output > div")).map((el) => {
        const classes = Array.from(el.classList).filter((c) => c !== "current");
        return `${classes.join(" ")}: ${el.textContent}`;
      }),
    current: () => Array.from(document.querySelectorAll("#output > .current")).map((el) => el.textContent),
    shown: () => Array.from(document.querySelectorAll("#output > div"), visibleText),
    textShown: () => shown("input") && shown("textrow"),
    buttonsShown: () => shown("input") && shown("buttons"),
    type: (reply: string) => {
      const text = document.getElementById("text") as HTMLInputElement;
      text.value = reply;
      text.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
      jest.advanceTimersByTime(0);
    },
    click: (label: string) => {
      const button = Array.from(document.querySelectorAll("#buttons button")).find(
        (b) => b.textContent === label,
      ) as HTMLButtonElement;
      button.click();
      jest.advanceTimersByTime(0);
    },
    wait: (ms: number) => jest.advanceTimersByTime(ms),
  };
};
