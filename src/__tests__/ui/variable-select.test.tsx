/**
 * @jest-environment jsdom
 */
import React from "react";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ACTION, ResponseVariable, SoundActions } from "@models";
import { VariableSelect } from "@ui";
import { numberVariable, textVariable } from "../fixtures/storyBuilder";
import { renderWithTheme } from "../helpers/renderWithTheme";

const variables = [textVariable("name"), numberVariable("gold")];

const setup = (props: Partial<React.ComponentProps<typeof VariableSelect>> = {}) => {
  const onChange = jest.fn();
  renderWithTheme(<VariableSelect variables={variables} value="" onChange={onChange} {...props} />);
  return { onChange, select: screen.getByRole("combobox") };
};

const options = async () => {
  await userEvent.click(screen.getByRole("combobox"));
  const list = await screen.findByRole("listbox");
  return within(list)
    .getAllByRole("option")
    .map((option) => option.dataset.value)
    .filter((value) => value !== undefined);
};

const pick = async (name: string) => userEvent.click(screen.getByRole("option", { name }));

describe("VariableSelect", () => {
  it("shows the chosen variable and changes to another", async () => {
    const { onChange, select } = setup({ value: "name" });
    expect(select).toHaveTextContent("name");
    expect(await options()).toEqual(["", "name", "gold"]);
    await pick("gold");
    expect(onChange).toHaveBeenCalledWith("gold");
  });

  it("shows the placeholder until one is chosen", () => {
    expect(setup({ value: "" }).select).toHaveTextContent("Variable");
  });

  it("offers a function in place of a variable", async () => {
    const onPickFunction = jest.fn();
    const { onChange } = setup({ onPickFunction });
    expect(await options()).toHaveLength(4);
    await pick("ƒ Function");
    expect(onPickFunction).toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("shows a function as chosen", () => {
    expect(setup({ isFunction: true, onPickFunction: jest.fn() }).select).toHaveTextContent("ƒ Function");
  });

  it("offers a link beside the response", async () => {
    const onPickLink = jest.fn();
    const { onChange } = setup({ variables: [ResponseVariable, ...variables], onPickLink });
    await options();
    await userEvent.click(screen.getAllByRole("option")[2]);
    expect(onPickLink).toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("VariableSelect with sound actions", () => {
  it("lists the sound actions above the variables", async () => {
    const { select } = setup({ onPickSoundAction: jest.fn() });
    expect(select).toHaveTextContent("Variable or sound");
    expect(await options()).toEqual([...SoundActions, "name", "gold"]);
    expect(screen.getByText("Sounds")).toBeInTheDocument();
    expect(screen.getByText("Variables")).toBeInTheDocument();
  });

  it("leaves out the Variables heading when there are none", async () => {
    setup({ onPickSoundAction: jest.fn(), variables: [] });
    expect(await options()).toEqual(SoundActions);
    expect(screen.queryByText("Variables")).not.toBeInTheDocument();
  });

  it("picks a sound action or a variable", async () => {
    const onPickSoundAction = jest.fn();
    const { onChange } = setup({ onPickSoundAction });
    await options();
    await pick("Stop music");
    expect(onPickSoundAction).toHaveBeenCalledWith(ACTION.STOP_MUSIC);
    expect(onChange).not.toHaveBeenCalled();
    await options();
    await pick("name");
    expect(onChange).toHaveBeenCalledWith("name");
  });

  it("shows the chosen sound action", () => {
    const { select } = setup({ onPickSoundAction: jest.fn(), soundAction: ACTION.PLAY_MUSIC });
    expect(select).toHaveTextContent("Play music");
  });
});
