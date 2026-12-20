import {
  ButtonResponseVariable,
  LastNodeVariable,
  LastResponseVariable,
  NextNodeVariable,
  ResponseVariable,
  Variable,
  VARIABLE_TYPE,
} from "@models";
import { getVariableLabel } from "@utils";

describe("getVariableLabel", () => {
  it("shows a user variable's name", () => {
    const variable: Variable = { id: "v1", name: "hasKey", type: VARIABLE_TYPE.BOOLEAN, initialValue: false };
    expect(getVariableLabel(variable)).toBe("hasKey");
  });

  it("shows a magic variable's label instead of its prose identifier", () => {
    expect(getVariableLabel(LastResponseVariable)).toBe("last response");
    expect(getVariableLabel(LastNodeVariable)).toBe("last node");
    expect(getVariableLabel(NextNodeVariable)).toBe("next node");
  });

  it("labels both response variants the same", () => {
    expect(getVariableLabel(ResponseVariable)).toBe("response");
    expect(getVariableLabel(ButtonResponseVariable)).toBe("response");
  });

  it("gives every magic variable a label", () => {
    [ResponseVariable, ButtonResponseVariable, LastResponseVariable, LastNodeVariable, NextNodeVariable].forEach(
      (v) => expect(v.label).toBeTruthy(),
    );
  });
});
