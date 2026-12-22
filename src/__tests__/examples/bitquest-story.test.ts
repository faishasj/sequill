/**
 * @jest-environment jsdom
 */
import { PATH_TYPE } from "@models";
import { bitquestStory } from "../../examples";
import { RunState } from "../../lib/engine";
import { playExport } from "../fixtures/playExport";
import { log, playWith, rolling, scriptedEngine } from "../fixtures/run";

const visits = (state: RunState, nodeId: string) => state.variables.visits.value[nodeId];
const value = (state: RunState, name: string) =>
  state.variables[bitquestStory.variables.find((v) => v.name === name)?.id ?? name].value;
const treasureRoomRef = bitquestStory.nodes.find((n) => n.data.isPortalRef)?.id ?? "";
const treasureRoom = bitquestStory.nodes.find((n) => n.data.name === "Treasure room")?.id ?? "";

describe("Dungeon of DOOM.EXE", () => {
  it("rolls loot once, empties the chest on a revisit, and lets the goblin hit an armed hero", () => {
    // Rolls: gold 5–20, loot, goblin's swing (hit), armed damage, shuffle, taunt.
    const eng = scriptedEngine(bitquestStory, 0.5, 0.9, 0, 0.99, 0, 0.5);
    const { state } = playWith(eng, bitquestStory, "sword", "east", "take", "east", "north", "save", "enter");
    const output = log(state).join("\n");

    expect(state.inputMode).toBe("ended");
    expect(output).toContain("Inside: 13 gold coins and a POTION.");
    expect(output).toContain("Back in the corridor.");
    expect(output).toContain("[CHEST EMPTY]");
    expect(output).toContain("*THWACK!*");
    expect(output).toContain("You limp in, clutching your side.");
    expect(output).toContain("7 turns? My grandmother is faster.");
    expect(output).toContain("[RANK: SURVIVOR]");
    expect(value(state, "hp")).toBe(7);
    expect(value(state, "gold")).toBe(13);
    expect(value(state, "inventory")).toEqual(["POTION", "sword"]);
    expect(value(state, "turns")).toBe(7);
    expect(visits(state, treasureRoomRef)).toBe(2);
    expect(visits(state, treasureRoom)).toBe(2);
  });

  it("asks for every reply as a choice", () => {
    const typed = bitquestStory.nodes.filter((n) => n.data.pathType === PATH_TYPE.TEXT && !n.data.isEndNode);
    expect(typed).toEqual([]);
  });

  it("never parries without the sword", () => {
    // Rolls: goblin's swing, taunt. 0.99 would pick the parry if it were among the matching paths.
    const eng = scriptedEngine(bitquestStory, 0.99, 0);
    const { state } = playWith(eng, bitquestStory, "proceed", "north", "enter");
    const output = log(state).join("\n");

    expect(output).toContain("*WHOOSH*");
    expect(output).not.toContain("*CLANG!*");
    expect(output).toContain("You stride in without a scratch.");
    expect(output).toContain("You have survived... for now.");
    expect(output).toContain("[RANK: UNTOUCHABLE]");
    expect(value(state, "hp")).toBe(10);
  });

  it("weights the goblin's swing toward a hit, two in three for an unarmed hero", () => {
    // Rolls: goblin's swing, two d3s, taunt. With equal odds, 0.6 would be a miss.
    const eng = scriptedEngine(bitquestStory, 0.6, 0, 0, 0);
    const { state } = playWith(eng, bitquestStory, "proceed", "north", "enter");
    expect(log(state).join("\n")).toContain("*THWACK!*");
  });

  it("hits an unarmed hero for the script's roll(2, 3)", () => {
    // Rolls: goblin's swing (hit), two d3s (3 and 2), taunt.
    const eng = scriptedEngine(bitquestStory, 0, 0.99, 0.5, 0);
    const { state } = playWith(eng, bitquestStory, "proceed", "north", "enter");

    expect(value(state, "hp")).toBe(5);
    expect(log(state).join("\n")).toContain("You limp in, clutching your side.");
  });
});

describe("Dungeon of DOOM.EXE's script on the page", () => {
  // Reduced motion shows text whole, so the waits below are the story's own delays.
  beforeEach(() => {
    jest.useFakeTimers();
    window.scrollTo = jest.fn();
    window.matchMedia = jest.fn(() => ({ matches: true }) as MediaQueryList);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  const hud = () => document.getElementById("hud")?.textContent;

  it("draws an HP gauge that follows the goblin's hit and the potion", () => {
    // Rolls: gold, loot (POTION), goblin's swing (hit), armed damage, shuffle, taunt.
    jest.spyOn(Math, "random").mockImplementation(rolling([0.5, 0.9, 0, 0.99, 0, 0.5]));
    const play = playExport(bitquestStory);
    expect(hud()).toBe("HP [##########] 10/10");
    expect(document.querySelectorAll("#hud button")).toHaveLength(0);

    play.click("TAKE SWORD");
    play.click("EAST");
    play.wait(1000);
    play.click("TAKE IT");
    play.wait(1000);
    play.click("NORTH");
    play.wait(2000);
    expect(hud()).toBe("HP [#######...] 7/10");

    play.click("DRINK POTION");
    expect(hud()).toBe("HP [##########] 10/10");
    expect(document.body.dataset.varInventory).toBe("sword");

    play.click("ENTER");
    const boss = play.output().at(-1);
    expect(boss).toContain("You stride in without a scratch.");
    expect(boss).toContain("[RANK: UNTOUCHABLE]");
  });
});
