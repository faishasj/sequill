/**
 * @jest-environment jsdom
 */
import React from "react";
import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ValueSelect } from "../../ui/value-select/value-select.component";
import { TextValueField } from "../../ui/text-value-field/text-value-field.component";
import { Variable, VARIABLE_TYPE } from "@models";
import { renderWithTheme } from "../helpers/renderWithTheme";

const textVar: Variable = { id: "text-1", name: "playerName", type: VARIABLE_TYPE.TEXT, initialValue: "" };
const numberVar: Variable = { id: "num-1", name: "score", type: VARIABLE_TYPE.NUMBER, initialValue: 0 };

const field = () => screen.getByRole("textbox", { name: "" });
const box = () => screen.getByRole("textbox", { name: "Text value" });

const setup = (value: string, variables: Variable[] = [textVar]) => {
  const onChange = jest.fn();
  const user = userEvent.setup();
  renderWithTheme(<TextValueField value={value} variables={variables} onChange={onChange} />);
  return { onChange, user };
};

describe("TextValueField", () => {
  it("shows a value over lines on one, with ↵ for each line break", () => {
    setup("Hello.\nGoodbye.");
    expect(field()).toHaveValue("Hello.↵Goodbye.");
    expect(field()).toHaveAttribute("readonly");
  });

  it("shows a variable by its label", () => {
    setup(`{{${textVar.id}}}`);
    expect(field()).toHaveValue(textVar.name);
  });

  it("opens a multiline box holding the value on click", async () => {
    const { user } = setup("one\ntwo");
    await user.click(field());
    expect(box().tagName).toBe("TEXTAREA");
    expect(box()).toHaveValue("one\ntwo");
    expect(box()).toHaveFocus();
  });

  it("opens on Enter", async () => {
    const { user } = setup("one");
    field().focus();
    await user.keyboard("{Enter}");
    expect(box()).toHaveValue("one");
  });

  it("opens on typing, adding what's typed to the value", async () => {
    const { onChange, user } = setup("one");
    field().focus();
    await user.keyboard(" two{Escape}");
    expect(onChange).not.toHaveBeenCalled();
    await user.keyboard("s too{Enter}");
    expect(onChange).toHaveBeenCalledWith("ones too");
  });

  it("replaces a variable with what's typed", async () => {
    const { onChange, user } = setup(`{{${textVar.id}}}`);
    field().focus();
    await user.keyboard("Ada{Enter}");
    expect(onChange).toHaveBeenCalledWith("Ada");
  });

  it.each(["{Control>}c{/Control}", "{Meta>}c{/Meta}", "{Alt>}c{/Alt}", "{ArrowRight}"])(
    "stays closed on %s",
    async (keys) => {
      const { user } = setup("one");
      field().focus();
      await user.keyboard(keys);
      expect(screen.queryByRole("textbox", { name: "Text value" })).not.toBeInTheDocument();
    },
  );

  it("stays closed while composing", () => {
    setup("one");
    fireEvent.keyDown(field(), { key: "a", isComposing: true });
    expect(screen.queryByRole("textbox", { name: "Text value" })).not.toBeInTheDocument();
  });

  it("commits on Enter, with Shift+Enter adding a line, as one change", async () => {
    const { onChange, user } = setup("one");
    await user.click(field());
    await user.keyboard("{Shift>}{Enter}{/Shift}two{Enter}");
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("one\ntwo");
    expect(screen.queryByRole("textbox", { name: "Text value" })).not.toBeInTheDocument();
  });

  it("cancels on Escape", async () => {
    const { onChange, user } = setup("one");
    await user.click(field());
    await user.keyboard(" more{Escape}");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("makes no change when committed unedited", async () => {
    const { onChange, user } = setup("one");
    await user.click(field());
    await user.keyboard("{Enter}");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("replaces the text with a variable picked from the list", async () => {
    const { onChange, user } = setup("some text");
    await user.click(field());
    await user.click(screen.getByText(textVar.name));
    expect(onChange).toHaveBeenCalledWith(`{{${textVar.id}}}`);
  });

  it("starts empty for a variable, so typing replaces it", async () => {
    const { onChange, user } = setup(`{{${textVar.id}}}`);
    await user.click(field());
    expect(box()).toHaveValue("");
    await user.keyboard("Ada{Enter}");
    expect(onChange).toHaveBeenCalledWith("Ada");
  });

  it("doesn't open when disabled", async () => {
    const onChange = jest.fn();
    const user = userEvent.setup();
    renderWithTheme(<TextValueField value="" disabled onChange={onChange} />);
    await user.click(field());
    expect(screen.queryByRole("textbox", { name: "Text value" })).not.toBeInTheDocument();
  });

  it("shows the text cursor unless disabled", () => {
    const { unmount } = renderWithTheme(<TextValueField value="" onChange={jest.fn()} />);
    expect(field()).toHaveStyle({ cursor: "text" });
    unmount();
    renderWithTheme(<TextValueField value="" disabled onChange={jest.fn()} />);
    expect(field()).toHaveStyle({ cursor: "default" });
  });
});

describe("ValueSelect — multiline", () => {
  it("edits a Text value in the multiline field, offering only Text variables", async () => {
    const user = userEvent.setup();
    renderWithTheme(
      <ValueSelect value="" type={VARIABLE_TYPE.TEXT} variables={[textVar, numberVar]} multiline onChange={jest.fn()} />,
    );
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    await user.click(field());
    expect(screen.getByText(textVar.name)).toBeInTheDocument();
    expect(screen.queryByText(numberVar.name)).not.toBeInTheDocument();
  });

  it("keeps the one-line input for other types", () => {
    renderWithTheme(<ValueSelect value={1} type={VARIABLE_TYPE.NUMBER} multiline onChange={jest.fn()} />);
    expect(screen.getByRole("combobox")).toBeInTheDocument();
  });

  it("keeps the one-line input for Text without multiline, as map keys use it", () => {
    renderWithTheme(<ValueSelect value="" onChange={jest.fn()} />);
    expect(screen.getByRole("combobox")).toBeInTheDocument();
  });
});
