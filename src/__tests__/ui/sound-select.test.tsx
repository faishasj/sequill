/**
 * @jest-environment jsdom
 */
import React from "react";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SoundSelect } from "@ui";
import { sound } from "../fixtures/storyBuilder";
import { renderWithTheme } from "../helpers/renderWithTheme";

const setup = (value: string, sounds = [sound("bell"), sound("rain")]) => {
  const onChange = jest.fn();
  const onAdd = jest.fn();
  renderWithTheme(<SoundSelect sounds={sounds} value={value} onChange={onChange} onAdd={onAdd} />);
  return { onChange, onAdd, select: screen.getByRole("combobox", { name: "Sound" }) };
};

describe("SoundSelect", () => {
  it("shows the chosen sound and changes to another", async () => {
    const { onChange, onAdd, select } = setup("bell");
    expect(select).toHaveTextContent("bell");
    await userEvent.click(select);
    await userEvent.click(screen.getByRole("option", { name: "rain" }));
    expect(onChange).toHaveBeenCalledWith("rain");
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("shows the placeholder as an error for a deleted sound", () => {
    const { select } = setup("deleted");
    expect(select).toHaveTextContent("Sound");
    expect(select.parentElement).toHaveClass("Mui-error");
  });

  it("adds a sound, even when the story has none", async () => {
    const { onChange, onAdd, select } = setup("", []);
    await userEvent.click(select);
    expect(screen.getAllByRole("option")).toHaveLength(1);
    await userEvent.click(screen.getByRole("option", { name: "Add sound…" }));
    expect(onAdd).toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("SoundSelect with All music", () => {
  it("lists it above the sounds, without Add sound", async () => {
    const onPickAll = jest.fn();
    renderWithTheme(<SoundSelect sounds={[sound("rain")]} value="" onChange={jest.fn()} onPickAll={onPickAll} isAll />);
    const select = screen.getByRole("combobox", { name: "Sound" });
    expect(select).toHaveTextContent("All music");
    expect(select.parentElement).not.toHaveClass("Mui-error");
    await userEvent.click(select);
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["All music", "", "rain"]);
  });

  it("picks all music", async () => {
    const onPickAll = jest.fn();
    const onChange = jest.fn();
    renderWithTheme(<SoundSelect sounds={[sound("rain")]} value="rain" onChange={onChange} onPickAll={onPickAll} />);
    await userEvent.click(screen.getByRole("combobox", { name: "Sound" }));
    await userEvent.click(screen.getByRole("option", { name: "All music" }));
    expect(onPickAll).toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });
});
