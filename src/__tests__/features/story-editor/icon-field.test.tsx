/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SettingsTab } from "@features/story-editor/components";
import { useStore } from "@store";
import { image } from "../../fixtures/storyBuilder";
import { stubImageSizes } from "../../fixtures/imageSizes";
import { installEditorDom, openStory, undo } from "../../helpers/editor";
import { renderWithTheme } from "../../helpers/renderWithTheme";

const selectImageFile = jest.fn();

beforeAll(() => installEditorDom({ selectImageFile }));

beforeEach(() => selectImageFile.mockReset().mockResolvedValue(null));

const hall = image("hall", { name: "Hall" });
const cave = image("cave", { name: "Cave" });

const setup = (story: Parameters<typeof openStory>[0] = {}) => {
  openStory(story);
  renderWithTheme(<SettingsTab />);
};

const story = () => useStore.getState().story;
const field = (name: string) => screen.getByRole("button", { name: `Icon ${name}` });
const picker = () => screen.getByRole("dialog", { name: "Choose icon" });

describe("IconField", () => {
  it("asks for a file when the story has no images, adding it to them in one undo step", async () => {
    setup();
    selectImageFile.mockResolvedValue({ name: "key.png", data: hall.data });
    await userEvent.click(field("Sequill"));
    expect(await screen.findByRole("button", { name: "Icon key" })).toBeInTheDocument();
    expect(story().images).toEqual([expect.objectContaining({ id: story().icon, name: "key" })]);
    undo();
    expect(story()).not.toHaveProperty("images");
    expect(field("Sequill")).toBeInTheDocument();
  });

  it("changes nothing when no file is picked", async () => {
    setup();
    await userEvent.click(field("Sequill"));
    expect(story().icon).toBeUndefined();
    expect(useStore.getState()._undoStack).toHaveLength(0);
  });

  it("picks one of the story's images, and goes back to Sequill's", async () => {
    setup({ images: [hall, cave] });
    await userEvent.click(field("Sequill"));
    await userEvent.click(within(picker()).getByRole("option", { name: "Cave" }));
    expect(story().icon).toBe("cave");
    expect(field("Cave")).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Remove icon" }));
    expect(story().icon).toBeUndefined();
    expect(field("Sequill")).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Remove icon" })).not.toBeInTheDocument();
    undo();
    expect(field("Cave")).toBeInTheDocument();
  });

  it("adds a file from the picker, reusing an image the story already has", async () => {
    setup({ images: [hall, cave] });
    selectImageFile.mockResolvedValue({ name: "copy.png", data: cave.data });
    await userEvent.click(field("Sequill"));
    await userEvent.click(within(picker()).getByRole("button", { name: "Add image…" }));
    expect(await screen.findByRole("button", { name: "Icon Cave" })).toBeInTheDocument();
    expect(story().images).toEqual([hall, cave]);
  });

  describe("warnings", () => {
    const STRETCHED = "The icon's width and height differ, so some browsers will stretch it.";
    const LARGE = "Some browsers won't show an icon this large in an HTML export. Keep it under 1.5 MB.";
    const large = image("large", { data: `data:image/png;base64,${"A".repeat(2_200_000)}` });
    let restore: () => void;

    beforeEach(() => {
      restore = stubImageSizes({ [hall.data]: [320, 180], [cave.data]: [64, 64], [large.data]: [900, 900] });
    });

    afterEach(() => restore());

    it("says when the icon isn't as wide as it is high, until another is picked", async () => {
      setup({ images: [hall, cave], icon: "hall" });
      expect(screen.getByText(STRETCHED)).toBeInTheDocument();
      await userEvent.click(field("Hall"));
      await userEvent.click(within(picker()).getByRole("option", { name: "Cave" }));
      expect(screen.queryByText(STRETCHED)).not.toBeInTheDocument();
      expect(screen.queryByText(LARGE)).not.toBeInTheDocument();
    });

    it("says when the icon is too large for an HTML export, leaving it as it is", () => {
      setup({ images: [large], icon: "large" });
      expect(screen.getByText(LARGE)).toBeInTheDocument();
      expect(story().images).toEqual([large]);
    });
  });

  it("takes focus when Export goes to it", () => {
    setup();
    act(() => useStore.getState().setLayout({ settingsFocus: "icon" }));
    expect(field("Sequill")).toHaveFocus();
  });
});
