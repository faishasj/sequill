import {
  ButtonResponseVariable,
  LastNodeVariable,
  LastResponseVariable,
  NextNodeVariable,
  PATH_TYPE,
  ResponseVariable,
  ThisNodeVariable,
  TurnsVariable,
  Variable,
  VARIABLE_TYPE,
  VisitsVariable,
} from "@models";
import { getActionVariables } from "@utils";

const variables: Variable[] = [
  { id: "v-key", name: "hasKey", type: VARIABLE_TYPE.BOOLEAN, initialValue: false },
];

describe("getActionVariables", () => {
  it("offers the last response, last node, this node and the counters on enter", () => {
    expect(getActionVariables("enter", PATH_TYPE.TEXT, variables)).toEqual([
      LastResponseVariable,
      LastNodeVariable,
      ThisNodeVariable,
      VisitsVariable,
      TurnsVariable,
      ...variables,
    ]);
  });

  it("reads this node from the next node's slot, which the engine sets before On enter", () => {
    expect(ThisNodeVariable).toMatchObject({ id: NextNodeVariable.id, name: NextNodeVariable.name, label: "this node" });
  });

  it("offers this node's response, the next node and the counters on exit", () => {
    expect(getActionVariables("exit", PATH_TYPE.TEXT, variables)).toEqual([
      ResponseVariable,
      NextNodeVariable,
      VisitsVariable,
      TurnsVariable,
      ...variables,
    ]);
  });

  it("offers a choice node's button-typed response on exit", () => {
    expect(getActionVariables("exit", PATH_TYPE.BUTTON, variables)[0]).toBe(ButtonResponseVariable);
  });

  it("offers the text-typed last response on enter, even after a choice node", () => {
    expect(getActionVariables("enter", PATH_TYPE.BUTTON, variables)[0]).toBe(LastResponseVariable);
  });
});
