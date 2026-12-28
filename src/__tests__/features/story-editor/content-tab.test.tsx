/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ReactFlowProvider } from "@xyflow/react";
import { ContentTab, RunProvider } from "@features/story-editor/components";
import { Story } from "@models";
import { useStore } from "@store";
import { getImageUses } from "@utils";
import { image, node } from "../../fixtures/storyBuilder";
import { installEditorDom, openStory, undo } from "../../helpers/editor";
import { renderWithTheme } from "../../helpers/renderWithTheme";

const selectImageFile = jest.fn();

beforeAll(() => {
  installEditorDom({ selectImageFile });
  // jsdom lacks isContentEditable, which Slate checks before it handles a paste.
  Object.defineProperty(HTMLElement.prototype, "isContentEditable", {
    configurable: true,
    get(this: HTMLElement) {
      return this.closest("[contenteditable]")?.getAttribute("contenteditable") === "true";
    },
  });
});

afterAll(() => {
  delete (HTMLElement.prototype as { isContentEditable?: boolean }).isContentEditable;
});

beforeEach(() => selectImageFile.mockReset().mockResolvedValue(null));

const hall = image("hall", { name: "Hall" });
const images = [hall, image("cave", { name: "Cave" }), image("door", { name: "Door" }), image("dark-hall", { name: "Dark hall" })];
const paragraph = { type: "paragraph" as const, children: [{ text: "Hello" }] };

const setup = (story: Partial<Story> = {}) => {
  openStory({ nodes: [node("start", "Start", { content: { children: [paragraph] } })], ...story });
  act(() => useStore.getState().selectNode("start"));
  renderWithTheme(
    <ReactFlowProvider>
      <RunProvider>
        <ContentTab />
      </RunProvider>
    </ReactFlowProvider>,
  );
};

const imageButton = () => screen.getByRole("button", { name: "Image" });
const openPicker = () => userEvent.click(imageButton());
const filter = () => screen.getByRole("combobox", { name: "Filter images" });
const option = (name: string) => screen.getByRole("option", { name });
const usedImages = () => [...getImageUses(useStore.getState().story.nodes).keys()];
const storyImages = () => useStore.getState().story.images ?? [];

describe("inserting an image", () => {
  it("offers the story's images", async () => {
    setup({ images });
    await openPicker();
    expect(filter()).toHaveFocus();
    expect(screen.getAllByRole("option")).toHaveLength(4);
    await userEvent.click(option("Cave"));
    await waitFor(() => expect(usedImages()).toEqual(["cave"]));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(storyImages()).toEqual(images);
    undo();
    expect(usedImages()).toEqual([]);
  });

  it("picks with the keyboard, among the images that match", async () => {
    setup({ images });
    await openPicker();
    await userEvent.keyboard("{ArrowDown}");
    expect(option("Dark hall")).toHaveAttribute("aria-selected", "true");
    await userEvent.type(filter(), "hall");
    expect(screen.getAllByRole("option")).toHaveLength(2);
    expect(option("Hall")).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowRight}{Enter}");
    await waitFor(() => expect(usedImages()).toEqual(["dark-hall"]));
  });

  it("leaves the keyboard to an input method while it composes", async () => {
    setup({ images });
    await openPicker();
    fireEvent.keyDown(filter(), { key: "ArrowRight", isComposing: true });
    expect(option("Hall")).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(filter(), { key: "Enter", isComposing: true });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(usedImages()).toEqual([]);
  });

  it("inserts nothing when no image matches", async () => {
    setup({ images });
    await openPicker();
    await userEvent.type(filter(), "tower");
    expect(screen.getByText("No matches")).toBeInTheDocument();
    await userEvent.keyboard("{Enter}");
    expect(usedImages()).toEqual([]);
  });

  it("adds a file from the picker, in one undo step", async () => {
    setup({ images });
    selectImageFile.mockResolvedValueOnce({ name: "tower.png", data: image("tower").data });
    await openPicker();
    await userEvent.click(screen.getByRole("button", { name: "Add image…" }));
    await waitFor(() => expect(usedImages()).toHaveLength(1));
    expect(storyImages()[4]).toMatchObject({ id: usedImages()[0], name: "tower" });
    undo();
    expect(usedImages()).toEqual([]);
    expect(storyImages()).toEqual(images);
  });

  it("goes straight to choosing a file when the story has no images", async () => {
    setup();
    selectImageFile.mockResolvedValueOnce({ name: "hall.png", data: hall.data });
    await openPicker();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(usedImages()).toHaveLength(1));
    expect(storyImages()).toEqual([expect.objectContaining({ name: "hall", file: "hall.png" })]);
  });

  it("drops a file chosen after another node was selected", async () => {
    setup({ nodes: [node("start", "Start"), node("end", "End")] });
    let choose: (file: { name: string; data: string }) => void;
    selectImageFile.mockReturnValueOnce(new Promise((resolve) => (choose = resolve)));
    await openPicker();
    act(() => useStore.getState().selectNode("end"));
    await act(async () => choose({ name: "hall.png", data: hall.data }));
    expect(usedImages()).toEqual([]);
    expect(storyImages()).toEqual([]);
  });
});

it("inserts the files it can read when one can't be", async () => {
  const logged = jest.spyOn(console, "error").mockImplementation(() => undefined);
  const { readAsDataURL } = FileReader.prototype;
  const read = jest.spyOn(FileReader.prototype, "readAsDataURL").mockImplementation(function (this: FileReader, file) {
    if ((file as File).name === "broken.png") this.dispatchEvent(new ProgressEvent("error"));
    else readAsDataURL.call(this, file);
  });
  try {
    setup();
    const files = ["hall.png", "broken.png", "cave.png"].map((name) => new File([name], name, { type: "image/png" }));
    const editor = document.querySelector("[data-slate-editor]");
    fireEvent.paste(editor, { clipboardData: { files, types: ["Files"], getData: () => "" } });
    await waitFor(() => expect(usedImages()).toHaveLength(2));
    expect(storyImages().map(({ name }) => name)).toEqual(["hall", "cave"]);
    expect(logged).toHaveBeenCalledTimes(1);
  } finally {
    read.mockRestore();
    logged.mockRestore();
  }
});

it("reuses the story's image when the same file is pasted", async () => {
  setup({ images });
  const file = new File([Buffer.from(hall.data.split(",")[1], "base64")], "copy.png", { type: "image/png" });
  const editor = document.querySelector("[data-slate-editor]");
  fireEvent.paste(editor, { clipboardData: { files: [file], types: ["Files"], getData: () => "" } });
  await waitFor(() => expect(usedImages()).toEqual(["hall"]));
  expect(storyImages()).toEqual(images);
});
