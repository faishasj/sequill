/**
 * @jest-environment jsdom
 */
import React from "react";
import { act } from "@testing-library/react";
import { useStore } from "@store";
import { initialLayoutState } from "../../../store/slices/layout-slice";
import { ContentTab } from "../../../features/story-editor/components/tabs/content-tab/content-tab.component";
import { minimalStory } from "../../fixtures/stories";
import { renderWithTheme } from "../../helpers/renderWithTheme";

const textBox = () => document.querySelector("[data-slate-editor]");

beforeEach(() => {
  useStore.getState().loadStory(minimalStory);
  useStore.getState().setLayout(initialLayoutState);
});

describe("ContentTab", () => {
  it("leaves focus alone when an existing node is selected, so undo still reaches the story", () => {
    useStore.getState().selectNode("start");
    renderWithTheme(<ContentTab />);
    expect(textBox()).not.toHaveFocus();
  });

  it("focuses a new node's text and clears the request", () => {
    useStore.getState().setLayout({ contentFocus: "start" });
    useStore.getState().selectNode("start");
    renderWithTheme(<ContentTab />);
    expect(textBox()).toHaveFocus();
    expect(useStore.getState().layout.contentFocus).toBeNull();
  });

  it("keeps a request for another node until that node is shown", () => {
    useStore.getState().selectNode("start");
    renderWithTheme(<ContentTab />);
    act(() => useStore.getState().setLayout({ contentFocus: "end" }));
    expect(useStore.getState().layout.contentFocus).toBe("end");
    expect(textBox()).not.toHaveFocus();

    act(() => useStore.getState().selectNode("end"));
    expect(textBox()).toHaveFocus();
    expect(useStore.getState().layout.contentFocus).toBeNull();
  });
});
