import {
  getComparatorRightHandType,
  getActionRightHandType,
} from "../../utils/getRightHandType";
import { ACTION, COMPARATOR, VARIABLE_TYPE } from "@models";

describe("getComparatorRightHandType", () => {
  it("returns null when leftHandType is missing", () => {
    expect(getComparatorRightHandType(null as any, COMPARATOR.EQUAL_TO)).toBeNull();
  });

  it("returns null when comparator is missing", () => {
    expect(getComparatorRightHandType(VARIABLE_TYPE.TEXT, null as any)).toBeNull();
  });

  it("returns null when comparator is not valid for the variable type", () => {
    expect(
      getComparatorRightHandType(VARIABLE_TYPE.TEXT, COMPARATOR.GREATER_THAN)
    ).toBeNull();
  });

  it("returns TEXT for TEXT EQUAL_TO", () => {
    expect(
      getComparatorRightHandType(VARIABLE_TYPE.TEXT, COMPARATOR.EQUAL_TO)
    ).toBe(VARIABLE_TYPE.TEXT);
  });

  it("returns TEXT for TEXT CONTAINS", () => {
    expect(
      getComparatorRightHandType(VARIABLE_TYPE.TEXT, COMPARATOR.CONTAINS)
    ).toBe(VARIABLE_TYPE.TEXT);
  });

  it("returns NUMBER for NUMBER GREATER_THAN", () => {
    expect(
      getComparatorRightHandType(VARIABLE_TYPE.NUMBER, COMPARATOR.GREATER_THAN)
    ).toBe(VARIABLE_TYPE.NUMBER);
  });

  it("returns BOOLEAN for BOOLEAN EQUAL_TO", () => {
    expect(
      getComparatorRightHandType(VARIABLE_TYPE.BOOLEAN, COMPARATOR.EQUAL_TO)
    ).toBe(VARIABLE_TYPE.BOOLEAN);
  });

  it("returns TEXT (not LIST) for LIST CONTAINS", () => {
    expect(
      getComparatorRightHandType(VARIABLE_TYPE.LIST, COMPARATOR.CONTAINS)
    ).toBe(VARIABLE_TYPE.TEXT);
  });

  it("returns TEXT (not LIST) for LIST NOT_CONTAINS", () => {
    expect(
      getComparatorRightHandType(VARIABLE_TYPE.LIST, COMPARATOR.NOT_CONTAINS)
    ).toBe(VARIABLE_TYPE.TEXT);
  });

  it("returns LIST for LIST EQUAL_TO", () => {
    expect(
      getComparatorRightHandType(VARIABLE_TYPE.LIST, COMPARATOR.EQUAL_TO)
    ).toBe(VARIABLE_TYPE.LIST);
  });
});

describe("getActionRightHandType", () => {
  it("returns null when leftHandType is missing", () => {
    expect(getActionRightHandType(null as any, ACTION.SET)).toBeNull();
  });

  it("returns null when action is missing", () => {
    expect(getActionRightHandType(VARIABLE_TYPE.TEXT, null as any)).toBeNull();
  });

  it("returns null when action is not valid for the variable type", () => {
    expect(getActionRightHandType(VARIABLE_TYPE.TEXT, ACTION.ADD)).toBeNull();
  });

  it("takes Numbers for a random Number, a List for a random Text, and nothing to shuffle", () => {
    expect(getActionRightHandType(VARIABLE_TYPE.NUMBER, ACTION.RANDOM)).toBe(VARIABLE_TYPE.NUMBER);
    expect(getActionRightHandType(VARIABLE_TYPE.TEXT, ACTION.RANDOM)).toBe(VARIABLE_TYPE.LIST);
    expect(getActionRightHandType(VARIABLE_TYPE.LIST, ACTION.SHUFFLE)).toBeNull();
    expect(getActionRightHandType(VARIABLE_TYPE.MAP, ACTION.RANDOM, VARIABLE_TYPE.NUMBER)).toBe(VARIABLE_TYPE.NUMBER);
    expect(getActionRightHandType(VARIABLE_TYPE.BOOLEAN, ACTION.RANDOM)).toBeNull();
  });

  it("takes a function name to set by function, on every type and map entries", () => {
    for (const type of [VARIABLE_TYPE.TEXT, VARIABLE_TYPE.NUMBER, VARIABLE_TYPE.BOOLEAN, VARIABLE_TYPE.LIST])
      expect(getActionRightHandType(type, ACTION.CALL)).toBe("FUNCTION");
    expect(getActionRightHandType(VARIABLE_TYPE.MAP, ACTION.CALL, VARIABLE_TYPE.LIST)).toBe("FUNCTION");
  });

  it("returns TEXT for TEXT SET", () => {
    expect(getActionRightHandType(VARIABLE_TYPE.TEXT, ACTION.SET)).toBe(
      VARIABLE_TYPE.TEXT
    );
  });

  it("returns TEXT for TEXT APPEND", () => {
    expect(getActionRightHandType(VARIABLE_TYPE.TEXT, ACTION.APPEND)).toBe(
      VARIABLE_TYPE.TEXT
    );
  });

  it("returns NUMBER for NUMBER ADD", () => {
    expect(getActionRightHandType(VARIABLE_TYPE.NUMBER, ACTION.ADD)).toBe(
      VARIABLE_TYPE.NUMBER
    );
  });

  it("returns BOOLEAN for BOOLEAN NOT", () => {
    expect(getActionRightHandType(VARIABLE_TYPE.BOOLEAN, ACTION.NOT)).toBe(
      VARIABLE_TYPE.BOOLEAN
    );
  });

  it("returns TEXT (not LIST) for LIST APPEND", () => {
    expect(getActionRightHandType(VARIABLE_TYPE.LIST, ACTION.APPEND)).toBe(
      VARIABLE_TYPE.TEXT
    );
  });

  it("returns TEXT (not LIST) for LIST REMOVE", () => {
    expect(getActionRightHandType(VARIABLE_TYPE.LIST, ACTION.REMOVE)).toBe(
      VARIABLE_TYPE.TEXT
    );
  });

  it("returns LIST for LIST SET", () => {
    expect(getActionRightHandType(VARIABLE_TYPE.LIST, ACTION.SET)).toBe(
      VARIABLE_TYPE.LIST
    );
  });
});

describe("map entries", () => {
  it("take their value type's right-hand types", () => {
    expect(getComparatorRightHandType(VARIABLE_TYPE.MAP, COMPARATOR.GEQ_TO, VARIABLE_TYPE.NUMBER)).toBe(
      VARIABLE_TYPE.NUMBER,
    );
    expect(getComparatorRightHandType(VARIABLE_TYPE.MAP, COMPARATOR.CONTAINS, VARIABLE_TYPE.LIST)).toBe(
      VARIABLE_TYPE.TEXT,
    );
    expect(getActionRightHandType(VARIABLE_TYPE.MAP, ACTION.APPEND, VARIABLE_TYPE.LIST)).toBe(VARIABLE_TYPE.TEXT);
    expect(getActionRightHandType(VARIABLE_TYPE.MAP, ACTION.SET, VARIABLE_TYPE.BOOLEAN)).toBe(VARIABLE_TYPE.BOOLEAN);
  });

  it("have no value field for exists, missing or unset", () => {
    expect(getComparatorRightHandType(VARIABLE_TYPE.MAP, COMPARATOR.EXISTS, VARIABLE_TYPE.TEXT)).toBeNull();
    expect(getComparatorRightHandType(VARIABLE_TYPE.MAP, COMPARATOR.NOT_EXISTS, VARIABLE_TYPE.TEXT)).toBeNull();
    expect(getActionRightHandType(VARIABLE_TYPE.MAP, ACTION.UNSET, VARIABLE_TYPE.TEXT)).toBeNull();
  });

  it("reject operators their value type lacks", () => {
    expect(getComparatorRightHandType(VARIABLE_TYPE.MAP, COMPARATOR.GEQ_TO, VARIABLE_TYPE.TEXT)).toBeNull();
    expect(getActionRightHandType(VARIABLE_TYPE.MAP, ACTION.ADD, VARIABLE_TYPE.TEXT)).toBeNull();
  });
});
