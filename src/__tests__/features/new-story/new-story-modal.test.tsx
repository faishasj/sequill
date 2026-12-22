/**
 * @jest-environment jsdom
 */
import React from "react";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NewStoryModal } from "@features/new-story/components";
import { renderWithTheme } from "../../helpers/renderWithTheme";

beforeAll(() => {
  // jsdom has no ResizeObserver; without a size the previews stay empty.
  global.ResizeObserver = class {
    observe = jest.fn();
    unobserve = jest.fn();
    disconnect = jest.fn();
  };
});

const open = () => {
  const onCreate = jest.fn();
  const onClose = jest.fn();
  renderWithTheme(<NewStoryModal open onCreate={onCreate} onClose={onClose} />);
  return { onCreate, onClose };
};

describe("NewStoryModal", () => {
  it("starts in the title, and Enter creates the story", async () => {
    const { onCreate } = open();
    expect(screen.getByLabelText("Title")).toHaveFocus();
    await userEvent.keyboard("Last Train to Harrow{Enter}");
    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onCreate.mock.calls[0][0]).toMatchObject({ title: "Last Train to Harrow", theme: "inkwell" });
  });

  it("creates an Untitled story from a blank title", async () => {
    const { onCreate } = open();
    await userEvent.click(screen.getByRole("button", { name: "Create story" }));
    expect(onCreate.mock.calls[0][0].title).toBe("Untitled");
  });

  it("picks a theme from the grid with the arrow keys", async () => {
    const { onCreate } = open();
    await userEvent.click(screen.getByRole("combobox"));
    expect(screen.getByRole("option", { name: "Inkwell" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("option", { name: "Console" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}{Enter}");
    expect(screen.getByRole("combobox")).toHaveTextContent("Chatter");
    expect(onCreate).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Create story" }));
    expect(onCreate.mock.calls[0][0].theme).toBe("chatter");
  });

  it("cancels without creating anything", async () => {
    const { onCreate, onClose } = open();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
    expect(onCreate).not.toHaveBeenCalled();
  });
});
