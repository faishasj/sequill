/**
 * @jest-environment jsdom
 */
import React from "react";
import { fireEvent, screen } from "@testing-library/react";
import { PercentField } from "@ui";
import { renderWithTheme } from "../helpers/renderWithTheme";

describe("PercentField", () => {
  it.each([
    [undefined, "ArrowUp", 30],
    [undefined, "ArrowDown", 20],
    [52, "ArrowUp", 55],
    [3, "ArrowDown", 0],
    [98, "ArrowUp", 100],
  ])("steps from %p with %s to %i", (value, key, expected) => {
    const onChange = jest.fn();
    renderWithTheme(<PercentField id="similarity" value={value} placeholder={25} onChange={onChange} />);
    fireEvent.keyDown(screen.getByRole("spinbutton"), { key });
    expect(onChange).toHaveBeenCalledWith(expected);
  });
});
