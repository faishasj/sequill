import { VARIABLE_TYPE } from "@models";
import { isSameVariableType } from "@utils";
import { mapVariable, numberVariable, textVariable } from "../fixtures/storyBuilder";

describe("isSameVariableType", () => {
  it("compares the types of two variables", () => {
    expect(isSameVariableType(numberVariable("gold"), numberVariable("silver"))).toBe(true);
    expect(isSameVariableType(numberVariable("gold"), textVariable("name"))).toBe(false);
  });

  it("compares the entry types of two maps", () => {
    const scores = mapVariable("scores", VARIABLE_TYPE.NUMBER);
    expect(isSameVariableType(scores, mapVariable("prices", VARIABLE_TYPE.NUMBER))).toBe(true);
    expect(isSameVariableType(scores, mapVariable("titles", VARIABLE_TYPE.TEXT))).toBe(false);
    expect(isSameVariableType(scores, numberVariable("gold"))).toBe(false);
  });

  it("is false when either is missing", () => {
    expect(isSameVariableType(undefined, numberVariable("gold"))).toBe(false);
    expect(isSameVariableType(undefined, undefined)).toBe(false);
  });
});
