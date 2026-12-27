/**
 * @jest-environment jsdom
 */
import React from "react";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { VariablesSection } from "@features/story-editor/components/explorer/variables-section.component";
import { Variable, VARIABLE_TYPE } from "@models";
import { useStore } from "@store";
import { installEditorDom, openStory, undo } from "../../helpers/editor";
import { renderWithTheme } from "../../helpers/renderWithTheme";

const greeting: Variable = { id: "greeting", name: "greeting", type: VARIABLE_TYPE.TEXT, initialValue: "Hello." };

const variables = () => useStore.getState().story.variables;
const initialField = () => screen.getByRole("textbox", { name: "Initial value" });
const isPopoverOpen = () => initialField().tagName === "TEXTAREA";

const setup = () => {
  const user = userEvent.setup();
  renderWithTheme(<VariablesSection isOpen={(key) => key === "variables"} toggle={jest.fn()} open={jest.fn()} />);
  return user;
};

beforeAll(() => installEditorDom());

beforeEach(() => openStory({ variables: [greeting] }));

it("edits a Text variable's initial value over several lines in a popover", async () => {
  const user = setup();
  await user.click(screen.getByRole("button", { name: "Edit variable greeting" }));
  await user.click(initialField());
  expect(isPopoverOpen()).toBe(true);
  await user.keyboard("{Shift>}{Enter}{/Shift}Goodbye.{Enter}");

  expect(variables()).toEqual([greeting]);
  expect(initialField()).toHaveValue("Hello.↵Goodbye.");

  await user.click(screen.getByRole("button", { name: /Save/ }));
  expect(variables()).toEqual([{ ...greeting, initialValue: "Hello.\nGoodbye." }]);
  expect(screen.getByText('"Hello.↵Goodbye."')).toBeInTheDocument();

  undo();
  expect(variables()).toEqual([greeting]);
});

it("opens the popover on Enter instead of saving the variable", async () => {
  const user = setup();
  await user.click(screen.getByRole("button", { name: "New variable…" }));
  await user.keyboard("mood{Tab}{Enter}");
  expect(isPopoverOpen()).toBe(true);
  expect(variables()).toEqual([greeting]);

  await user.keyboard("calm{Enter}");
  await user.click(screen.getByRole("button", { name: /Create/ }));
  expect(variables()).toContainEqual(expect.objectContaining({ name: "mood", initialValue: "calm" }));
});

it("keeps what's typed into the closed field, and saves it with Ctrl+Enter", async () => {
  const user = setup();
  await user.click(screen.getByRole("button", { name: "New variable…" }));
  await user.keyboard("mood{Tab}calm{Enter}");
  expect(initialField()).toHaveValue("calm");
  await user.keyboard("{Control>}{Enter}{/Control}");
  expect(variables()).toContainEqual(expect.objectContaining({ name: "mood", initialValue: "calm" }));
});

it("finishes the popover without saving on Ctrl+Enter in it", async () => {
  const user = setup();
  await user.click(screen.getByRole("button", { name: "Edit variable greeting" }));
  await user.click(initialField());
  await user.keyboard(" Hi.{Control>}{Enter}{/Control}");
  expect(isPopoverOpen()).toBe(false);
  expect(initialField()).toHaveValue("Hello. Hi.");
  expect(variables()).toEqual([greeting]);
});

it("closes only the popover on Escape", async () => {
  const user = setup();
  await user.click(screen.getByRole("button", { name: "Edit variable greeting" }));
  await user.click(initialField());
  await user.keyboard(" there{Escape}");
  expect(isPopoverOpen()).toBe(false);
  expect(initialField()).toHaveValue("Hello.");
});

it("keeps a Number variable's initial value in the field", async () => {
  openStory({ variables: [{ id: "score", name: "score", type: VARIABLE_TYPE.NUMBER, initialValue: 3 }] });
  const user = setup();
  await user.click(screen.getByRole("button", { name: "Edit variable score" }));
  await user.clear(screen.getByRole("spinbutton", { name: "Initial value" }));
  await user.keyboard("5{Enter}");
  expect(variables()[0].initialValue).toBe(5);
});
