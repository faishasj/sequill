/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ExportTab } from "@features/story-editor/components";
import { useStore } from "@store";
import { image, node, path, picture, playSound, responseMeans, sound } from "../../fixtures/storyBuilder";
import { stubImageSizes } from "../../fixtures/imageSizes";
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
const startExport = () => userEvent.click(button("Export story…"));
const exportNow = async () => {
  await startExport();
  await waitFor(() => expect(button("Export story…")).toBeInTheDocument());
};

describe("ExportTab", () => {
  it("summarises the sounds and goes to them", async () => {
    setup({ sounds: [sound("bell"), sound("rain")] });
    act(() => useStore.getState().setLayout({ sidebarView: "export" }));
    await userEvent.click(button(/^Sounds\s*2 \(1 kB\)/));
    expect(layout()).toMatchObject({ sidebarView: "assets", assetsFocus: "sounds" });
  });

  it("summarises the images and goes to them", async () => {
    setup({ nodes: [node("start", "Start", { content: { children: [picture("hall")] } })], images: [image("hall")] });
    await userEvent.click(button(/^Images\s*1 \(1 kB\)/));
    expect(layout()).toMatchObject({ sidebarView: "assets", assetsFocus: "images" });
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

  it("lists one folder for a ZIP's images", async () => {
    setup({
      nodes: [node("start", "Start", { content: { children: [picture("hall"), picture("cave")] } })],
      images: [image("hall"), image("cave")],
    });
    await userEvent.click(button("ZIP"));
    const rows = within(screen.getByRole("list", { name: "Storm.zip" })).getAllByRole("listitem");
    expect(rows.filter((row) => row.textContent.includes("images/"))).toHaveLength(1);
  });

  it("warns that an HTML export's icon is too large, and that either format's is stretched", async () => {
    const large = image("large", { data: `data:image/png;base64,${"A".repeat(2_200_000)}` });
    const restore = stubImageSizes({ [large.data]: [1600, 900] });
    try {
      setup({ images: [large], icon: "large" });
      expect(screen.getByText("Some browsers won't show an icon this large in an HTML export. Keep it under 1.5 MB.")).toBeInTheDocument();
      expect(screen.getByText("The icon's width and height differ, so some browsers will stretch it.")).toBeInTheDocument();
      await userEvent.click(button("ZIP"));
      expect(screen.queryByText(/an icon this large/)).not.toBeInTheDocument();
      expect(screen.getByText("The icon's width and height differ, so some browsers will stretch it.")).toBeInTheDocument();
    } finally {
      restore();
    }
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

  it("exports once however often it's asked, and again once that's done", async () => {
    setup();
    let finish: (result: null) => void;
    exportStory.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await startExport();
    expect(button("Exporting…")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(button("Exporting…"));
    await waitFor(() => expect(exportStory).toHaveBeenCalledTimes(1));
    await act(async () => finish(null));
    await startExport();
    await waitFor(() => expect(exportStory).toHaveBeenCalledTimes(2));
    await act(async () => finish(null));
  });

  it("shows the meaning model loading, and says when it can't be", async () => {
    let finish: (bytes: null) => void;
    window.menuAPI.readMeaningModel = () => new Promise((resolve) => (finish = resolve));
    setup({
      nodes: [node("start", "Start"), node("end", "End", { isEndNode: true })],
      paths: [path("start", "end", [responseMeans("go")])],
    });
    await startExport();
    expect(await screen.findByRole("progressbar", { name: "Loading meaning model" })).toBeInTheDocument();
    await act(async () => finish(null));
    expect(layout()).toMatchObject({ exporting: null, errorMessage: expect.stringContaining("Couldn't export the story") });
    expect(button("Export story…")).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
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
