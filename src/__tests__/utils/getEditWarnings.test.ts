import { PATH_TYPE } from "@models";
import {
  getChoiceDeletionWarning,
  getPathlessWarning,
  getPathTypeWarning,
  getImageDeletionWarning,
  getSoundDeletionWarning,
  getVariableDeletionWarning,
} from "@utils";
import { image, link, linkNode, node, numberVariable, path, picture, playMusic, playSound, responseIs, setMusicVolume, sound, stopMusic, story } from "../fixtures/storyBuilder";

const choiceNode = (labels: string[]) =>
  node("a", "Pick one", {
    pathType: PATH_TYPE.BUTTON,
    pathOptions: { buttons: labels.map((label) => ({ id: `b-${label}`, label })) },
  });

describe("getPathTypeWarning", () => {
  it("counts the choices deleted and the paths that select them", () => {
    const { data } = choiceNode(["yes", "no"]);
    const out = [path("a", "y", [responseIs("b-yes")]), path("a", "n", [responseIs("b-no")]), path("a", "z")];
    expect(getPathTypeWarning(data, out, PATH_TYPE.TEXT)).toBe(
      "Its 2 choices will be deleted, so 2 paths will stop working.",
    );
  });

  it("warns about paths selecting links on a node without buttons", () => {
    const { data } = linkNode("a", ["Go ", link("l-n", "north")]);
    expect(getPathTypeWarning(data, [path("a", "n", [responseIs("l-n")])], PATH_TYPE.AUTO)).toBe(
      "Its links will no longer be clickable, so 1 path will stop working.",
    );
  });

  it("warns about buttons no path selects", () => {
    expect(getPathTypeWarning(choiceNode(["yes"]).data, [], PATH_TYPE.TEXT)).toBe("Its choice will be deleted.");
  });

  it("names both changes when the node has buttons and paths selecting its links", () => {
    const n = linkNode("a", ["Go ", link("l-n", "north")], { pathOptions: { buttons: [{ id: "b-yes", label: "yes" }] } });
    const out = [path("a", "n", [responseIs("l-n")]), path("a", "y", [responseIs("b-yes")])];
    expect(getPathTypeWarning(n.data, out, PATH_TYPE.AUTO)).toBe(
      "Its choice will be deleted and its links will no longer be clickable, so 2 paths will stop working.",
    );
  });

  it("keeps links clickable on a change to Text, warning only about the buttons", () => {
    const n = linkNode("a", ["Go ", link("l-n", "north")], { pathOptions: { buttons: [{ id: "b-yes", label: "yes" }] } });
    const out = [path("a", "n", [responseIs("l-n")]), path("a", "y", [responseIs("b-yes")])];
    expect(getPathTypeWarning(n.data, out, PATH_TYPE.TEXT)).toBe("Its choice will be deleted, so 1 path will stop working.");
  });

  it("warns about a Text node's link paths on a change to Auto, and nothing on one to Choice", () => {
    const n = linkNode("a", ["Go ", link("l-n", "north")], { pathType: PATH_TYPE.TEXT });
    const out = [path("a", "n", [{ ...responseIs("l-n"), choice: true }])];
    expect(getPathTypeWarning(n.data, out, PATH_TYPE.AUTO)).toBe(
      "Its links will no longer be clickable, so 1 path will stop working.",
    );
    expect(getPathTypeWarning(n.data, out, PATH_TYPE.BUTTON)).toBeNull();
  });

  it("needs no confirmation for links no path selects", () => {
    expect(getPathTypeWarning(linkNode("a", ["Go ", link("l-n", "north")]).data, [path("a", "z")], PATH_TYPE.TEXT)).toBeNull();
  });

  it("needs no confirmation for a Choice node with nothing to lose", () => {
    expect(getPathTypeWarning(choiceNode([]).data, [path("a", "z")], PATH_TYPE.TEXT)).toBeNull();
  });

  it("needs no confirmation when the node isn't a Choice node", () => {
    const { data } = node("a", "Hi", { pathOptions: { buttons: [{ id: "b-yes", label: "yes" }] } });
    expect(getPathTypeWarning(data, [], PATH_TYPE.AUTO)).toBeNull();
  });

  it("needs no confirmation when staying a Choice node", () => {
    expect(getPathTypeWarning(choiceNode(["yes"]).data, [], PATH_TYPE.BUTTON)).toBeNull();
  });
});

describe("getPathlessWarning", () => {
  it("counts the outgoing paths deleted", () => {
    expect(getPathlessWarning([path("a", "b"), path("a", "c")])).toBe("Its 2 outgoing paths will be deleted.");
  });

  it("names a single outgoing path without a count", () => {
    expect(getPathlessWarning([path("a", "b")])).toBe("Its outgoing path will be deleted.");
  });

  it("needs no confirmation without outgoing paths", () => {
    expect(getPathlessWarning([])).toBeNull();
  });
});

describe("getChoiceDeletionWarning", () => {
  it("counts the paths that select the choice", () => {
    const out = [path("a", "y", [responseIs("b-yes")]), path("a", "n", [responseIs("b-no")])];
    expect(getChoiceDeletionWarning("b-yes", out)).toBe("The path that uses this choice will stop working.");
  });

  it("needs no confirmation when no path selects it", () => {
    expect(getChoiceDeletionWarning("b-yes", [path("a", "z")])).toBeNull();
  });
});

describe("getVariableDeletionWarning", () => {
  it("counts the nodes using the variable", () => {
    const s = story([node("a", "{{score}}"), node("b", "{{score}}"), node("z", "End", { isEndNode: true })], [
      path("a", "b"),
      path("b", "z"),
    ], { variables: [numberVariable("score")] });
    expect(getVariableDeletionWarning(s, "score")).toBe(
      "2 nodes still use it. Those references will stop working.",
    );
  });

  it("needs no confirmation for an unused variable", () => {
    const s = story([node("a", "Hi")], [], { variables: [numberVariable("score")] });
    expect(getVariableDeletionWarning(s, "score")).toBeNull();
  });
});

it("getImageDeletionWarning says when the image is the story's icon", () => {
  const icon = "It's the story's icon. Sequill's icon will be used instead.";
  const using = node("a", "A", { content: { children: [picture("hall")] } });
  const s = story([using], [], { images: [image("hall"), image("cave")], icon: "cave" });
  expect(getImageDeletionWarning(s, "cave")).toBe(icon);
  expect(getImageDeletionWarning({ ...s, icon: "hall" }, "hall")).toBe(
    `1 node still uses it. It will be removed from it too. ${icon}`,
  );
});

it("getImageDeletionWarning counts the nodes using the image, and is null for an unused one", () => {
  const using = (id: string) => node(id, id, { content: { children: [picture("hall"), picture("hall")] } });
  const s = story([using("a"), using("b"), node("c", "End")], [], { images: [image("hall"), image("cave")] });
  expect(getImageDeletionWarning(s, "hall")).toBe("2 nodes still use it. It will be removed from them too.");
  expect(getImageDeletionWarning(s, "cave")).toBeNull();
});

describe("getSoundDeletionWarning", () => {
  const s = story(
    [node("a", "Hi", { onEnter: playMusic("rain") }), node("b", "Bye", { onExit: playSound("rain") }), node("c", "End")],
    [path("a", "b"), path("b", "c")],
    { sounds: [sound("rain"), sound("door")] },
  );

  it("counts the nodes using the sound, and is null for an unused one", () => {
    expect(getSoundDeletionWarning(s, "rain")).toBe("2 nodes still use it. Those actions will stop working.");
    expect(getSoundDeletionWarning(s, "door")).toBeNull();
  });

  it("counts nodes that only stop the sound or set its volume", () => {
    const nodes = [
      node("a", "Hi", { onEnter: stopMusic("rain") }),
      node("b", "Bye", { onEnter: setMusicVolume("rain", "5"), onExit: stopMusic("rain") }),
      node("c", "End", { onEnter: stopMusic() }),
    ];
    expect(getSoundDeletionWarning({ ...s, nodes: [nodes[0], nodes[2]] }, "rain")).toBe(
      "1 node still uses it. Those actions will stop working.",
    );
    expect(getSoundDeletionWarning({ ...s, nodes }, "rain")).toBe("2 nodes still use it. Those actions will stop working.");
  });

  it("counts a script that names the sound", () => {
    const script = 'sequill.play("door"); sequill.playMusic("rain");';
    expect(getSoundDeletionWarning({ ...s, script }, "door")).toBe("The script may still use it. Those calls will stop working.");
    expect(getSoundDeletionWarning({ ...s, script }, "rain")).toBe(
      "2 nodes still use it. Those actions will stop working. The script may still use it. Those calls will stop working.",
    );
  });

  it("counts a script that escapes the sound's name", () => {
    const named = { ...s, sounds: [sound("bark", { name: "dog's bark" })], script: "sequill.play('dog\\'s bark');" };
    expect(getSoundDeletionWarning(named, "bark")).toBe("The script may still use it. Those calls will stop working.");
  });
});
