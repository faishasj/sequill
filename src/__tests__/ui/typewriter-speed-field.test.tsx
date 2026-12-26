/**
 * @jest-environment jsdom
 */
import React, { useState } from "react";
import { fireEvent, screen } from "@testing-library/react";
import { TypewriterSpeedField } from "@ui";
import { renderWithTheme } from "../helpers/renderWithTheme";

describe("TypewriterSpeedField", () => {
  const setup = (initial?: number) => {
    const onChange = jest.fn();
    const Field: React.FC = () => {
      const [value, setValue] = useState(initial);
      return (
        <TypewriterSpeedField
          value={value}
          onChange={(next) => {
            onChange(next);
            setValue(next);
          }}
        />
      );
    };
    renderWithTheme(<Field />);
    return { onChange, input: screen.getByLabelText("Speed") as HTMLInputElement };
  };

  it("shows the default speed while blank", () => {
    const { input } = setup();
    expect(input.value).toBe("");
    expect(input.placeholder).toBe("190");
  });

  it.each([
    ["45", 45],
    ["0", 1],
    ["9999", 1000],
    ["12.6", 13],
  ])("reads %s as %i", (typed, expected) => {
    const { input, onChange } = setup();
    fireEvent.change(input, { target: { value: typed } });
    expect(onChange).toHaveBeenCalledWith(expected);
    expect(input.value).toBe(String(expected));
  });

  it("goes back to the default when cleared", () => {
    const { input, onChange } = setup(45);
    fireEvent.change(input, { target: { value: "" } });
    expect(onChange).toHaveBeenCalledWith(undefined);
  });
});
