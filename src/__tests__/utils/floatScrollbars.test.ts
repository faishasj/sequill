/**
 * @jest-environment jsdom
 */
import {
  MIN_THUMB_SIZE,
  SCROLLBAR_HIDE_DELAY,
  SCROLLBAR_LAYER_CLASS,
  SCROLLBAR_SIZE,
  VISIBLE_ATTRIBUTE,
  floatScrollbars,
  getThumb,
} from "@utils";

describe("getThumb", () => {
  it("is null when nothing overflows", () => {
    expect(getThumb(0, 200, 200)).toBeNull();
    expect(getThumb(0, 200.5, 200)).toBeNull();
  });

  it("sizes the thumb by the share of the content that shows", () => {
    expect(getThumb(0, 400, 200)).toEqual({ size: 100, offset: 0 });
  });

  it("moves the thumb along the track as the element scrolls", () => {
    expect(getThumb(100, 400, 200)).toEqual({ size: 100, offset: 50 });
    expect(getThumb(200, 400, 200)).toEqual({ size: 100, offset: 100 });
  });

  it("keeps a long element's thumb grabbable", () => {
    expect(getThumb(0, 100000, 200).size).toBe(MIN_THUMB_SIZE);
    expect(getThumb(99800, 100000, 200).offset).toBe(200 - MIN_THUMB_SIZE);
  });

  it("clamps an overscrolled position to the track", () => {
    expect(getThumb(-20, 400, 200).offset).toBe(0);
    expect(getThumb(500, 400, 200).offset).toBe(100);
  });
});

/** Gives a jsdom element the layout a browser would: a box at (left, top) scrolling `content` px. */
const layOut = (element: HTMLElement, box: { left: number; top: number; width: number; height: number }, content: number) => {
  element.style.overflowY = "auto";
  element.getBoundingClientRect = () =>
    ({ ...box, x: box.left, y: box.top, right: box.left + box.width, bottom: box.top + box.height }) as DOMRect;
  Object.defineProperties(element, {
    clientWidth: { configurable: true, get: () => box.width },
    clientHeight: { configurable: true, get: () => box.height },
    scrollWidth: { configurable: true, get: () => box.width },
    scrollHeight: { configurable: true, get: () => content },
  });
};

const scroll = (target: Element, top: number) => {
  target.scrollTop = top;
  target.dispatchEvent(new Event("scroll"));
};

const pointAt = (target: Element, clientX: number, clientY: number) => {
  const event = new MouseEvent("pointermove", { bubbles: true, clientX, clientY });
  target.dispatchEvent(event);
};

describe("floatScrollbars", () => {
  let stop: () => void;
  let pane: HTMLElement;
  let row: HTMLElement;

  const layer = () => document.querySelector(`.${SCROLLBAR_LAYER_CLASS}`);
  const thumbs = () => Array.from(layer()?.children ?? []) as HTMLElement[];

  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = `<div id="pane"><div id="row"></div></div><div id="still"></div>`;
    pane = document.getElementById("pane");
    row = document.getElementById("row");
    layOut(pane, { left: 100, top: 50, width: 300, height: 200 }, 400);
    stop = floatScrollbars(document);
  });

  afterEach(() => {
    stop();
    jest.useRealTimers();
  });

  it("takes a closed menu's thumb away with it", async () => {
    scroll(pane, 100);
    expect(thumbs()).toHaveLength(1);
    pane.remove();
    await Promise.resolve();
    expect(thumbs()).toHaveLength(0);
  });

  it("adds one hidden layer for every thumb", () => {
    expect(layer()?.getAttribute("aria-hidden")).toBe("true");
    expect(thumbs()).toHaveLength(0);
  });

  it("shows a thumb over the edge of an element that scrolls, though scroll events don't bubble", () => {
    scroll(pane, 100);
    const [thumb] = thumbs();
    expect(thumb.hasAttribute(VISIBLE_ATTRIBUTE)).toBe(true);
    expect(thumb.style.left).toBe(`${100 + 300 - SCROLLBAR_SIZE}px`);
    expect(thumb.style.top).toBe(`${50 + 50}px`);
    expect(thumb.style.width).toBe(`${SCROLLBAR_SIZE}px`);
    expect(thumb.style.height).toBe("100px");
  });

  it("hides the thumb a second after the last scroll, then takes it out of the layer", () => {
    scroll(pane, 10);
    jest.advanceTimersByTime(SCROLLBAR_HIDE_DELAY - 1);
    scroll(pane, 20);
    jest.advanceTimersByTime(SCROLLBAR_HIDE_DELAY - 1);
    expect(thumbs()[0].hasAttribute(VISIBLE_ATTRIBUTE)).toBe(true);
    jest.advanceTimersByTime(1);
    expect(thumbs()[0].hasAttribute(VISIBLE_ATTRIBUTE)).toBe(false);
    jest.advanceTimersByTime(1000);
    expect(thumbs()).toHaveLength(0);
  });

  it("draws nothing for an element whose content fits", () => {
    const still = document.getElementById("still");
    still.style.overflowY = "auto";
    scroll(still, 0);
    expect(thumbs()).toHaveLength(0);
  });

  it("shows the thumb while the pointer is on the element's edge", () => {
    pointAt(row, 100 + 300 - 2, 120);
    jest.runOnlyPendingTimers();
    expect(thumbs()[0]?.hasAttribute(VISIBLE_ATTRIBUTE)).toBe(true);

    pointAt(row, 200, 120);
    jest.runOnlyPendingTimers();
    expect(thumbs()[0]?.hasAttribute(VISIBLE_ATTRIBUTE) ?? false).toBe(false);
  });

  it("keeps a hovered thumb after the scroll's second is up", () => {
    pointAt(row, 100 + 300 - 2, 120);
    jest.runOnlyPendingTimers();
    scroll(pane, 50);
    jest.advanceTimersByTime(SCROLLBAR_HIDE_DELAY);
    expect(thumbs()[0].hasAttribute(VISIBLE_ATTRIBUTE)).toBe(true);
  });

  it("takes a thumb away once its element leaves the page", () => {
    scroll(pane, 10);
    pane.remove();
    jest.advanceTimersByTime(SCROLLBAR_HIDE_DELAY + 1000);
    expect(thumbs()).toHaveLength(0);
  });

  it("removes the layer when stopped", () => {
    scroll(pane, 10);
    stop();
    expect(layer()).toBeNull();
    scroll(pane, 20);
    expect(layer()).toBeNull();
  });
});
