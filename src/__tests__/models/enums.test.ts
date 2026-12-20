import { ACTION, COMMENT_COLOR, COMPARATOR, CONNECTIVE, PATH_TYPE, VARIABLE_TYPE } from "@models";

describe("persisted enums", () => {
  it.each([
    ["ACTION", ACTION],
    ["COMMENT_COLOR", COMMENT_COLOR],
    ["COMPARATOR", COMPARATOR],
    ["CONNECTIVE", CONNECTIVE],
    ["PATH_TYPE", PATH_TYPE],
    ["VARIABLE_TYPE", VARIABLE_TYPE],
  ])("%s values equal their member names", (_name, values) => {
    for (const [member, value] of Object.entries(values)) expect(value).toBe(member);
  });
});
