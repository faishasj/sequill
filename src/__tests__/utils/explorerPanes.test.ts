import { getExplorerPanes } from "../../utils/explorerPanes";

const panes = (variables: number | null, sounds: number | null, bodyHeight = 800) =>
  getExplorerPanes({ bodyHeight, minPane: 80, headerHeight: 26, variables, sounds });

describe("getExplorerPanes", () => {
  it("gives each open pane its share of the body", () => {
    const { variables, sounds } = panes(0.25, 0.5);
    expect(variables.height).toBe(200);
    expect(sounds.height).toBe(400);
  });

  it("limits Variables to what the node list and Sounds leave", () => {
    expect(panes(0.25, 0.5).variables.max).toBe(800 - 80 - 400);
    expect(panes(0.25, null).variables.max).toBe(800 - 80 - 26);
  });

  it("limits Sounds to an open Variables pane's space, or the node list's when Variables is collapsed", () => {
    expect(panes(0.25, 0.5).sounds.max).toBe(200 + 400 - 80);
    expect(panes(null, 0.5).sounds.max).toBe(800 - 80 - 26);
  });

  it("shrinks both panes in proportion when they don't fit", () => {
    const { variables, sounds } = panes(0.9, 0.3);
    expect(variables.height).toBeCloseTo(540);
    expect(sounds.height).toBeCloseTo(180);
  });

  it("never sets a limit below the smallest pane", () => {
    const { variables, sounds } = panes(0.5, 0.5, 100);
    expect(variables.max).toBe(80);
    expect(sounds.max).toBe(80);
    expect(panes(0.5, 0.5, 0).variables.height).toBe(0);
  });
});
