/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, screen } from "@testing-library/react";
import { useStore } from "@store";
import { StatusBar } from "@ui";
import { LOADING_DELAY } from "@utils";
import { installEditorDom, openStory } from "../helpers/editor";
import { renderWithTheme } from "../helpers/renderWithTheme";

beforeAll(() => installEditorDom());
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const setLayout = useStore.getState().setLayout;

it("shows a save that takes a while, then autosave's own status again", () => {
  openStory();
  renderWithTheme(<StatusBar />);
  act(() => setLayout({ savingFile: true }));
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  act(() => jest.advanceTimersByTime(LOADING_DELAY));
  expect(screen.getByRole("status")).toHaveTextContent("Saving…");
  act(() => setLayout({ savingFile: false, saveStatus: "saved" }));
  expect(screen.getByRole("status")).toHaveTextContent("Saved");
});
