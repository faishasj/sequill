/**
 * @jest-environment jsdom
 */
import React from "react";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ValueSelect } from "../../ui/value-select/value-select.component";
import { Variable, VARIABLE_TYPE } from "@models";
import { renderWithTheme } from "../helpers/renderWithTheme";

const textVar: Variable = {
  id: "text-1",
  name: "playerName",
  type: VARIABLE_TYPE.TEXT,
  initialValue: "",
};

const numberVar: Variable = {
  id: "num-1",
  name: "score",
  type: VARIABLE_TYPE.NUMBER,
  initialValue: 0,
};

const boolVar: Variable = {
  id: "bool-1",
  name: "isAlive",
  type: VARIABLE_TYPE.BOOLEAN,
  initialValue: false,
};

const magicVar: Variable = {
  id: "response",
  name: "response",
  type: VARIABLE_TYPE.TEXT,
  initialValue: "",
  isMagic: true,
};

const getInput = () => screen.getByRole("combobox");

const openDropdown = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(getInput());
  return screen.findByRole("listbox");
};

describe("ValueSelect — rendering", () => {
  it("renders a text input by default", () => {
    renderWithTheme(
      <ValueSelect value="" onChange={jest.fn()} />
    );
    expect(getInput()).toHaveAttribute("type", "text");
  });

  it("renders a text input for NUMBER type, so expressions can be typed", () => {
    renderWithTheme(
      <ValueSelect value="" type={VARIABLE_TYPE.NUMBER} onChange={jest.fn()} />
    );
    expect(getInput()).toHaveAttribute("type", "text");
  });

  it("renders a text input for NUMBER type when value is a variable ref", () => {
    renderWithTheme(
      <ValueSelect
        value={`{{${numberVar.id}}}`}
        type={VARIABLE_TYPE.NUMBER}
        variables={[numberVar]}
        onChange={jest.fn()}
      />
    );
    expect(getInput()).toHaveAttribute("type", "text");
  });

  it("shows the variable name in the input when value is a variable ref", () => {
    renderWithTheme(
      <ValueSelect
        value={`{{${textVar.id}}}`}
        type={VARIABLE_TYPE.TEXT}
        variables={[textVar]}
        onChange={jest.fn()}
      />
    );
    expect(getInput()).toHaveValue(textVar.name);
  });

  it("shows the number in the input for NUMBER type", () => {
    renderWithTheme(
      <ValueSelect value={42} type={VARIABLE_TYPE.NUMBER} onChange={jest.fn()} />
    );
    expect(getInput()).toHaveValue("42");
  });

  it("shows 'true' in the input when value is the boolean true", () => {
    renderWithTheme(
      <ValueSelect value={true} type={VARIABLE_TYPE.BOOLEAN} onChange={jest.fn()} />
    );
    expect(getInput()).toHaveValue("true");
  });

  it("shows 'false' in the input when value is the boolean false", () => {
    renderWithTheme(
      <ValueSelect value={false} type={VARIABLE_TYPE.BOOLEAN} onChange={jest.fn()} />
    );
    expect(getInput()).toHaveValue("false");
  });

  it("shows comma-joined string in input when value is a LIST array", () => {
    renderWithTheme(
      <ValueSelect
        value={["sword", "shield"]}
        type={VARIABLE_TYPE.LIST}
        onChange={jest.fn()}
      />
    );
    expect(getInput()).toHaveValue("sword, shield");
  });

  it("shows 'Select operator' placeholder when disabled", () => {
    renderWithTheme(
      <ValueSelect value="" onChange={jest.fn()} disabled />
    );
    expect(getInput()).toHaveAttribute("placeholder", "Select operator");
  });
});

describe("ValueSelect — dropdown options", () => {
  it("shows matching variables in the dropdown", async () => {
    const user = userEvent.setup();
    renderWithTheme(
      <ValueSelect
        value=""
        type={VARIABLE_TYPE.TEXT}
        variables={[textVar]}
        onChange={jest.fn()}
      />
    );
    const listbox = await openDropdown(user);
    expect(within(listbox).getByText(textVar.name)).toBeInTheDocument();
  });

  it("does not show variables of a different type in the dropdown", async () => {
    const user = userEvent.setup();
    renderWithTheme(
      <ValueSelect
        value=""
        type={VARIABLE_TYPE.TEXT}
        variables={[textVar, numberVar]}
        onChange={jest.fn()}
      />
    );
    const listbox = await openDropdown(user);
    expect(within(listbox).getByText(textVar.name)).toBeInTheDocument();
    expect(within(listbox).queryByText(numberVar.name)).not.toBeInTheDocument();
  });

  it("shows 'true' and 'false' options for BOOLEAN type", async () => {
    const user = userEvent.setup();
    renderWithTheme(
      <ValueSelect value="" type={VARIABLE_TYPE.BOOLEAN} onChange={jest.fn()} />
    );
    const listbox = await openDropdown(user);
    expect(within(listbox).getByText("true")).toBeInTheDocument();
    expect(within(listbox).getByText("false")).toBeInTheDocument();
  });

  it("shows BOOLEAN variables alongside true/false options", async () => {
    const user = userEvent.setup();
    renderWithTheme(
      <ValueSelect
        value=""
        type={VARIABLE_TYPE.BOOLEAN}
        variables={[boolVar]}
        onChange={jest.fn()}
      />
    );
    const listbox = await openDropdown(user);
    expect(within(listbox).getByText("true")).toBeInTheDocument();
    expect(within(listbox).getByText("false")).toBeInTheDocument();
    expect(within(listbox).getByText(boolVar.name)).toBeInTheDocument();
  });

  it("shows magic variables of the matching type", async () => {
    const user = userEvent.setup();
    renderWithTheme(
      <ValueSelect
        value=""
        type={VARIABLE_TYPE.TEXT}
        variables={[magicVar]}
        onChange={jest.fn()}
      />
    );
    const listbox = await openDropdown(user);
    expect(within(listbox).getByText(magicVar.name)).toBeInTheDocument();
  });
});

describe("ValueSelect — free-text input", () => {
  it("calls onChange with typed text for TEXT type", async () => {
    const user = userEvent.setup();
    const handleChange = jest.fn();
    renderWithTheme(
      <ValueSelect value="" type={VARIABLE_TYPE.TEXT} onChange={handleChange} />
    );
    await user.type(getInput(), "hello");
    expect(handleChange).toHaveBeenLastCalledWith("hello");
  });

  it("calls onChange with a string array for LIST type", async () => {
    const user = userEvent.setup();
    const handleChange = jest.fn();
    renderWithTheme(
      <ValueSelect value={[]} type={VARIABLE_TYPE.LIST} onChange={handleChange} />
    );
    await user.type(getInput(), "a, b, c");
    expect(handleChange).toHaveBeenLastCalledWith(["a", "b", "c"]);
  });

  it("calls onChange with boolean true when 'true' is typed for BOOLEAN type", async () => {
    const user = userEvent.setup();
    const handleChange = jest.fn();
    renderWithTheme(
      <ValueSelect value="" type={VARIABLE_TYPE.BOOLEAN} onChange={handleChange} />
    );
    await user.type(getInput(), "true");
    expect(handleChange).toHaveBeenLastCalledWith(true);
  });

  it("calls onChange with boolean false when 'false' is typed for BOOLEAN type", async () => {
    const user = userEvent.setup();
    const handleChange = jest.fn();
    renderWithTheme(
      <ValueSelect value="" type={VARIABLE_TYPE.BOOLEAN} onChange={handleChange} />
    );
    await user.type(getInput(), "false");
    expect(handleChange).toHaveBeenLastCalledWith(false);
  });
});

describe("ValueSelect — variable selection", () => {
  it("calls onChange with {{id}} when a variable is selected", async () => {
    const user = userEvent.setup();
    const handleChange = jest.fn();
    renderWithTheme(
      <ValueSelect
        value=""
        type={VARIABLE_TYPE.TEXT}
        variables={[textVar]}
        onChange={handleChange}
      />
    );
    const listbox = await openDropdown(user);
    await user.click(within(listbox).getByText(textVar.name));
    expect(handleChange).toHaveBeenCalledWith(`{{${textVar.id}}}`);
  });

  it("does not overwrite the variable ref with the display name after selection", async () => {
    // Regression: onInputChange (reason='reset') used to fire after onChange and
    // call handleChange with the variable's name, overwriting the {{id}} ref.
    const user = userEvent.setup();
    const handleChange = jest.fn();
    renderWithTheme(
      <ValueSelect
        value=""
        type={VARIABLE_TYPE.TEXT}
        variables={[textVar]}
        onChange={handleChange}
      />
    );
    const listbox = await openDropdown(user);
    await user.click(within(listbox).getByText(textVar.name));

    const variableRefCalls = handleChange.mock.calls.filter(
      ([v]) => v === `{{${textVar.id}}}`
    );
    const nameCalls = handleChange.mock.calls.filter(
      ([v]) => v === textVar.name
    );
    expect(variableRefCalls.length).toBeGreaterThan(0);
    expect(nameCalls.length).toBe(0);
  });

  it("calls onChange with {{id}} when a boolean variable is selected", async () => {
    const user = userEvent.setup();
    const handleChange = jest.fn();
    renderWithTheme(
      <ValueSelect
        value=""
        type={VARIABLE_TYPE.BOOLEAN}
        variables={[boolVar]}
        onChange={handleChange}
      />
    );
    const listbox = await openDropdown(user);
    await user.click(within(listbox).getByText(boolVar.name));
    expect(handleChange).toHaveBeenCalledWith(`{{${boolVar.id}}}`);
  });

  it("offers a random expression for NUMBER type and stores it as typed", async () => {
    const user = userEvent.setup();
    const handleChange = jest.fn();
    renderWithTheme(
      <ValueSelect value="" type={VARIABLE_TYPE.NUMBER} onChange={handleChange} />
    );
    const listbox = await openDropdown(user);
    await user.click(within(listbox).getByText("random(1, 6)"));
    expect(handleChange).toHaveBeenCalledWith("random(1, 6)");
  });

  it("calls onChange with true (boolean) when 'true' option is selected", async () => {
    const user = userEvent.setup();
    const handleChange = jest.fn();
    renderWithTheme(
      <ValueSelect value="" type={VARIABLE_TYPE.BOOLEAN} onChange={handleChange} />
    );
    const listbox = await openDropdown(user);
    await user.click(within(listbox).getByText("true"));
    expect(handleChange).toHaveBeenCalledWith(true);
  });
});

describe("ValueSelect — validation", () => {
  it("shows no error for a valid NUMBER string value", () => {
    renderWithTheme(
      <ValueSelect value="42" type={VARIABLE_TYPE.NUMBER} onChange={jest.fn()} />
    );
    expect(getInput()).not.toHaveAttribute("aria-invalid", "true");
  });

  it("shows no error for a NUMBER expression", () => {
    renderWithTheme(
      <ValueSelect value="{{num-1}} * 2 + random(1, 6)" type={VARIABLE_TYPE.NUMBER} onChange={jest.fn()} />
    );
    expect(getInput()).not.toHaveAttribute("aria-invalid", "true");
  });

  it("shows an error for a NUMBER expression that doesn't parse", () => {
    renderWithTheme(
      <ValueSelect value="{{num-1}} *" type={VARIABLE_TYPE.NUMBER} onChange={jest.fn()} />
    );
    expect(getInput()).toHaveAttribute("aria-invalid", "true");
  });

  it("shows no error for a NUMBER expression calling a script function", () => {
    renderWithTheme(
      <ValueSelect value="roll(2, 3) + 1" type={VARIABLE_TYPE.NUMBER} functions={["roll"]} onChange={jest.fn()} />
    );
    expect(getInput()).not.toHaveAttribute("aria-invalid", "true");
  });

  it("shows an error for a NUMBER expression calling a function the script doesn't define", () => {
    renderWithTheme(
      <ValueSelect value="roll(2, 3)" type={VARIABLE_TYPE.NUMBER} functions={["heal"]} onChange={jest.fn()} />
    );
    expect(getInput()).toHaveAttribute("aria-invalid", "true");
  });

  it("shows an error when NUMBER value is non-numeric text", () => {
    renderWithTheme(
      <ValueSelect value="abc" type={VARIABLE_TYPE.NUMBER} onChange={jest.fn()} />
    );
    expect(getInput()).toHaveAttribute("aria-invalid", "true");
  });

  it("shows no error for NUMBER when value is a variable ref", () => {
    renderWithTheme(
      <ValueSelect
        value={`{{${numberVar.id}}}`}
        type={VARIABLE_TYPE.NUMBER}
        variables={[numberVar]}
        onChange={jest.fn()}
      />
    );
    expect(getInput()).not.toHaveAttribute("aria-invalid", "true");
  });

  it("shows no error for empty NUMBER value", () => {
    renderWithTheme(
      <ValueSelect value="" type={VARIABLE_TYPE.NUMBER} onChange={jest.fn()} />
    );
    expect(getInput()).not.toHaveAttribute("aria-invalid", "true");
  });

  it("shows an error for BOOLEAN value that is not true/false", () => {
    renderWithTheme(
      <ValueSelect value="maybe" type={VARIABLE_TYPE.BOOLEAN} onChange={jest.fn()} />
    );
    expect(getInput()).toHaveAttribute("aria-invalid", "true");
  });

  it("shows no error for BOOLEAN value of 'true'", () => {
    renderWithTheme(
      <ValueSelect value="true" type={VARIABLE_TYPE.BOOLEAN} onChange={jest.fn()} />
    );
    expect(getInput()).not.toHaveAttribute("aria-invalid", "true");
  });

  it("shows no error for BOOLEAN value of boolean true", () => {
    renderWithTheme(
      <ValueSelect value={true} type={VARIABLE_TYPE.BOOLEAN} onChange={jest.fn()} />
    );
    expect(getInput()).not.toHaveAttribute("aria-invalid", "true");
  });

  it("shows no error for BOOLEAN when value is a variable ref", () => {
    renderWithTheme(
      <ValueSelect
        value={`{{${boolVar.id}}}`}
        type={VARIABLE_TYPE.BOOLEAN}
        variables={[boolVar]}
        onChange={jest.fn()}
      />
    );
    expect(getInput()).not.toHaveAttribute("aria-invalid", "true");
  });

  it("shows no error for TEXT type regardless of content", () => {
    renderWithTheme(
      <ValueSelect value="anything goes" type={VARIABLE_TYPE.TEXT} onChange={jest.fn()} />
    );
    expect(getInput()).not.toHaveAttribute("aria-invalid", "true");
  });
});
