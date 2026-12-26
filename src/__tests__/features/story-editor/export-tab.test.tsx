/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ExportTab } from "@features/story-editor/components";
import { useStore } from "@store";
import { node, playSound, sound } from "../../fixtures/storyBuilder";
import { installEditorDom, openStory } from "../../helpers/editor";
import { renderWithTheme } from "../../helpers/renderWithTheme";

const exportStory = jest.fn();
const revealFile = jest.fn();

beforeAll(() => installEditorDom({ exportStory, revealFile }));

beforeEach(() => {
  exportStory.mockReset().mockResolvedValue(null);
  revealFile.mockReset().mockResolvedValue(true);
});

const setup = (story: Parameters<typeof openStory>[0] = {}, filePath: string | null = null) => {
  openStory({ title: "Storm", nodes: [node("start", "Start", { isEndNode: true })], ...story });
  act(() => useStore.getState().setFilePath(filePath));
  renderWithTheme(<ExportTab />);
};

const layout = () => useStore.getState().layout;
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const exportNow = () => userEvent.click(button("Export story…"));

describe("ExportTab", () => {
  it("summarises the sounds and goes to them", async () => {
    setup({ sounds: [sound("bell"), sound("rain")] });
    act(() => useStore.getState().setLayout({ sidebarView: "export" }));
    await userEvent.click(button(/^Sounds\s*2 · 1 kB/));
    expect(layout()).toMatchObject({ sidebarView: "explorer", explorerFocus: "sounds" });
  });

  it("goes to a setting in Story settings", async () => {
    setup();
    expect(screen.queryByText("Sounds")).not.toBeInTheDocument();
    await userEvent.click(button(/^Typewriter/));
    expect(layout()).toMatchObject({ sidebarView: "settings", settingsFocus: "typewriter" });
  });

  it("lists the files of a ZIP, with one for sounds", async () => {
    setup({
      nodes: [node("start", "Start", { isEndNode: true, onEnter: playSound("bell") })],
      sounds: [sound("bell")],
    });
    expect(screen.getByText("One HTML file with everything included.")).toBeInTheDocument();
    await userEvent.click(button("ZIP"));
    const files = screen.getByRole("list", { name: "Storm.zip" });
    expect(files).toHaveTextContent("js/sounds.js");
    act(() => useStore.getState().updateStory({ sounds: undefined }, "edit"));
    expect(files).not.toHaveTextContent("js/sounds.js");
  });

  it("exports the story and remembers where", async () => {
    setup({}, "/stories/storm.json");
    exportStory.mockResolvedValue({ filePath: "/site/storm.html" });
    await exportNow();
    expect(await screen.findByText("Exported “Storm”.")).toBeInTheDocument();
    expect(exportStory).toHaveBeenCalledWith(expect.anything(), "Storm", "html", undefined);
    expect(screen.getByText("/site/storm.html")).toBeInTheDocument();
    expect(useStore.getState().userData.storyExports["/stories/storm.json"]).toMatchObject({
      format: "html",
      filePath: "/site/storm.html",
    });
    await exportNow();
    expect(exportStory).toHaveBeenLastCalledWith(expect.anything(), "Storm", "html", "/site/storm.html");
  });

  it("remembers an unsaved story's export only while it's open", async () => {
    setup();
    exportStory.mockResolvedValue({ filePath: "/site/storm.html" });
    await exportNow();
    expect(await screen.findByText("/site/storm.html")).toBeInTheDocument();
    expect(useStore.getState().userData.storyExports ?? {}).toEqual({});
    act(() => useStore.getState().loadStory({ ...useStore.getState().story }));
    expect(screen.queryByText("/site/storm.html")).not.toBeInTheDocument();
  });

  it("changes nothing when cancelled, and reports a failure", async () => {
    setup();
    await exportNow();
    expect(layout().errorMessage).toBeFalsy();
    exportStory.mockResolvedValue({ error: "disk full" });
    await exportNow();
    await waitFor(() => expect(layout().errorMessage).toBe("Couldn't export the story: disk full"));
    expect(screen.queryByText("Exported “Storm”.")).not.toBeInTheDocument();
  });

  it("says when the exported file has gone", async () => {
    setup();
    exportStory.mockResolvedValue({ filePath: "/site/storm.html" });
    await exportNow();
    revealFile.mockResolvedValue(false);
    await userEvent.click(await screen.findByRole("button", { name: /^(Show in folder|Reveal in Finder)$/ }));
    expect(revealFile).toHaveBeenCalledWith("/site/storm.html");
    await waitFor(() =>
      expect(layout().errorMessage).toBe("Couldn't find “storm.html”: it may have been moved or deleted"),
    );
  });

  it("warns about errors and shows them", async () => {
    setup({ nodes: [node("start", "Start", { isEndNode: true, onEnter: playSound("gone") })] });
    expect(screen.getByRole("status")).toHaveTextContent("1 error can stop the run.");
    await userEvent.click(button("Show problems"));
    expect(layout()).toMatchObject({ panelOpen: true, panelTab: "problems" });
  });
});
