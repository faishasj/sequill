import { inkwellStory } from "../../examples";
import { meaningEngine } from "../fixtures/meaning";
import { log, playWith } from "../fixtures/run";

const play = (...replies: string[]) => {
  const { state } = playWith(meaningEngine(), inkwellStory, ...replies);
  return { state, output: log(state).join("\n") };
};

const suspicion = inkwellStory.variables.find((v) => v.name === "suspicion")?.id ?? "";

describe("The Last Light", () => {
  it.each(["examine", "study the envelope", "look at the envelope"])(
    "examines the envelope on “%s” and is let into the study",
    (reply) => {
      const { state, output } = play(reply, "A detective, here about the letter");
      expect(output).not.toContain("The wax seal cracks");
      expect(state.variables[suspicion].value).toBe(1);
      expect(output).toContain("The voice seems satisfied.");
    },
  );

  it.each(["open", "break the seal", "read the letter", "rip it open"])(
    "opens the letter on “%s”, which raises suspicion and keeps the door shut",
    (reply) => {
      const { state, output } = play(reply, "A detective, here about the letter");
      expect(output).toContain("The wax seal cracks");
      expect(state.variables[suspicion].value).toBe(2);
      expect(output).toContain("The study door does not open.");
    },
  );

  it("answers a reply that means neither with its error message", () => {
    const { state, output } = play("hello");
    expect(output).toContain("Hmm. Try again.");
    expect(state.currentNodeId).toBe(inkwellStory.startNodeId);
  });
});
