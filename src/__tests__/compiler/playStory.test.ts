/**
 * @jest-environment jsdom
 */
import { ACTION, COMPARATOR, PATH_TYPE } from "@models";
import { decoded, installAudio, uninstallAudio } from "../fixtures/audio";
import { memoryStorage, playExport } from "../fixtures/playExport";
import {
  add,
  blocksNode,
  branch,
  conditional,
  fork,
  link,
  linkNode,
  node,
  numberVariable,
  paragraph,
  path,
  playMusic,
  playSound,
  stopMusic,
  portalRef,
  responseIs,
  responseMeans,
  sound,
  story,
  textMeans,
  textVariable,
} from "../fixtures/storyBuilder";
import { readMeaningModel } from "../fixtures/meaning";

beforeEach(() => {
  jest.useFakeTimers();
  window.scrollTo = jest.fn();
});

afterEach(() => jest.useRealTimers());

describe("an exported story", () => {
  it("writes anchors, tags, variables, the current entry and the run's state onto the page", () => {
    const play = playExport(
      story(
        [
          node("a", "Name?", { anchor: "gate", tags: ["day"] }),
          node("b", "Bye", { isEndNode: true, tags: ["night"], onEnter: add("hp", -3) }),
        ],
        [path("a", "b")],
        { variables: [numberVariable("hp", 10)] },
      ),
    );
    const entry = document.querySelector("#output > div");
    expect(entry.className).toBe("node day current");
    expect(entry.getAttribute("data-anchor")).toBe("gate");
    expect(document.body.dataset).toMatchObject({ anchor: "gate", tags: "day", state: "text", varHp: "10" });
    expect(document.body.style.getPropertyValue("--var-hp")).toBe("10");

    play.type("Ada");
    expect(play.current()).toEqual(["Bye"]);
    expect(document.body.hasAttribute("data-anchor")).toBe(false);
    expect(document.body.dataset).toMatchObject({ tags: "night", state: "ended", varHp: "7" });
    expect(document.body.style.getPropertyValue("--var-hp")).toBe("7");
  });

  it("shows the start node and moves on a matching reply", () => {
    const play = playExport(
      story([node("a", "Name?"), node("b", "Hi {{response}}", { isEndNode: true })], [path("a", "b")]),
    );
    expect(play.output()).toEqual(["node: Name?"]);
    expect(play.textShown()).toBe(true);

    play.type("Ada <3");
    expect(play.output()).toEqual(["node: Name?", "previousResponse: Ada <3", "node: Hi Ada <3"]);
    expect(play.textShown()).toBe(false);
  });

  it("shows the branch of a conditional whose conditions hold", () => {
    const play = playExport(
      story(
        [
          node("a", "Name?"),
          blocksNode("b", [
            conditional(branch([responseIs("Ada")], paragraph("Welcome back")), branch([], paragraph("Hello"))),
          ], { isEndNode: true }),
        ],
        [path("a", "b")],
      ),
    );
    play.type("Ada");
    expect(play.output().at(-1)).toBe("node: Welcome back");
  });

  it("shows an error and keeps the input when no path matches", () => {
    const play = playExport(story([node("a", "A"), node("b", "B")], [path("a", "b", [responseIs("yes")])]));
    play.type("no");
    expect(play.output().slice(1)).toEqual(["previousResponse: no", "node errorMessage: Error"]);
    expect(play.textShown()).toBe(true);
  });

  it("plays choices", () => {
    const play = playExport(
      story(
        [
          node("a", "Pick", {
            pathType: PATH_TYPE.BUTTON,
            pathOptions: { buttons: [{ id: "l", label: "Left" }, { id: "r", label: "Right" }] },
          }),
          node("b", "Went {{response}}"),
        ],
        [path("a", "b", [responseIs("r")])],
      ),
    );
    expect(play.buttonsShown()).toBe(true);
    play.click("Right");
    expect(play.output().slice(1)).toEqual(["previousResponse: Right", "node: Went Right"]);
  });

  it("plays links in prose and leaves earlier ones inert", () => {
    const play = playExport(
      story(
        [
          linkNode("a", ["Go ", link("l", "left"), " or ", link("r", "right")]),
          linkNode("b", ["Went {{response}}, ", link("back", "back")]),
        ],
        [path("a", "b", [responseIs("r")]), path("b", "a", [responseIs("back")])],
      ),
    );
    const clickLink = (text: string) => {
      const links = Array.from(document.querySelectorAll("#output a.link"));
      (links.filter((a) => a.textContent === text).pop() as HTMLAnchorElement).click();
      jest.advanceTimersByTime(0);
    };
    expect(play.buttonsShown()).toBe(false);
    clickLink("right");
    expect(play.output().slice(1)).toEqual(["previousResponse: right", "node: Went right, back"]);

    const before = play.output();
    (document.querySelector("#output a.link") as HTMLAnchorElement).click();
    jest.advanceTimersByTime(0);
    expect(play.output()).toEqual(before);
  });

  it("plays links on a Text node beside the reply field", () => {
    const play = playExport(
      story(
        [
          linkNode("a", ["Ask ", link("l", "the guard"), " or type"], { pathType: PATH_TYPE.TEXT }),
          node("b", "Asked {{response}}"),
          node("c", "Typed"),
        ],
        [path("a", "b", [{ ...responseIs("l"), choice: true }]), path("a", "c", [responseIs("go")])],
      ),
    );
    expect(play.textShown()).toBe(true);
    (document.querySelector("#output a.link") as HTMLAnchorElement).click();
    jest.advanceTimersByTime(0);
    expect(play.output().slice(1)).toEqual(["previousResponse: the guard", "node: Asked the guard"]);
  });

  it("hides the input while delayed content waits", () => {
    const play = playExport(
      story([node("a", "A"), node("b", "B", { delay: 1000 }), node("c", "C")], [path("a", "b"), path("b", "c")]),
    );
    play.type("go");
    expect(play.output()).toEqual(["node: A", "previousResponse: go"]);
    expect(play.textShown()).toBe(false);
    play.wait(1000);
    expect(play.output().at(-1)).toBe("node: B");
    expect(play.textShown()).toBe(true);
  });

  it("routes through forks and portals", () => {
    const play = playExport(
      story(
        [
          node("a", "Main"),
          fork("f"),
          portalRef("r", "P"),
          node("e", "Inside", { isPortalEntry: true, portalMembership: "P" }),
          node("x", "Leaving", { isPortalExit: true, portalMembership: "P" }),
          node("after", "Back with {{response}}"),
        ],
        [path("a", "f"), path("f", "r"), path("r", "after"), path("e", "x")],
      ),
    );
    play.type("hello");
    expect(play.output().slice(-2)).toEqual(["previousResponse: hello", "node: Inside"]);
    play.type("bye");
    expect(play.output().slice(-3)).toEqual([
      "previousResponse: bye",
      "node: Leaving",
      "node: Back with bye",
    ]);
  });

  it("clears the output once per step with replace-node", () => {
    const play = playExport(
      story([node("a", "A"), node("b", "B")], [path("a", "b")], { replaceNode: true }),
    );
    play.type("go");
    expect(play.output()).toEqual(["previousResponse: go", "node: B"]);
  });

  it("rolls dice, clamps, evaluates expressions and follows a random fork", () => {
    // The export's runtime takes Math.random when it starts, so stub it first.
    const random = jest.spyOn(Math, "random").mockReturnValue(0.5);
    try {
      const roll = [
        {
          actions: [
            { variable: "hp", action: ACTION.RANDOM, value: 1, to: "max(6, {{hp}})" },
            { variable: "hp", action: ACTION.ADD, value: "{{hp}} * 10" },
          ],
        },
      ];
      const play = playExport(
        story(
          [
            node("a", "Rolling", { onEnter: roll }),
            fork("f", { random: true }),
            node("b", "Left, hp {{hp}}, turn {{turns}}"),
            node("c", "Right, hp {{hp}}, turn {{turns}}"),
          ],
          [
            path("a", "f"),
            path("f", "b"),
            path("f", "c", [{ variable: "hp", comparator: COMPARATOR.GEQ_TO, value: "random(1, 9)" }]),
          ],
          { variables: [{ ...numberVariable("hp"), min: 0, max: 20 }] },
        ),
      );
      play.type("go");
      // 0.5 rolls 4 of 1–6, then 4 + 40 clamps to 20; 0.5 picks c (20 ≥ 5 holds) of the two matching paths.
      expect(play.output().at(-1)).toBe("node: Right, hp 20, turn 1");
    } finally {
      random.mockRestore();
    }
  });

  it("matches replies by meaning with the model it carries, and like = without one", () => {
    const s = story(
      [node("a", "Where?"), node("n", "North."), node("d", "Door.")],
      [path("a", "n", [responseMeans("go north")]), path("a", "d", [responseMeans("open the door")])],
    );
    const withModel = playExport(s, { meaningModel: Buffer.from(readMeaningModel()).toString("base64") });
    withModel.type("head north");
    expect(withModel.output().slice(-1)).toEqual(["node: North."]);

    const withoutModel = playExport(s);
    withoutModel.type("head north");
    withoutModel.type("open the door");
    expect(withoutModel.output().slice(-1)).toEqual(["node: Door."]);
  });

  it("matches a variable by meaning from the first node, with either model", () => {
    const s = (meaningModel?: string) =>
      story(
        [fork("f"), node("n", "North."), node("d", "Door.")],
        [path("f", "n", [textMeans("plan", "go north")]), path("f", "d", [textMeans("plan", "open the door")])],
        { variables: [textVariable("plan", "unlock the door")], meaningModel },
      );
    const model = (file?: string) => Buffer.from(readMeaningModel(file)).toString("base64");
    expect(playExport(s(), { meaningModel: model() }).output()).toEqual(["node: Door."]);
    expect(playExport(s("mdbr-leaf-mt"), { meaningModel: model("mdbr-leaf-mt.bin") }).output()).toEqual(["node: Door."]);
  });

  it("matches replies with a transformer model, once it has embedded them", () => {
    const s = story(
      [node("a", "Where?"), node("n", "North."), node("d", "Door.")],
      [path("a", "n", [responseMeans("go north")]), path("a", "d", [responseMeans("open the door")])],
      { meaningModel: "mdbr-leaf-mt" },
    );
    const play = playExport(s, { meaningModel: Buffer.from(readMeaningModel("mdbr-leaf-mt.bin")).toString("base64") });
    play.type("walk northwards");
    // The reply waits while the model embeds it and the phrases, one per task.
    expect(play.output()).toEqual(["node: Where?"]);
    jest.runAllTimers();
    expect(play.output()).toEqual(["node: Where?", "previousResponse: walk northwards", "node: North."]);
  });

  describe("with a story script", () => {
    const callScript = `
      sequill.define("damage", (str) => str * 2);
      sequill.define("pick", () => "torch");
      sequill.define("isHurt", () => sequill.get("hp") < 10);
      sequill.on("entry", (el, info) => {
        if (info.anchor === "hall") el.insertAdjacentHTML("beforeend", "<p>[HALL]</p>");
      });
      sequill.on("render", (info) => document.body.setAttribute("data-seen", info.state));
    `;

    it("calls its functions from actions, expressions and conditions, and runs its handlers", () => {
      const play = playExport(
        story(
          [
            node("a", "Start", {
              anchor: "hall",
              onEnter: [
                {
                  actions: [
                    { variable: "hp", action: ACTION.SUBTRACT, value: "damage(2)" },
                    { variable: "loot", action: ACTION.CALL, value: "pick" },
                  ],
                },
              ],
            }),
            node("b", "Hurt {{hp}} {{loot}}"),
            node("c", "Fine"),
          ],
          [path("a", "b", [{ function: "isHurt" }]), path("a", "c")],
          { variables: [numberVariable("hp", 10), textVariable("loot")], script: callScript },
        ),
      );
      expect(play.output()).toEqual(["node: Start[HALL]"]);
      play.type("go");
      expect(play.output().at(-1)).toBe("node: Hurt 6 torch");
      expect(document.body.dataset.seen).toBe("text");
    });

    it("lets page handlers set variables and reply", () => {
      const play = playExport(
        story([node("a", "Start"), node("b", "hp {{hp}}")], [path("a", "b")], {
          variables: [{ ...numberVariable("hp", 10), max: 20 }],
          script: `
            sequill.on("entry", (el) => {
              const heal = document.createElement("button");
              heal.className = "heal";
              heal.onclick = () => {
                sequill.set("hp", 99);
                sequill.reply("go");
              };
              el.appendChild(heal);
            });
          `,
        }),
      );
      (document.querySelector("#output .heal") as HTMLButtonElement).click();
      jest.advanceTimersByTime(0);
      expect(play.output().at(-1)).toBe("node: hp 20");
      expect(document.body.dataset.varHp).toBe("20");
    });

    it("reports what its functions get wrong to the console", () => {
      const error = jest.spyOn(console, "error").mockImplementation(() => undefined);
      try {
        playExport(
          story([node("a", "Start", { onEnter: [{ actions: [{ variable: "loot", action: ACTION.CALL, value: "count" }] }] })], [], {
            variables: [textVariable("loot")],
            script: `sequill.define("count", () => 3);`,
          }),
        );
        expect(error).toHaveBeenCalledWith("Sequill script: count() must return text");
      } finally {
        error.mockRestore();
      }
    });

    it("still plays the story when the script doesn't parse", () => {
      const play = playExport(story([node("a", "Start")], [], { script: "sequill.define(" }));
      expect(play.output()).toEqual(["node: Start"]);
    });
  });

  describe("with the typewriter on", () => {
    beforeEach(() => {
      window.matchMedia = jest.fn(() => ({ matches: false }) as MediaQueryList);
    });

    afterEach(() => {
      delete (window as { matchMedia?: unknown }).matchMedia;
    });

    const typed = story(
      [
        node("a", "Name?"),
        node("b", "Hi {{response}}", { pathType: PATH_TYPE.AUTO }),
        node("c", "Bye", { isEndNode: true }),
      ],
      [path("a", "b"), path("b", "c")],
      { typewriter: true },
    );

    it("types new text out, moves on from an Auto node once it's typed, and resumes a saved run whole", () => {
      const storage = memoryStorage();
      const play = playExport(typed, { storage });
      expect(play.shown()).toEqual([""]);
      play.wait(16);
      expect(play.shown()).toEqual(["Nam"]);
      play.wait(16);
      expect(play.shown()).toEqual(["Name?"]);

      play.type("Ada");
      expect(play.shown()).toEqual(["Name?", "Ada", ""]);
      play.wait(16);
      expect(play.shown()).toEqual(["Name?", "Ada", "Hi "]);
      play.wait(15);
      expect(play.shown()).toEqual(["Name?", "Ada", "Hi "]);
      play.wait(1);
      expect(play.shown()).toEqual(["Name?", "Ada", "Hi Ada"]);
      // The fake clock runs the Auto node's 0 ms timer, set during a tick, 1 ms later.
      play.wait(1);
      expect(play.shown()).toEqual(["Name?", "Ada", "Hi Ada", ""]);
      play.wait(16);
      expect(play.shown()).toEqual(["Name?", "Ada", "Hi Ada", "Bye"]);

      const again = playExport(typed, { storage });
      expect(again.shown()).toEqual(["Name?", "Ada", "Hi Ada", "Bye"]);
      expect(document.querySelector(".typing")).toBeNull();
    });

    it("types at the story's speed", () => {
      const play = playExport({ ...typed, typewriterSpeed: 20 });
      play.wait(50);
      expect(play.shown()).toEqual(["N"]);
      play.wait(150);
      expect(play.shown()).toEqual(["Name"]);
    });
  });

  describe("saving progress", () => {
    const saved = story(
      [node("a", "Name?"), node("b", "Hi {{response}}. Age?"), node("c", "Bye", { isEndNode: true })],
      [path("a", "b"), path("b", "c")],
      { variables: [textVariable("mood", "calm")] },
    );
    const key = "sequill:a";

    it("resumes where the reader left off", () => {
      const storage = memoryStorage();
      playExport(saved, { storage }).type("Ada");
      const again = playExport(saved, { storage });
      expect(again.output()).toEqual(["node: Name?", "previousResponse: Ada", "node: Hi Ada. Age?"]);
      again.type("9");
      expect(again.current()).toEqual(["Bye"]);
    });

    it("saves nothing when the story doesn't remember progress", () => {
      const storage = memoryStorage();
      playExport({ ...saved, rememberProgress: false }, { storage }).type("Ada");
      expect(storage.length).toBe(0);
    });

    it("clears the save and reloads the page on Restart", () => {
      const storage = memoryStorage();
      const location = { reload: jest.fn() };
      playExport(saved, { storage, location }).type("Ada");
      (document.getElementById("restart") as HTMLButtonElement).click();
      expect(storage.getItem(key)).toBeNull();
      expect(location.reload).toHaveBeenCalledTimes(1);
    });

    it("starts over when the node the reader was at no longer exists, or the save isn't one it wrote", () => {
      const storage = memoryStorage();
      playExport(saved, { storage }).type("Ada");
      const edited = { ...saved, nodes: saved.nodes.filter((n) => n.id !== "b"), paths: [path("a", "c")] };
      expect(playExport(edited, { storage }).output()).toEqual(["node: Name?"]);

      storage.setItem(key, "{not json");
      expect(playExport(saved, { storage }).output()).toEqual(["node: Name?"]);
      storage.setItem(key, JSON.stringify({ v: 1, state: { currentNodeId: "b" } }));
      expect(playExport(saved, { storage }).output()).toEqual(["node: Name?"]);
    });

    it("starts over when an entry in the save is damaged", () => {
      const storage = memoryStorage();
      playExport(saved, { storage }).type("Ada");
      const save = JSON.parse(storage.getItem(key));
      [null, { type: "node-content" }, { type: "user-response" }].forEach((entry) => {
        const outputLog = [entry, ...save.state.outputLog.slice(1)];
        storage.setItem(key, JSON.stringify({ v: 1, state: { ...save.state, outputLog } }));
        expect(playExport(saved, { storage }).output()).toEqual(["node: Name?"]);
      });
    });

    it("keeps playing, reporting once, when the save can't be written", () => {
      const error = jest.spyOn(console, "error").mockImplementation(() => undefined);
      try {
        const storage = memoryStorage();
        storage.setItem = () => {
          throw new Error("QuotaExceededError");
        };
        const play = playExport(saved, { storage });
        play.type("Ada");
        play.type("9");
        expect(play.current()).toEqual(["Bye"]);
        expect(error.mock.calls).toEqual([["Sequill: can't save progress: QuotaExceededError"]]);
      } finally {
        error.mockRestore();
      }
    });

    describe("with embedded pictures", () => {
      const url = (name: string) => `data:image/png;base64,${name.repeat(500)}`;
      const picture = (name: string) => ({ type: "image" as const, url: url(name), children: [{ text: "" }] });
      const illustrated = story(
        [
          blocksNode("a", [picture("hall"), paragraph("Name?")]),
          blocksNode("b", [conditional(branch([], picture("attic"))), paragraph("Hi {{response}}.")], { delay: 500 }),
          node("c", "Bye", { isEndNode: true }),
        ],
        [path("a", "b"), path("b", "c")],
      );
      const shownPictures = () => Array.from(document.querySelectorAll("#output img"), (img) => img.getAttribute("src"));

      it("saves which pictures were shown, not copies of them, and shows them again", () => {
        const storage = memoryStorage();
        const play = playExport(illustrated, { storage });
        play.type("Ada");
        expect(storage.getItem(key)).not.toContain("data:image");
        const delayed = playExport(illustrated, { storage });
        expect(shownPictures()).toEqual([url("hall")]);
        delayed.wait(500);
        expect(storage.getItem(key)).not.toContain("data:image");
        const again = playExport(illustrated, { storage });
        expect(again.output()).toEqual(["node: Name?", "previousResponse: Ada", "node: Hi Ada."]);
        expect(shownPictures()).toEqual([url("hall"), url("attic")]);
      });

      it("tells pictures of the same size apart", () => {
        const storage = memoryStorage();
        const rooms = story(
          [
            blocksNode("a", [picture("hall"), paragraph("Name?")]),
            blocksNode("b", [picture("bath"), paragraph("Age?")]),
            node("c", "Bye", { isEndNode: true }),
          ],
          [path("a", "b"), path("b", "c")],
        );
        playExport(rooms, { storage }).type("Ada");
        playExport(rooms, { storage });
        expect(shownPictures()).toEqual([url("hall"), url("bath")]);
      });

      it("resumes a save that holds copies of the pictures", () => {
        const storage = memoryStorage();
        playExport(illustrated, { storage });
        const save = JSON.parse(storage.getItem(key));
        save.state.outputLog[0].content = `<img src="${url("hall")}"></img><p>Name?</p>`;
        storage.setItem(key, JSON.stringify(save));
        expect(playExport(illustrated, { storage }).output()).toEqual(["node: Name?"]);
        expect(shownPictures()).toEqual([url("hall")]);
      });

      it("leaves out a saved picture the story no longer has", () => {
        const storage = memoryStorage();
        playExport(illustrated, { storage });
        const edited = {
          ...illustrated,
          nodes: [blocksNode("a", [picture("porch"), paragraph("Name?")]), ...illustrated.nodes.slice(1)],
        };
        expect(playExport(edited, { storage }).output()).toEqual(["node: Name?"]);
        expect(shownPictures()).toEqual([]);
      });

      it("keeps a reply that looks like a saved picture as typed", () => {
        const storage = memoryStorage();
        const reply = '<img src="sequill-picture:1">';
        playExport(illustrated, { storage }).type(reply);
        expect(playExport(illustrated, { storage }).output()).toContain(`previousResponse: ${reply}`);
      });
    });

    it("plays without storage", () => {
      const play = playExport(saved, { storage: null });
      play.type("Ada");
      expect(play.current()).toEqual(["Hi Ada. Age?"]);
    });
  });
});

describe("an exported story with sounds", () => {
  afterEach(uninstallAudio);

  const soundStory = story(
    [node("a", "Rain.", { onEnter: playMusic("rain") }), node("b", "Bang.", { onEnter: playSound("door") })],
    [path("a", "b")],
    { sounds: [sound("rain", { volume: 40 }), sound("door")] },
  );

  it("plays them, and carries the music on without repeating the last sound after a reload", async () => {
    const storage = memoryStorage();
    const audio = installAudio();
    const play = playExport(soundStory, { storage });
    await decoded();
    expect(audio.playing()).toEqual(["rain"]);
    expect(audio.played[0].volume()).toBe(0.4);
    play.type("in");
    await decoded();
    expect(audio.playing()).toEqual(["rain", "door"]);

    const reloaded = installAudio();
    playExport(soundStory, { storage });
    await decoded();
    expect(reloaded.playing()).toEqual(["rain"]);
  });

  it("plays what the script asks for, from the first render on", async () => {
    const audio = installAudio();
    const script = `sequill.on("render", ({ nodeId }) => {
      if (nodeId === "a") sequill.play("door");
      if (nodeId === "a") sequill.playMusic("rain");
      else sequill.stopMusic();
    });`;
    const silent = { ...soundStory, nodes: [node("a", "Rain."), node("b", "Quiet.")], script };
    const play = playExport(silent);
    await decoded();
    expect(audio.playing()).toEqual(["door", "rain"]);
    play.type("in");
    await decoded();
    expect(audio.playing()).toEqual(["door"]);
  });

  it("keeps the music and repeats no sounds after a reload when the script's entry handlers play them", async () => {
    const storage = memoryStorage();
    const scripted = story(
      [node("a", "Dusk."), node("b", "Storm."), node("c", "Calm.", { onEnter: [...stopMusic(), ...playMusic("calm")] })],
      [path("a", "b"), path("b", "c")],
      {
        sounds: [sound("ding"), sound("storm"), sound("calm")],
        script: `sequill.on("entry", (_, { nodeId }) => {
          sequill.play("ding");
          if (nodeId === "b") sequill.playMusic("storm");
        });`,
      },
    );
    const savedMusic = () => JSON.parse(storage.getItem("sequill:a")).state.music.map((track: { id: string }) => track.id);
    installAudio();
    const play = playExport(scripted, { storage });
    play.type("on");
    expect(savedMusic()).toEqual(["storm"]);
    play.type("on");
    expect(savedMusic()).toEqual(["calm"]);

    const reloaded = installAudio();
    playExport(scripted, { storage });
    await decoded();
    expect(reloaded.playing()).toEqual(["calm"]);
    expect(savedMusic()).toEqual(["calm"]);
  });

  it("starts when the reader's mute can't be read", async () => {
    const storage = memoryStorage();
    storage.getItem = () => {
      throw new Error("SecurityError");
    };
    const audio = installAudio();
    expect(playExport(soundStory, { storage }).output()).toEqual(["node: Rain."]);
    await decoded();
    expect(audio.playing()).toEqual(["rain"]);
  });

  it("remembers the reader's mute, whether or not it remembers progress", async () => {
    const storage = memoryStorage();
    const audio = installAudio();
    const forgetful = { ...soundStory, rememberProgress: false as const };
    playExport(forgetful, { storage });
    await decoded();
    document.getElementById("sound").click();
    expect(audio.master()).toBe(0);

    const reloaded = installAudio();
    playExport(forgetful, { storage });
    await decoded();
    expect(reloaded.master()).toBe(0);
    expect(document.getElementById("sound").getAttribute("aria-pressed")).toBe("true");
  });
});
