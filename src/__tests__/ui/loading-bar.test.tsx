/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, renderHook, screen } from "@testing-library/react";
import { LoadingBar, useLoadingDelay } from "@ui";
import { LOADING_DELAY } from "@utils";
import { renderWithTheme } from "../helpers/renderWithTheme";

describe("LoadingBar", () => {
  it("says how much is done when it's known", () => {
    renderWithTheme(<LoadingBar label="Loading" value={0.58} />);
    expect(screen.getByRole("progressbar", { name: "Loading" })).toHaveAttribute("aria-valuenow", "58");
  });

  it("gives no amount when it isn't known", () => {
    renderWithTheme(<LoadingBar label="Loading" />);
    expect(screen.getByRole("progressbar", { name: "Loading" })).not.toHaveAttribute("aria-valuenow");
  });

  it("is hidden from screen readers beside text that says the same", () => {
    renderWithTheme(<LoadingBar />);
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });
});

describe("useLoadingDelay", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms));

  it("shows a long wait only, and starts again for the next one", () => {
    const { result, rerender } = renderHook(({ loading }) => useLoadingDelay(loading), {
      initialProps: { loading: true },
    });
    wait(LOADING_DELAY - 1);
    expect(result.current).toBe(false);
    wait(1);
    expect(result.current).toBe(true);
    rerender({ loading: false });
    expect(result.current).toBe(false);
    rerender({ loading: true });
    expect(result.current).toBe(false);
  });
});
