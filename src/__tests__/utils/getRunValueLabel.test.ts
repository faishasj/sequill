import { LastNodeVariable, NextNodeVariable, Variable, VARIABLE_TYPE, VisitsVariable } from "@models";
import { getRunValueLabel } from "@utils";

const nodeLabels = { n1: "Cave", n2: "Lighthouse" };

const variable = (type: VARIABLE_TYPE, extra: Partial<Variable> = {}): Variable => ({
  id: "v1",
  name: "v",
  type,
  initialValue: "",
  ...extra,
});

describe("getRunValueLabel", () => {
  it("shows last node and next node by the node's label, unquoted", () => {
    expect(getRunValueLabel(LastNodeVariable, "n1", nodeLabels)).toBe("Cave");
    expect(getRunValueLabel(NextNodeVariable, "n2", nodeLabels)).toBe("Lighthouse");
  });

  it("shows nothing before the run has a node", () => {
    expect(getRunValueLabel(LastNodeVariable, "", nodeLabels)).toBe("");
  });

  it("falls back to the id of a node no longer in the story", () => {
    expect(getRunValueLabel(NextNodeVariable, "gone", nodeLabels)).toBe("gone");
  });

  it("doesn't read an id that names an object property as a label", () => {
    expect(getRunValueLabel(NextNodeVariable, "toString", nodeLabels)).toBe("toString");
  });

  it("lists visits by node label, falling back to the id", () => {
    expect(getRunValueLabel(VisitsVariable, { n1: 2, gone: 1 }, nodeLabels)).toBe("Cave: 2, gone: 1");
  });

  it("quotes Text and shows its line breaks as ↵", () => {
    expect(getRunValueLabel(variable(VARIABLE_TYPE.TEXT), "a\nb", nodeLabels)).toBe('"a↵b"');
    expect(getRunValueLabel(variable(VARIABLE_TYPE.TEXT), "", nodeLabels)).toBe('""');
  });

  it("shows Numbers, Booleans and Lists as written", () => {
    expect(getRunValueLabel(variable(VARIABLE_TYPE.NUMBER), 7, nodeLabels)).toBe("7");
    expect(getRunValueLabel(variable(VARIABLE_TYPE.BOOLEAN), false, nodeLabels)).toBe("false");
    expect(getRunValueLabel(variable(VARIABLE_TYPE.LIST), ["rope", "bread"], nodeLabels)).toBe("[rope, bread]");
  });

  it("shows a map's entries without reading its keys as nodes", () => {
    const map = variable(VARIABLE_TYPE.MAP, { valueType: VARIABLE_TYPE.NUMBER });
    expect(getRunValueLabel(map, { n1: 3 }, nodeLabels)).toBe("n1: 3");
  });
});
