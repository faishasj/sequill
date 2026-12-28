import {
  newNode,
  newDefaultNode,
  DEFAULT_NEW_NODE,
  newExitNode,
  newForkNode,
  newPath,
  newAction,
  newCondition,
  newChoiceCondition,
  newPortalRefNode,
  createVariable,
  newComment,
  getCommentColor,
  COMMENT_COLOR,
  NEW_COMMENT_SIZE,
  NEW_NODE_SIZE,
  PATH_TYPE,
  VARIABLE_TYPE,
  ACTION,
  COMPARATOR,
  CONNECTIVE,
  getActions,
  getComparators,
} from "@models";

describe("newNode", () => {
  it("creates a node with default pathType TEXT", () => {
    const node = newNode();
    expect(node.data.pathType).toBe(PATH_TYPE.TEXT);
  });

  it("creates a node with the provided pathType", () => {
    const node = newNode(PATH_TYPE.BUTTON);
    expect(node.data.pathType).toBe(PATH_TYPE.BUTTON);
  });

  it("creates a node with a non-empty id", () => {
    const node = newNode();
    expect(node.id).toBeTruthy();
    expect(typeof node.id).toBe("string");
  });

  it("generates unique ids for each node", () => {
    const a = newNode();
    const b = newNode();
    expect(a.id).not.toBe(b.id);
  });

  it("creates a node with default content", () => {
    const node = newNode();
    expect(node.data.content).toBeDefined();
    expect(node.data.content.children).toHaveLength(1);
  });

  it("creates a node with isEndNode defaulting to false", () => {
    const node = newNode();
    expect(node.data.isEndNode).toBe(false);
  });

  it("creates a node with position {x:0, y:0}", () => {
    const node = newNode();
    expect(node.position).toEqual({ x: 0, y: 0 });
  });
});

describe("newDefaultNode", () => {
  it("matches newNode with the default settings", () => {
    const node = newDefaultNode(DEFAULT_NEW_NODE);
    const { id: _id, ...rest } = node;
    const { id: _plainId, ...plain } = newNode();
    expect(rest).toEqual(plain);
    expect(node.data.pathOptions).toBeUndefined();
  });

  it("takes the path type and size from the settings", () => {
    const node = newDefaultNode({ ...DEFAULT_NEW_NODE, pathType: PATH_TYPE.AUTO, width: 260, height: 140 });
    expect(node.data.pathType).toBe(PATH_TYPE.AUTO);
    expect(node.width).toBe(260);
    expect(node.height).toBe(140);
  });

  it("stores only the reply matching options that are on", () => {
    expect(newDefaultNode({ ...DEFAULT_NEW_NODE, ignorePunctuation: true }).data.pathOptions).toEqual({
      ignorePunctuation: true,
    });
    expect(
      newDefaultNode({ ...DEFAULT_NEW_NODE, ignoreCapitalisation: true, ignorePunctuation: true }).data
        .pathOptions,
    ).toEqual({ ignoreCapitalisation: true, ignorePunctuation: true });
  });

  it("gives each node its own id", () => {
    expect(newDefaultNode(DEFAULT_NEW_NODE).id).not.toBe(newDefaultNode(DEFAULT_NEW_NODE).id);
  });
});

describe("newForkNode", () => {
  it("creates a node with isForkNode set to true", () => {
    const node = newForkNode();
    expect(node.data.isForkNode).toBe(true);
  });

  it("creates a node with pathType CONDITION", () => {
    const node = newForkNode();
    expect(node.data.pathType).toBe(PATH_TYPE.CONDITION);
  });

  it("creates a node with isEndNode defaulting to false", () => {
    const node = newForkNode();
    expect(node.data.isEndNode).toBe(false);
  });

  it("creates a node with no content", () => {
    const node = newForkNode();
    expect(node.data.content).toBeUndefined();
  });

  it("creates a node with a non-empty id", () => {
    const node = newForkNode();
    expect(node.id).toBeTruthy();
    expect(typeof node.id).toBe("string");
  });

  it("generates unique ids for each fork node", () => {
    const a = newForkNode();
    const b = newForkNode();
    expect(a.id).not.toBe(b.id);
  });

  it("creates a node with position {x:0, y:0}", () => {
    const node = newForkNode();
    expect(node.position).toEqual({ x: 0, y: 0 });
  });

  it("stores a width but no height, which the canvas derives", () => {
    const node = newForkNode();
    expect(node.width).toBe(NEW_NODE_SIZE.width);
    expect(node.height).toBeUndefined();
  });
});

describe("newExitNode", () => {
  it("creates a portal exit with no content", () => {
    const { data, height } = newExitNode();
    expect(data).toEqual({ ...newForkNode().data, isPortalExit: true });
    expect(height).toBeUndefined();
  });
});

describe("newPortalRefNode", () => {
  it("creates a node with isPortalRef set to true", () => {
    const node = newPortalRefNode("portal-1");
    expect(node.data.isPortalRef).toBe(true);
  });

  it("sets portalId to the provided value", () => {
    const node = newPortalRefNode("my-portal");
    expect(node.data.portalId).toBe("my-portal");
  });

  it("creates a node with a non-empty id", () => {
    const node = newPortalRefNode("portal-1");
    expect(node.id).toBeTruthy();
    expect(typeof node.id).toBe("string");
  });

  it("generates unique ids across calls", () => {
    const a = newPortalRefNode("portal-1");
    const b = newPortalRefNode("portal-1");
    expect(a.id).not.toBe(b.id);
  });

  it("defaults pathType to TEXT", () => {
    const node = newPortalRefNode("portal-1");
    expect(node.data.pathType).toBe(PATH_TYPE.TEXT);
  });

  it("has isEndNode set to false", () => {
    const node = newPortalRefNode("portal-1");
    expect(node.data.isEndNode).toBe(false);
  });

  it("has non-empty default content", () => {
    const node = newPortalRefNode("portal-1");
    expect(node.data.content).toBeDefined();
    expect(node.data.content.children).toHaveLength(1);
  });

  it("creates a node with position {x:0, y:0}", () => {
    const node = newPortalRefNode("portal-1");
    expect(node.position).toEqual({ x: 0, y: 0 });
  });

  it("stores a width but no height, which the canvas derives", () => {
    const node = newPortalRefNode("portal-1");
    expect(node.width).toBe(NEW_NODE_SIZE.width);
    expect(node.height).toBeUndefined();
  });
});

describe("newPath", () => {
  it("creates a path with a non-empty id", () => {
    const path = newPath();
    expect(path.id).toBeTruthy();
  });

  it("creates unique ids for each path", () => {
    const a = newPath();
    const b = newPath();
    expect(a.id).not.toBe(b.id);
  });

  it("creates a path with empty conditions", () => {
    const path = newPath();
    expect(path.data.conditions).toEqual([]);
  });

  it("creates a path with empty source and target", () => {
    const path = newPath();
    expect(path.source).toBe("");
    expect(path.target).toBe("");
  });
});

describe("newAction", () => {
  it("sets the variable id from the provided variable", () => {
    const variable = createVariable(VARIABLE_TYPE.TEXT);
    variable.id = "var-123";
    const action = newAction(variable);
    expect(action.variable).toBe("var-123");
  });

  it("defaults to ACTION.SET", () => {
    const variable = createVariable(VARIABLE_TYPE.NUMBER);
    const action = newAction(variable);
    expect(action.action).toBe(ACTION.SET);
  });

  it("defaults value to empty string", () => {
    const variable = createVariable(VARIABLE_TYPE.TEXT);
    const action = newAction(variable);
    expect(action.value).toBe("");
  });

  it("gives an action on a map a blank key, and none otherwise", () => {
    expect(newAction(createVariable(VARIABLE_TYPE.MAP)).key).toBe("");
    expect(newAction(createVariable(VARIABLE_TYPE.TEXT))).not.toHaveProperty("key");
  });
});

describe("newCondition", () => {
  it("sets variable id from the provided variable", () => {
    const variable = createVariable(VARIABLE_TYPE.TEXT);
    variable.id = "v-abc";
    const condition = newCondition(variable);
    expect(condition.variable).toBe("v-abc");
  });

  it("defaults to COMPARATOR.EQUAL_TO", () => {
    const variable = createVariable(VARIABLE_TYPE.TEXT);
    const condition = newCondition(variable);
    expect(condition.comparator).toBe(COMPARATOR.EQUAL_TO);
  });

  it("defaults to CONNECTIVE.AND", () => {
    const variable = createVariable(VARIABLE_TYPE.TEXT);
    const condition = newCondition(variable);
    expect(condition.connective).toBe(CONNECTIVE.AND);
  });

  it("TEXT variable gets empty string value", () => {
    const variable = createVariable(VARIABLE_TYPE.TEXT);
    const condition = newCondition(variable);
    expect(condition.value).toBe("");
  });

  it("NUMBER variable gets 0 value", () => {
    const variable = createVariable(VARIABLE_TYPE.NUMBER);
    const condition = newCondition(variable);
    expect(condition.value).toBe(0);
  });

  it("BOOLEAN variable gets true value", () => {
    const variable = createVariable(VARIABLE_TYPE.BOOLEAN);
    const condition = newCondition(variable);
    expect(condition.value).toBe(true);
  });

  it("LIST variable gets empty array value", () => {
    const variable = createVariable(VARIABLE_TYPE.LIST);
    const condition = newCondition(variable);
    expect(condition.value).toEqual([]);
  });

  it("MAP variable gets a blank key and its entry type's value", () => {
    const variable = { ...createVariable(VARIABLE_TYPE.MAP), valueType: VARIABLE_TYPE.NUMBER as const };
    const condition = newCondition(variable);
    expect(condition).toMatchObject({ variable: variable.id, key: "", comparator: COMPARATOR.EQUAL_TO, value: 0 });
  });
});

describe("createVariable", () => {
  it("creates a TEXT variable with empty string initialValue", () => {
    const v = createVariable(VARIABLE_TYPE.TEXT);
    expect(v.type).toBe(VARIABLE_TYPE.TEXT);
    expect(v.initialValue).toBe("");
  });

  it("creates a NUMBER variable with 0 initialValue", () => {
    const v = createVariable(VARIABLE_TYPE.NUMBER);
    expect(v.type).toBe(VARIABLE_TYPE.NUMBER);
    expect(v.initialValue).toBe(0);
  });

  it("creates a BOOLEAN variable with false initialValue", () => {
    const v = createVariable(VARIABLE_TYPE.BOOLEAN);
    expect(v.type).toBe(VARIABLE_TYPE.BOOLEAN);
    expect(v.initialValue).toBe(false);
  });

  it("creates a LIST variable with empty array initialValue", () => {
    const v = createVariable(VARIABLE_TYPE.LIST);
    expect(v.type).toBe(VARIABLE_TYPE.LIST);
    expect(v.initialValue).toEqual([]);
  });

  it("creates a MAP of Text values with no entries", () => {
    const v = createVariable(VARIABLE_TYPE.MAP);
    expect(v).toMatchObject({ type: VARIABLE_TYPE.MAP, valueType: VARIABLE_TYPE.TEXT, initialValue: {} });
  });

  it("sets no valueType on other types", () => {
    expect(createVariable(VARIABLE_TYPE.TEXT)).not.toHaveProperty("valueType");
  });

  it("generates unique ids", () => {
    const a = createVariable(VARIABLE_TYPE.TEXT);
    const b = createVariable(VARIABLE_TYPE.TEXT);
    expect(a.id).not.toBe(b.id);
  });
});

describe("getComparators", () => {
  it("gives a map its entry type's comparators plus exists and missing", () => {
    expect(getComparators(VARIABLE_TYPE.MAP, VARIABLE_TYPE.BOOLEAN)).toEqual([
      COMPARATOR.EQUAL_TO,
      COMPARATOR.NOT_EQUAL_TO,
      COMPARATOR.EXISTS,
      COMPARATOR.NOT_EXISTS,
    ]);
  });

  it("gives a map without an entry type nothing", () => {
    expect(getComparators(VARIABLE_TYPE.MAP)).toEqual([]);
  });

  it("never offers exists or missing on other types", () => {
    expect(getComparators(VARIABLE_TYPE.TEXT)).not.toContain(COMPARATOR.EXISTS);
  });
});

describe("getActions", () => {
  it("gives a map its entry type's actions plus unset", () => {
    expect(getActions(VARIABLE_TYPE.MAP, VARIABLE_TYPE.LIST)).toEqual([
      ACTION.SET,
      ACTION.APPEND,
      ACTION.REMOVE,
      ACTION.SHUFFLE,
      ACTION.CALL,
      ACTION.UNSET,
    ]);
  });

  it("never offers unset on other types", () => {
    expect(getActions(VARIABLE_TYPE.NUMBER)).not.toContain(ACTION.UNSET);
  });
});

describe("newComment", () => {
  it("starts empty, at the default size, in the main graph", () => {
    const comment = newComment();
    expect(comment.text).toBe("");
    expect(comment.position).toEqual({ x: 0, y: 0 });
    expect(comment.width).toBe(NEW_COMMENT_SIZE.width);
    expect(comment.height).toBe(NEW_COMMENT_SIZE.height);
    expect("portalMembership" in comment).toBe(false);
  });

  it("leaves the colour out, reading as yellow", () => {
    const comment = newComment();
    expect("color" in comment).toBe(false);
    expect(getCommentColor(comment)).toBe(COMMENT_COLOR.YELLOW);
  });

  it("takes a position and a portal", () => {
    const comment = newComment({ x: 10, y: 20 }, "portal-1");
    expect(comment.position).toEqual({ x: 10, y: 20 });
    expect(comment.portalMembership).toBe("portal-1");
  });

  it("gives each comment a unique id", () => {
    expect(newComment().id).not.toBe(newComment().id);
  });
});

describe("newChoiceCondition", () => {
  it("selects the choice on a Choice node, unmarked", () => {
    const c = newChoiceCondition("b1", PATH_TYPE.BUTTON);
    expect(c).toEqual({ id: expect.any(String), connective: CONNECTIVE.AND, variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "b1" });
  });

  it("marks a Text node's link condition as a choice", () => {
    expect(newChoiceCondition("l1", PATH_TYPE.TEXT).choice).toBe(true);
  });

  it("gives each condition a fresh id", () => {
    expect(newChoiceCondition("l1", PATH_TYPE.TEXT).id).not.toBe(newChoiceCondition("l1", PATH_TYPE.TEXT).id);
  });
});
