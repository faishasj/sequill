/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ReactFlowProvider } from "@xyflow/react";
import { Assets } from "@features/story-editor/components";
import { StoryImage } from "@models";
import { useStore } from "@store";
import { image, node, picture } from "../../fixtures/storyBuilder";
import { installEditorDom, openStory, undo } from "../../helpers/editor";
import { renderWithTheme } from "../../helpers/renderWithTheme";

const selectImageFile = jest.fn();

beforeAll(() => installEditorDom({ selectImageFile }));

beforeEach(() => selectImageFile.mockReset().mockResolvedValue(null));

const hall = image("hall", { name: "Hall", file: "hall.png" });
const cave = image("cave", { name: "Cave", file: undefined });
const using = (id: string, imageId: string) => node(id, id, { content: { children: [picture(imageId)] } });

const open = (images: StoryImage[], story: Parameters<typeof openStory>[0] = {}) => {
  openStory({ images, ...story });
  renderWithTheme(
    <ReactFlowProvider>
      <Assets />
    </ReactFlowProvider>,
  );
};

const pick = (name: string, data = image(name).data) => selectImageFile.mockResolvedValueOnce({ name, data });
const button = (name: string) => screen.getByRole("button", { name });
const click = (name: string) => userEvent.click(button(name));
const storyImages = () => useStore.getState().story.images ?? [];
const nameField = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Image name" });
const editor = (name: string) => screen.getByRole("group", { name });
const rename = async (name: string) => {
  await userEvent.clear(nameField());
  await userEvent.type(nameField(), name);
};

describe("the list", () => {
  it("shows each image, marking the unused ones", () => {
    open([hall, cave], { nodes: [using("start", "hall")] });
    expect(button("Hall")).toBeInTheDocument();
    expect(button("Cave unused")).toBeInTheDocument();
    expect(button("▾ Images 2")).toBeInTheDocument();
  });

  it("counts the story's icon as used, and goes to it in Story settings", async () => {
    open([hall, cave], { icon: "cave" });
    expect(button("Hall unused")).toBeInTheDocument();
    await click("Cave");
    await userEvent.click(within(screen.getByRole("group", { name: "Used in" })).getByRole("button", { name: "Story icon" }));
    expect(useStore.getState().layout).toMatchObject({ sidebarView: "settings", settingsFocus: "icon" });
  });

  it("asks before going to the icon's setting would drop a changed image", async () => {
    open([hall], { icon: "hall" });
    const { sidebarView } = useStore.getState().layout;
    await click("Hall");
    pick("corridor.png");
    await click("Replace…");
    await waitFor(() => expect(editor("Edit image Hall")).toHaveTextContent("corridor.png"));
    await click("Story icon");
    const dialog = () => screen.getByRole("dialog", { name: "Discard changes to image Hall?" });
    await userEvent.click(within(dialog()).getByRole("button", { name: "Cancel" }));
    expect(useStore.getState().layout.sidebarView).toBe(sidebarView);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(editor("Edit image Hall")).toHaveTextContent("corridor.png");
    await click("Story icon");
    await userEvent.click(within(dialog()).getByRole("button", { name: "Discard changes" }));
    expect(useStore.getState().layout).toMatchObject({ sidebarView: "settings", settingsFocus: "icon" });
    expect(storyImages()).toEqual([hall]);
  });

  it("filters by name, keeping the image being edited", async () => {
    open([hall, cave]);
    const filter = screen.getByRole("textbox", { name: "Filter assets" });
    await click("Edit image Hall");
    await userEvent.type(filter, "cav");
    expect(editor("Edit image Hall")).toBeInTheDocument();
    await click("esc Cancel");
    expect(screen.queryByText("Hall")).not.toBeInTheDocument();
    await userEvent.type(filter, "x");
    expect(screen.getByText("No matches")).toBeInTheDocument();
  });
});

describe("adding an image", () => {
  it("adds the picked file and opens it", async () => {
    open([]);
    expect(screen.getByText("No images")).toBeInTheDocument();
    pick("long hall.png");
    await click("Add image…");
    expect(await screen.findByRole("group", { name: "Edit image long hall" })).toHaveTextContent("long hall.png");
    expect(nameField()).toHaveFocus();
    expect(storyImages()).toEqual([expect.objectContaining({ name: "long hall", file: "long hall.png" })]);
    undo();
    expect(storyImages()).toEqual([]);
    expect(screen.queryByRole("textbox", { name: "Image name" })).not.toBeInTheDocument();
  });

  it("opens the image the story already has of the same file", async () => {
    open([hall, cave]);
    pick("copy.png", cave.data);
    await click("Add image…");
    expect(await screen.findByRole("group", { name: "Edit image Cave" })).toBeInTheDocument();
    expect(storyImages()).toEqual([hall, cave]);
  });

  it("drops a file picked for a story that has since been closed", async () => {
    open([]);
    let choose: (file: { name: string; data: string }) => void;
    selectImageFile.mockReturnValueOnce(new Promise((resolve) => (choose = resolve)));
    await click("Add image…");
    act(() => useStore.getState().loadStory({ ...useStore.getState().story }));
    await act(async () => choose({ name: "hall.png", data: hall.data }));
    expect(storyImages()).toEqual([]);
  });
});

describe("editing an image", () => {
  it("shows the file, its dimensions and size", async () => {
    open([hall]);
    await click("Hall unused");
    const preview = screen.getByRole("img", { name: "Hall" });
    Object.defineProperties(preview, { naturalWidth: { value: 192 }, naturalHeight: { value: 96 } });
    fireEvent.load(preview);
    expect(editor("Edit image Hall")).toHaveTextContent("hall.png192 × 96 (1 kB)");
  });

  it("saves the name and the replaced file in one undo step", async () => {
    open([hall]);
    await click("Edit image Hall");
    await rename("Corridor");
    pick("corridor.png");
    await click("Replace…");
    await waitFor(() => expect(editor("Edit image Corridor")).toHaveTextContent("corridor.png"));
    expect(storyImages()).toEqual([hall]);
    await userEvent.type(nameField(), "{Enter}");
    expect(storyImages()).toEqual([{ id: "hall", name: "Corridor", file: "corridor.png", data: image("corridor.png").data }]);
    undo();
    expect(storyImages()).toEqual([hall]);
  });

  it("doesn't put a replacement file in another image opened meanwhile", async () => {
    open([hall, cave]);
    await click("Edit image Hall");
    let choose: (file: { name: string; data: string }) => void;
    selectImageFile.mockReturnValueOnce(new Promise((resolve) => (choose = resolve)));
    await click("Replace…");
    await click("Edit image Cave");
    await act(async () => choose({ name: "door.png", data: image("door").data }));
    expect(editor("Edit image Cave")).not.toHaveTextContent("door.png");
  });

  it.each(["Enter", "Escape"])("stays open when %s goes to an input method", async (key) => {
    open([hall]);
    await click("Edit image Hall");
    await rename("Corridor");
    fireEvent.keyDown(nameField(), { key, isComposing: true });
    expect(nameField()).toHaveValue("Corridor");
    expect(storyImages()).toEqual([hall]);
  });

  it("refuses another image's name, and changes nothing when cancelled", async () => {
    open([hall, cave]);
    await click("Edit image Hall");
    await rename("Cave{Enter}");
    expect(screen.getByRole("alert")).toHaveTextContent("Another image already uses this name.");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("group", { name: /^Edit image/ })).not.toBeInTheDocument();
    expect(storyImages()).toEqual([hall, cave]);
  });

  it("closes, changing nothing, when the open image is clicked again", async () => {
    open([hall]);
    await click("Hall unused");
    await rename("Corridor");
    await click("Hall unused");
    expect(screen.queryByRole("group", { name: /^Edit image/ })).not.toBeInTheDocument();
    expect(storyImages()).toEqual([hall]);
  });

  it("lists the nodes using it, and goes to one", async () => {
    open([hall], { nodes: [using("start", "hall"), node("end", "End"), using("later", "hall")] });
    await click("Edit image Hall");
    const usedIn = within(editor("Used in"));
    expect(usedIn.getAllByRole("button")).toHaveLength(2);
    await userEvent.click(usedIn.getAllByRole("button")[1]);
    expect(useStore.getState().selectedNodeIds).toEqual(["later"]);
  });
});

describe("reordering images", () => {
  const door = image("door", { name: "Door", file: undefined });
  const tile = (name: string) => screen.getByRole("group", { name });

  beforeEach(() => {
    const cells = [hall, cave, door].map(({ name }, i) => [name, new DOMRect((i % 2) * 120, Math.floor(i / 2) * 80, 110, 74)]);
    const places = new Map(cells as [string, DOMRect][]);
    jest.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      return places.get(this.getAttribute("aria-label")) ?? new DOMRect();
    });
  });

  afterEach(() => jest.restoreAllMocks());

  const press = async (code: string) => {
    fireEvent.keyDown(document.activeElement, { code });
    await act(() => new Promise((resolve) => setTimeout(resolve)));
  };

  it("moves an image across rows with the keyboard, undoably", async () => {
    open([hall, cave, door]);
    act(() => tile("Hall").focus());
    await press("Space");
    await press("ArrowDown");
    await press("Space");
    expect(storyImages()).toEqual([cave, door, hall]);
    expect(screen.getByText("Hall dropped at 3 of 3.")).toBeInTheDocument();
    undo();
    expect(storyImages()).toEqual([hall, cave, door]);
  });

  it("leaves the order alone when cancelled", async () => {
    open([hall, cave, door]);
    act(() => tile("Hall").focus());
    await press("Space");
    await press("ArrowRight");
    await press("Escape");
    expect(storyImages()).toEqual([hall, cave, door]);
  });

  it("is off while filtering or editing", async () => {
    open([hall, cave, door]);
    await click("Edit image Hall");
    expect(screen.queryByRole("group", { name: "Cave" })).not.toBeInTheDocument();
    await click("esc Cancel");
    expect(tile("Cave")).toBeInTheDocument();
    await userEvent.type(screen.getByRole("textbox", { name: "Filter assets" }), "a");
    expect(screen.queryByRole("group", { name: "Cave" })).not.toBeInTheDocument();
  });
});

describe("deleting an image", () => {
  it("deletes an unused image at once", async () => {
    open([hall, cave]);
    await click("Delete image Hall");
    expect(storyImages()).toEqual([cave]);
  });

  it("asks first when nodes use it, then takes it out of them", async () => {
    open([hall], { nodes: [using("start", "hall")] });
    const { nodes } = useStore.getState().story;
    await click("Delete image Hall");
    const dialog = screen.getByRole("dialog", { name: "Delete image Hall?" });
    expect(dialog).toHaveTextContent("1 node still uses it. It will be removed from it too.");
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete image" }));
    expect(storyImages()).toEqual([]);
    expect(JSON.stringify(useStore.getState().story.nodes)).not.toContain("hall");
    undo();
    expect(useStore.getState().story).toMatchObject({ nodes, images: [hall] });
  });

  it("is offered by the image's menu", async () => {
    open([hall]);
    fireEvent.contextMenu(button("Hall unused"));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete image" }));
    expect(storyImages()).toEqual([]);
  });
});
