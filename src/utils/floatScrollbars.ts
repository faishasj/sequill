export const SCROLLBAR_HIDE_DELAY = 1000;

/** A floating scrollbar's thickness, and the edge zone where hovering shows it, in px. */
export const SCROLLBAR_SIZE = 8;

/** The shortest a thumb gets, in px, so a long pane's thumb stays grabbable. */
export const MIN_THUMB_SIZE = 24;

export const SCROLLBAR_LAYER_CLASS = "sq-scrollbars";

export const VISIBLE_ATTRIBUTE = "data-visible";

/** How long a hidden thumb stays in the layer, in ms, so it can fade out before it goes. */
const FADE_TIME = 200;

type Axis = "x" | "y";

/** Thumb length and offset in px; null if content fits. */
export const getThumb = (
  position: number,
  scrollSize: number,
  clientSize: number,
  track = clientSize,
): { size: number; offset: number } | null => {
  const range = scrollSize - clientSize;
  if (range < 1 || track <= 0) return null;
  const size = Math.min(track, Math.max(MIN_THUMB_SIZE, (clientSize / scrollSize) * track));
  const offset = (Math.min(Math.max(position, 0), range) / range) * (track - size);
  return { size, offset };
};

const SCROLLING = /^(auto|scroll|overlay)$/;

const scrolls = (element: Element, axis: Axis): boolean => {
  const style = element.ownerDocument.defaultView?.getComputedStyle(element);
  if (!style) return false;
  return axis === "y"
    ? SCROLLING.test(style.overflowY) && element.scrollHeight - element.clientHeight >= 1
    : SCROLLING.test(style.overflowX) && element.scrollWidth - element.clientWidth >= 1;
};

interface Bar {
  element: Element;
  axis: Axis;
  thumb: HTMLDivElement;
  /** Set while the element scrolls and for `delay` after. */
  timer?: ReturnType<typeof setTimeout>;
  /** Set once the thumb hides, until it leaves the layer. */
  removal?: ReturnType<typeof setTimeout>;
  hovered: boolean;
  drag?: { from: number; scroll: number };
}

/**
 * Native scrollbars are hidden in index.css. A shared overlay draws draggable thumbs; capture-phase
 * scroll events cover non-bubbling scrolls across all panes. Returns cleanup.
 */
export const floatScrollbars = (root: Document, delay = SCROLLBAR_HIDE_DELAY): (() => void) => {
  const view = root.defaultView;
  const layer = root.createElement("div");
  layer.className = SCROLLBAR_LAYER_CLASS;
  layer.setAttribute("aria-hidden", "true");
  root.body.appendChild(layer);

  const bars = new Map<Element, Partial<Record<Axis, Bar>>>();
  let hovered: Bar | null = null;
  let dragging: Bar | null = null;

  const remove = (bar: Bar) => {
    clearTimeout(bar.timer);
    clearTimeout(bar.removal);
    bar.thumb.remove();
    const pair = bars.get(bar.element);
    if (pair?.[bar.axis] !== bar) return;
    delete pair[bar.axis];
    if (!pair.x && !pair.y) bars.delete(bar.element);
  };

  const place = (bar: Bar): boolean => {
    const { element, axis, thumb } = bar;
    const isPage = element === root.scrollingElement;
    const rect = isPage ? { left: 0, top: 0 } : element.getBoundingClientRect();
    const left = rect.left + element.clientLeft;
    const top = rect.top + element.clientTop;
    const geometry =
      axis === "y"
        ? getThumb(element.scrollTop, element.scrollHeight, element.clientHeight)
        : getThumb(element.scrollLeft, element.scrollWidth, element.clientWidth);
    if (!geometry) return false;
    const style = thumb.style;
    if (axis === "y") {
      style.left = `${left + element.clientWidth - SCROLLBAR_SIZE}px`;
      style.top = `${top + geometry.offset}px`;
      style.width = `${SCROLLBAR_SIZE}px`;
      style.height = `${geometry.size}px`;
    } else {
      style.left = `${left + geometry.offset}px`;
      style.top = `${top + element.clientHeight - SCROLLBAR_SIZE}px`;
      style.width = `${geometry.size}px`;
      style.height = `${SCROLLBAR_SIZE}px`;
    }
    return true;
  };

  const hide = (bar: Bar) => {
    bar.timer = undefined;
    if (bar.hovered || bar.drag) return;
    bar.thumb.removeAttribute(VISIBLE_ATTRIBUTE);
    clearTimeout(bar.removal);
    bar.removal = setTimeout(() => remove(bar), FADE_TIME);
  };

  /** Shows the thumb where it belongs; false, and the thumb gone, once its element no longer scrolls. */
  const show = (bar: Bar): boolean => {
    clearTimeout(bar.removal);
    bar.removal = undefined;
    if (!bar.element.isConnected || !place(bar)) {
      remove(bar);
      return false;
    }
    bar.thumb.setAttribute(VISIBLE_ATTRIBUTE, "");
    return true;
  };

  const onThumbDown = (bar: Bar) => (event: PointerEvent) => {
    if (event.button !== 0) return;
    event.preventDefault();
    bar.thumb.setPointerCapture?.(event.pointerId);
    const { element, axis } = bar;
    bar.drag = {
      from: axis === "y" ? event.clientY : event.clientX,
      scroll: axis === "y" ? element.scrollTop : element.scrollLeft,
    };
    dragging = bar;
  };

  const onThumbMove = (bar: Bar) => (event: PointerEvent) => {
    if (!bar.drag) return;
    const { element, axis, thumb } = bar;
    const client = axis === "y" ? element.clientHeight : element.clientWidth;
    const range = (axis === "y" ? element.scrollHeight : element.scrollWidth) - client;
    const track = client - (axis === "y" ? thumb.offsetHeight : thumb.offsetWidth);
    if (track <= 0) return;
    const moved = ((axis === "y" ? event.clientY : event.clientX) - bar.drag.from) * (range / track);
    if (axis === "y") element.scrollTop = bar.drag.scroll + moved;
    else element.scrollLeft = bar.drag.scroll + moved;
  };

  const onThumbUp = (bar: Bar) => () => {
    bar.drag = undefined;
    dragging = null;
    if (!bar.timer) bar.timer = setTimeout(() => hide(bar), delay);
  };

  const barOf = (element: Element, axis: Axis): Bar => {
    const pair = bars.get(element) ?? {};
    bars.set(element, pair);
    const existing = pair[axis];
    if (existing) return existing;
    const thumb = root.createElement("div");
    thumb.dataset.axis = axis;
    const bar: Bar = { element, axis, thumb, hovered: false };
    thumb.addEventListener("pointerdown", onThumbDown(bar));
    thumb.addEventListener("pointermove", onThumbMove(bar));
    thumb.addEventListener("pointerup", onThumbUp(bar));
    thumb.addEventListener("pointercancel", onThumbUp(bar));
    layer.appendChild(thumb);
    pair[axis] = bar;
    return bar;
  };

  const setHovered = (bar: Bar | null) => {
    if (bar === hovered) return;
    if (hovered) {
      hovered.hovered = false;
      if (!hovered.timer) hide(hovered);
    }
    hovered = bar && show(bar) ? bar : null;
    if (hovered) hovered.hovered = true;
  };

  const onScroll = (event: Event) => {
    const target = event.target === root ? root.scrollingElement : event.target;
    if (!(target instanceof Element)) return;
    for (const axis of ["y", "x"] as const) {
      const existing = bars.get(target)?.[axis];
      if (!existing && !scrolls(target, axis)) continue;
      const bar = existing ?? barOf(target, axis);
      clearTimeout(bar.timer);
      if (show(bar)) bar.timer = setTimeout(() => hide(bar), delay);
    }
  };

  /** The scrollbar whose edge zone holds the point: the innermost element's, vertical first. */
  const findEdge = (start: EventTarget | null, x: number, y: number): Bar | null => {
    for (let element = start instanceof Element ? start : null; element; element = element.parentElement) {
      if (element === layer) return hovered;
      const rect = element.getBoundingClientRect();
      const left = rect.left + element.clientLeft;
      const top = rect.top + element.clientTop;
      const right = left + element.clientWidth;
      const bottom = top + element.clientHeight;
      if (x >= right - SCROLLBAR_SIZE && x <= right && y >= top && y <= bottom && scrolls(element, "y")) {
        return barOf(element, "y");
      }
      if (y >= bottom - SCROLLBAR_SIZE && y <= bottom && x >= left && x <= right && scrolls(element, "x")) {
        return barOf(element, "x");
      }
    }
    return null;
  };

  let pending: { target: EventTarget | null; x: number; y: number } | null = null;
  const frame = view?.requestAnimationFrame?.bind(view) ?? ((run: () => void) => setTimeout(run, 0));
  const onPointerMove = (event: PointerEvent) => {
    if (dragging || event.buttons) return;
    const scheduled = pending !== null;
    pending = { target: event.target, x: event.clientX, y: event.clientY };
    if (scheduled) return;
    frame(() => {
      const point = pending;
      pending = null;
      if (point && !dragging) setHovered(findEdge(point.target, point.x, point.y));
    });
  };

  const onPointerOut = (event: PointerEvent) => {
    if (!event.relatedTarget && !dragging) setHovered(null);
  };

  const onResize = () => {
    for (const pair of bars.values()) {
      for (const bar of [pair.x, pair.y]) if (bar?.thumb.hasAttribute(VISIBLE_ATTRIBUTE)) show(bar);
    }
  };

  // Menus and dialogs are children of the body: without this their thumbs outlive them, over the page.
  const closed = new MutationObserver(() => {
    for (const [element, pair] of [...bars]) {
      if (element.isConnected) continue;
      for (const bar of [pair.x, pair.y]) {
        if (!bar) continue;
        if (hovered === bar) hovered = null;
        if (dragging === bar) dragging = null;
        remove(bar);
      }
    }
  });
  closed.observe(root.body, { childList: true });

  root.addEventListener("scroll", onScroll, { capture: true, passive: true });
  root.addEventListener("pointermove", onPointerMove, { passive: true });
  root.addEventListener("pointerout", onPointerOut, { passive: true });
  view?.addEventListener("resize", onResize);
  return () => {
    closed.disconnect();
    root.removeEventListener("scroll", onScroll, { capture: true });
    root.removeEventListener("pointermove", onPointerMove);
    root.removeEventListener("pointerout", onPointerOut);
    view?.removeEventListener("resize", onResize);
    for (const pair of bars.values()) {
      for (const bar of [pair.x, pair.y]) {
        clearTimeout(bar?.timer);
        clearTimeout(bar?.removal);
      }
    }
    bars.clear();
    layer.remove();
  };
};
