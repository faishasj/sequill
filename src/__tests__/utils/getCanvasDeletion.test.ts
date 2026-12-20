import { newNode, newPath, Node, Path } from "@models";
import { getCanvasDeletion } from "@utils";

const node = (id: string): Node => ({ ...newNode(), id });
const path = (source: string, target: string, selected = false): Path => ({
  ...newPath(),
  id: `${source}-${target}`,
  source,
  target,
  selected,
});

const ids = (items: { id: string }[]) => items.map((i) => i.id);

describe("getCanvasDeletion", () => {
  describe("with a selected path", () => {
    it("deletes only the selected path, not its source node", () => {
      const deletion = getCanvasDeletion(
        [node("a")],
        [path("a", "b", true), path("c", "a")],
        "start",
      );
      expect(ids(deletion.nodes)).toEqual([]);
      expect(ids(deletion.paths)).toEqual(["a-b"]);
    });

    it("deletes the start node's selected path", () => {
      const deletion = getCanvasDeletion([node("start")], [path("start", "b", true)], "start");
      expect(ids(deletion.paths)).toEqual(["start-b"]);
      expect(deletion.keepsStartNode).toBe(false);
    });
  });

  describe("with selected nodes", () => {
    it("deletes the nodes and every path touching them", () => {
      const deletion = getCanvasDeletion(
        [node("a")],
        [path("a", "b"), path("c", "a")],
        "start",
      );
      expect(ids(deletion.nodes)).toEqual(["a"]);
      expect(ids(deletion.paths)).toEqual(["a-b", "c-a"]);
      expect(deletion.keepsStartNode).toBe(false);
    });

    it("keeps the start node and its paths", () => {
      const deletion = getCanvasDeletion(
        [node("start")],
        [path("start", "b"), path("c", "start")],
        "start",
      );
      expect(ids(deletion.nodes)).toEqual([]);
      expect(ids(deletion.paths)).toEqual([]);
      expect(deletion.keepsStartNode).toBe(true);
    });

    it("still deletes the other nodes, including their paths to the start node", () => {
      const deletion = getCanvasDeletion(
        [node("start"), node("a")],
        [path("start", "a"), path("start", "b"), path("a", "c")],
        "start",
      );
      expect(ids(deletion.nodes)).toEqual(["a"]);
      expect(ids(deletion.paths)).toEqual(["start-a", "a-c"]);
      expect(deletion.keepsStartNode).toBe(true);
    });
  });
});
