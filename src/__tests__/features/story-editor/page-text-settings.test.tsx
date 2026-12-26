/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PageTextSettings } from "../../../features/story-editor/components/tabs/settings-tab/page-text-settings.component";
import { useStore } from "@store";
import { sound } from "../../fixtures/storyBuilder";
import { installEditorDom, openStory, undo } from "../../helpers/editor";
import { renderWithTheme } from "../../helpers/renderWithTheme";

beforeAll(() => installEditorDom());

const setup = (story: Parameters<typeof openStory>[0] = {}) => {
  openStory(story);
  renderWithTheme(<PageTextSettings languageId="language" />);
};

const story = () => useStore.getState().story;
const field = (name: string) => screen.getByRole("textbox", { name });

describe("PageTextSettings", () => {
  it("asks for the Mute button's label only once the story has sounds", () => {
    setup();
    expect(screen.queryByRole("textbox", { name: "Mute button" })).not.toBeInTheDocument();
    act(() => useStore.getState().addSound(sound("bell")));
    expect(field("Mute button")).toHaveAttribute("placeholder", "Mute");
  });

  it.each([
    ["Mute button", "muteLabel" as const],
    ["Restart button", "restartLabel" as const],
  ])("changes the %s label, going back to the default when blank", async (name, key) => {
    setup({ sounds: [sound("bell")] });
    await userEvent.type(field(name), "Hush");
    expect(story()[key]).toBe("Hush");
    await userEvent.clear(field(name));
    expect(story()[key]).toBeUndefined();
    await userEvent.type(field(name), " ");
    expect(story()[key]).toBeUndefined();
  });

  it("reads one error message from each line, and follows undo", async () => {
    setup({ errorMessages: ["What?"] });
    await userEvent.type(field("Error messages"), "{Enter}Sorry?");
    expect(story().errorMessages).toEqual(["What?", "Sorry?"]);
    act(() => useStore.getState().loadStory({ ...story(), errorMessages: ["Pardon?"] }));
    expect(field("Error messages")).toHaveValue("Pardon?");
  });

  it("sets the page's language, leaving out the default", async () => {
    setup();
    const language = screen.getByRole("combobox", { name: "Language" });
    await userEvent.type(language, "{Control>}a{/Control}French");
    await userEvent.click(screen.getByRole("option", { name: /^French\s*français$/ }));
    expect(story().language).toBe("fr");
    undo();
    expect(story().language).toBeUndefined();
    expect(language).toHaveValue("English");
  });
});
