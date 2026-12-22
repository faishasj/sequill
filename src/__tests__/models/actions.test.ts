import { ACTION, ACTION_LABEL, ACTION_SHORTHAND, isSoundAction, newSoundAction, SoundActions } from "@models";

describe("ACTION_SHORTHAND", () => {
  it.each(Object.values(ACTION))("is a single symbol for %s", (action) => {
    expect(ACTION_SHORTHAND[action]).toMatch(/^[^a-z\s]$/i);
  });
});

describe("ACTION_LABEL", () => {
  it.each(Object.values(ACTION).filter((action) => !SoundActions.includes(action)))("labels %s in lowercase words", (action) => {
    expect(ACTION_LABEL[action]).toMatch(/^[a-z]+( [a-z]+)*$/);
  });
});

describe("sound actions", () => {
  it("are told apart from actions on a variable", () => {
    expect(isSoundAction({ action: ACTION.PLAY_MUSIC })).toBe(true);
    expect(isSoundAction({ action: ACTION.SET })).toBe(false);
    expect(isSoundAction({ action: "" as ACTION })).toBe(false);
  });

  it("name a sound and no variable", () => {
    expect(newSoundAction(ACTION.PLAY_SOUND, "creak")).toEqual({
      action: ACTION.PLAY_SOUND,
      variable: "",
      value: "",
      sound: "creak",
    });
    expect(newSoundAction(ACTION.PLAY_MUSIC).sound).toBe("");
  });

  it("stop music without naming a sound", () => {
    expect(newSoundAction(ACTION.STOP_MUSIC, "creak")).toEqual({
      action: ACTION.STOP_MUSIC,
      variable: "",
      value: "",
    });
  });
});
