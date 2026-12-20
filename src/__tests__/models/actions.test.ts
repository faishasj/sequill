import { ACTION, ACTION_LABEL, ACTION_SHORTHAND } from "@models";

describe("ACTION_SHORTHAND", () => {
  it.each(Object.values(ACTION))("is a single symbol for %s", (action) => {
    expect(ACTION_SHORTHAND[action]).toMatch(/^[^a-z\s]$/i);
  });
});

describe("ACTION_LABEL", () => {
  it.each(Object.values(ACTION))("labels %s in lowercase words", (action) => {
    expect(ACTION_LABEL[action]).toMatch(/^[a-z]+( [a-z]+)*$/);
  });
});
