import {
  ACTION,
  COMPARATOR,
  CONNECTIVE,
  PATH_TYPE,
  VARIABLE_TYPE,
  Story,
  StoryImage,
  StoryComment,
  COMMENT_COLOR,
  Variable,
  Node,
  Path,
} from "@models";
import { DUNGEON_ENTRANCE, DUNGEON_CORRIDOR, DUNGEON_TREASURE, DUNGEON_GUARD, DUNGEON_DOOR, DUNGEON_BELL } from "./example-art";

const variables: Variable[] = [
  { id: "451e8a07-b1a1-49c9-a8f9-78ca72bb73b0", name: "hp", type: VARIABLE_TYPE.NUMBER, initialValue: 10, min: 0, max: 10 },
  { id: "97ee7c94-1989-473a-89b0-b9221e359180", name: "inventory", type: VARIABLE_TYPE.LIST, initialValue: [] },
  { id: "9878c088-1273-4615-9f28-a626f23b0118", name: "gold", type: VARIABLE_TYPE.NUMBER, initialValue: 0, min: 0 },
  { id: "0116e2c9-9d72-4868-bff8-78724653508f", name: "loot", type: VARIABLE_TYPE.TEXT, initialValue: "" },
  { id: "86e73f60-4aa9-4469-b186-029f4d565e45", name: "rank", type: VARIABLE_TYPE.TEXT, initialValue: "" },
];

const paragraph = (text: string, marks: { bold?: boolean; italic?: boolean } = {}) => ({
  type: "paragraph" as const,
  children: [{ text, ...marks }],
});

/** Bitquest pins the latest picture above the text, so each scene's picture leads its content. */
const picture = (image: string) => ({ type: "image" as const, image, children: [{ text: "" }] });

const images: StoryImage[] = [
  { id: "entrance", name: "Entrance", data: DUNGEON_ENTRANCE },
  { id: "corridor", name: "Corridor", data: DUNGEON_CORRIDOR },
  { id: "goblin", name: "Goblin", data: DUNGEON_GUARD },
  { id: "rain-bell", name: "Rain bell", data: DUNGEON_BELL },
  { id: "boss-door", name: "Boss door", data: DUNGEON_DOOR },
  { id: "treasure", name: "Treasure", data: DUNGEON_TREASURE },
];

const visitedTreasureRoom = () => ({
  variable: "visits",
  key: "05e96d83-3ad9-40cd-b781-6c5b56d9ab03",
  comparator: COMPARATOR.GEQ_TO,
  value: 1,
});

const firstTimeInTreasureRoom = () => ({
  variable: "visits",
  key: "dabffacc-9976-4f32-9311-24d1662d2111",
  comparator: COMPARATOR.EQUAL_TO,
  value: 1,
});

const armed = () => ({ variable: "97ee7c94-1989-473a-89b0-b9221e359180", comparator: COMPARATOR.CONTAINS, value: "sword" });
const unarmed = () => ({ variable: "97ee7c94-1989-473a-89b0-b9221e359180", comparator: COMPARATOR.NOT_CONTAINS, value: "sword" });

const nodes: Node[] = [
  {
    id: "49b65588-e5a9-465e-8b39-68dd07af5526",
    position: { x: 0, y: 0 },
    width: 300,
    height: 424,
    data: {
      pathType: PATH_TYPE.BUTTON,
      anchor: "entrance",
      pathOptions: {
        buttons: [
          { id: "sword", label: "TAKE SWORD" },
          { id: "proceed", label: "PROCEED" },
        ],
      },
      content: {
        children: [
          picture("entrance"),
          paragraph(" ____________________________", { bold: true }),
          paragraph("| DUNGEON OF DOOM.EXE  v1.0 |", { bold: true }),
          paragraph("|____________________________|", { bold: true }),
          paragraph("The village well is dry. The dungeon master stole its rain bell, and you have until dawn to bring it back."),
          paragraph("At the entrance, a rusty sword leans against a sign: ALL HEROES ENTER AT OWN RISK."),
        ],
      },
    },
  },
  {
    id: "591643c9-290c-496d-8f34-fa43b7392f4a",
    position: { x: -350, y: 534 },
    width: 300,
    height: 120,
    data: {
      name: "Arm yourself",
      pathType: PATH_TYPE.AUTO,
      content: { children: [paragraph("INVENTORY + SWORD. You lift the blade and step inside.")] },
      onEnter: [{ actions: [{ variable: "97ee7c94-1989-473a-89b0-b9221e359180", action: ACTION.APPEND, value: "sword" }] }],
    },
  },
  {
    id: "64aeac43-624d-4132-ae63-591c8266999a",
    position: { x: 0, y: 574 },
    width: 300,
    data: {
      pathType: PATH_TYPE.CONDITION,
      isForkNode: true,
    },
  },
  {
    id: "8251b841-14dd-4160-add2-5f5751e441b5",
    position: { x: -350, y: 824 },
    width: 300,
    height: 378,
    data: {
      pathType: PATH_TYPE.BUTTON,
      content: {
        children: [
          picture("corridor"),
          paragraph("[HP: {{hp}}] [GOLD: {{gold}}] [ARMED]", { bold: true }),
          {
            type: "conditional",
            children: [
              {
                type: "branch",
                conditions: [visitedTreasureRoom()],
                children: [paragraph("Back in the corridor. The east door hangs open; the north door is still shut.")],
              },
              {
                type: "branch",
                conditions: [],
                children: [paragraph("You follow the tracks of a stolen bell. North: a guard. East: a supply room. Choose wisely.")],
              },
            ],
          },
        ],
      },
      pathOptions: {
        buttons: [
          { id: "north", label: "NORTH" },
          { id: "east", label: "EAST" },
        ],
      },
    },
  },
  {
    id: "9dbcbc8f-4e01-498e-8250-61ced2514daa",
    position: { x: 350, y: 824 },
    width: 300,
    height: 378,
    data: {
      pathType: PATH_TYPE.BUTTON,
      content: {
        children: [
          picture("corridor"),
          paragraph("[HP: {{hp}}] [GOLD: {{gold}}] [UNARMED]", { bold: true }),
          {
            type: "conditional",
            children: [
              {
                type: "branch",
                conditions: [visitedTreasureRoom()],
                children: [paragraph("Back in the corridor, still unarmed. The east door hangs open.")],
              },
              {
                type: "branch",
                conditions: [],
                children: [paragraph("You enter unarmed. Water drips from the ceiling, but not a drop reaches the village. North: a guard. East: a supply room.")],
              },
            ],
          },
        ],
      },
      pathOptions: {
        buttons: [
          { id: "north", label: "NORTH" },
          { id: "east", label: "EAST" },
        ],
      },
    },
  },
  {
    id: "be8510ed-0846-497f-8954-3c302adc95f9",
    position: { x: -350, y: 1320 },
    width: 300,
    height: 324,
    data: {
      pathType: PATH_TYPE.AUTO,
      delay: 800,
      content: {
        children: [
          picture("goblin"),
          paragraph("  *** GOBLIN ATTACKS! ***", { bold: true }),
          paragraph("  (>._.)>  [CLUB]"),
          paragraph("The dungeon master’s guard stands between you and the bell. It raises its club and swings..."),
        ],
      },
    },
  },
  {
    id: "05e96d83-3ad9-40cd-b781-6c5b56d9ab03",
    position: { x: 350, y: 1320 },
    width: 300,
    data: {
      pathType: PATH_TYPE.CONDITION,
      isPortalRef: true,
      portalId: "35d95788-9f4b-41d4-b778-20ae279f6965",
    },
  },
  {
    id: "b21c8663-9eb7-4d5f-a230-cc760a3d10f4",
    position: { x: -350, y: 1744 },
    width: 300,
    data: {
      pathType: PATH_TYPE.CONDITION,
      isForkNode: true,
      random: true,
    },
  },
  {
    id: "eafefc8c-5ab0-47d9-832f-3d5e1eca95b2",
    position: { x: -700, y: 1994 },
    width: 300,
    height: 150,
    data: {
      pathType: PATH_TYPE.AUTO,
      delay: 600,
      content: {
        children: [
          paragraph("  *THWACK!*", { bold: true }),
          paragraph("The club connects. Your pack spills open and you stuff everything back in any old way."),
          paragraph("[HP: {{hp}}] [INV: {{inventory}}]"),
        ],
      },
      onEnter: [
        {
          conditions: [armed()],
          actions: [
            { variable: "451e8a07-b1a1-49c9-a8f9-78ca72bb73b0", action: ACTION.SUBTRACT, value: "max(random(1, 4) - 1, 1)" },
          ],
        },
        {
          conditions: [unarmed()],
          actions: [
            { variable: "451e8a07-b1a1-49c9-a8f9-78ca72bb73b0", action: ACTION.SUBTRACT, value: "roll(2, 3)" },
          ],
        },
        {
          actions: [
            { variable: "97ee7c94-1989-473a-89b0-b9221e359180", action: ACTION.SHUFFLE, value: "" },
          ],
        },
      ],
    },
  },
  {
    id: "26606793-69e7-49ea-81ff-1273cb07b008",
    position: { x: -700, y: 2290 },
    width: 300,
    data: {
      pathType: PATH_TYPE.CONDITION,
      isForkNode: true,
    },
  },
  {
    id: "766ac77e-e11f-4021-bc47-9f0240ca5bf9",
    position: { x: -700, y: 2578 },
    width: 300,
    height: 150,
    data: {
      name: "Potion",
      pathType: PATH_TYPE.BUTTON,
      content: {
        children: [
          paragraph("  *** POTION ***", { bold: true }),
          paragraph("Your head spins. Something sloshes in your pack: the POTION. [HP: {{hp}}]"),
        ],
      },
      pathOptions: {
        buttons: [
          { id: "drink", label: "DRINK POTION" },
          { id: "save", label: "SAVE IT" },
        ],
      },
      onExit: [
        {
          conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "drink" }],
          actions: [
            { variable: "451e8a07-b1a1-49c9-a8f9-78ca72bb73b0", action: ACTION.ADD, value: 5 },
            { variable: "97ee7c94-1989-473a-89b0-b9221e359180", action: ACTION.REMOVE, value: "POTION" },
          ],
        },
      ],
    },
  },
  {
    id: "58a25ffe-39bd-4feb-b2cc-2383bd24e0d0",
    position: { x: -350, y: 1994 },
    width: 300,
    height: 150,
    data: {
      pathType: PATH_TYPE.AUTO,
      delay: 600,
      content: {
        children: [
          paragraph("  *WHOOSH*", { bold: true }),
          paragraph("The club whistles past your ear. The goblin flees, embarrassed, leaving the iron door unguarded."),
        ],
      },
    },
  },
  {
    id: "dd79fd52-8a02-46af-bb48-686f94f8be67",
    position: { x: 0, y: 1994 },
    width: 300,
    height: 150,
    data: {
      pathType: PATH_TYPE.AUTO,
      delay: 600,
      content: {
        children: [
          paragraph("  *CLANG!*", { bold: true }),
          paragraph("Your sword turns the blow. The goblin drops its coin purse and runs."),
          paragraph("[GOLD: {{gold}}]"),
        ],
      },
      onEnter: [
        {
          actions: [
            { variable: "9878c088-1273-4615-9f28-a626f23b0118", action: ACTION.ADD, value: "random(1, 6) * 2" },
          ],
        },
      ],
    },
  },
  {
    id: "786f9003-edfb-4cd8-b023-7d35255a9008",
    position: { x: -350, y: 2718 },
    width: 300,
    height: 424,
    data: {
      pathType: PATH_TYPE.TEXT,
      isEndNode: true,
      content: {
        children: [
          picture("rain-bell"),
          paragraph("  *** BOSS CHAMBER ***", { bold: true }),
          paragraph("  [HP: {{hp}}] [GOLD: {{gold}}] [TURNS: {{turns}}]"),
          paragraph("  [INV: {{inventory}}]"),
          paragraph("  [RANK: {{rank}}]"),
          {
            type: "conditional",
            children: [
              {
                type: "branch",
                conditions: [{ id: "1bef61db-4104-4188-95b0-7308db992c18", connective: CONNECTIVE.AND, function: "isWounded" }],
                children: [paragraph("You limp in, clutching your side.")],
              },
              {
                type: "branch",
                conditions: [{ variable: "451e8a07-b1a1-49c9-a8f9-78ca72bb73b0", comparator: COMPARATOR.LESS_THAN, value: 10 }],
                children: [paragraph("A few bruises, but nothing you cannot handle.")],
              },
              {
                type: "branch",
                conditions: [],
                children: [paragraph("You stride in without a scratch.")],
              },
            ],
          },
          paragraph("The dungeon master smirks. The bell sits on a pedestal beside a ledger of all the heroes who reached this room."),
          {
            type: "conditional",
            random: true,
            children: [
              {
                type: "branch",
                conditions: [],
                children: [paragraph("\"You have survived... for now.\"", { italic: true })],
              },
              {
                type: "branch",
                conditions: [],
                children: [paragraph("\"{{turns}} turns? My grandmother is faster.\"", { italic: true })],
              },
              {
                type: "branch",
                conditions: [],
                children: [paragraph("\"Ah, a visitor. And you brought snacks.\"", { italic: true })],
              },
            ],
          },
          paragraph("The ledger has a blank line. You sign it with your rank: {{rank}}."),
          paragraph("The master bows. No one has rung the bell in a hundred years; only someone who survived his dungeon can lift it. You take it home."),
          paragraph("At dawn, you ring the bell over the dry well. Rain falls for the first time in a year."),
          paragraph("QUEST COMPLETE. THE RAIN RETURNS.", { bold: true }),
        ],
      },
      onEnter: [
        {
          actions: [
            { variable: "86e73f60-4aa9-4469-b186-029f4d565e45", action: ACTION.CALL, value: "rankHero" },
          ],
        },
      ],
    },
  },
  {
    id: "a03d3966-b060-44eb-bedf-bc5c894035b8",
    position: { x: -350, y: 2244 },
    width: 300,
    height: 324,
    data: {
      name: "Boss door",
      pathType: PATH_TYPE.BUTTON,
      anchor: "boss-door",
      pathOptions: { buttons: [{ id: "enter", label: "ENTER" }] },
      content: {
        children: [
          picture("boss-door"),
          paragraph("  *** IRON DOOR ***", { bold: true }),
          paragraph("Beyond a heavy iron door, you hear the stolen rain bell. Its keeper laughs: ONE MORE HERO?"),
          paragraph("You catch your breath."),
        ],
      },
    },
  },
  // Portal: TREASURE_ROOM
  {
    id: "dabffacc-9976-4f32-9311-24d1662d2111",
    position: { x: 800, y: 550 },
    width: 300,
    height: 394,
    data: {
      name: "Treasure room",
      pathType: PATH_TYPE.AUTO,
      delay: 600,
      isPortalEntry: true,
      portalMembership: "35d95788-9f4b-41d4-b778-20ae279f6965",
      content: {
        children: [
          picture("treasure"),
          paragraph("  *** TREASURE ROOM ***", { bold: true }),
          {
            type: "conditional",
            children: [
              {
                type: "branch",
                conditions: [firstTimeInTreasureRoom()],
                children: [
                  paragraph("  [CHEST UNLOCKED]"),
                  paragraph("A wooden chest sits open. Inside: {{gold}} gold coins and a {{loot}}."),
                ],
              },
              {
                type: "branch",
                conditions: [],
                children: [
                  paragraph("  [CHEST EMPTY]"),
                  paragraph("You've been here before. Nothing left but dust."),
                ],
              },
            ],
          },
        ],
      },
      onEnter: [
        {
          conditions: [firstTimeInTreasureRoom()],
          actions: [
            { variable: "9878c088-1273-4615-9f28-a626f23b0118", action: ACTION.RANDOM, value: 5, to: 20 },
            { variable: "0116e2c9-9d72-4868-bff8-78724653508f", action: ACTION.RANDOM, value: ["TORCH", "ROPE", "POTION"] },
          ],
        },
      ],
    },
  },
  {
    id: "dcf8da2c-7132-439a-92ea-d61d6cf6446d",
    position: { x: 800, y: 1042 },
    width: 300,
    height: 150,
    data: {
      pathType: PATH_TYPE.BUTTON,
      portalMembership: "35d95788-9f4b-41d4-b778-20ae279f6965",
      content: {
        children: [paragraph("You pocket the gold. What about the {{loot}}?")],
      },
      pathOptions: {
        buttons: [
          { id: "take", label: "TAKE IT" },
          { id: "leave", label: "LEAVE IT" },
        ],
      },
      onExit: [
        {
          conditions: [
            { variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "take" },
          ],
          actions: [
            { variable: "97ee7c94-1989-473a-89b0-b9221e359180", action: ACTION.APPEND, value: "{{loot}}" },
          ],
        },
      ],
    },
  },
  {
    id: "b3a1aee6-ea34-4a69-a840-e3d19cfc3b1f",
    position: { x: 800, y: 1342 },
    width: 300,
    height: 150,
    data: {
      pathType: PATH_TYPE.CONDITION,
      isPortalExit: true,
      portalMembership: "35d95788-9f4b-41d4-b778-20ae279f6965",
      content: {
        children: [
          paragraph("[GOLD: {{gold}}] [INV: {{inventory}}]"),
          paragraph("You return to the corridor."),
        ],
      },
    },
  },
];

const paths: Path[] = [
  // Main graph
  { id: "71935099-883c-47f7-b566-e67812f3e3a8", source: "49b65588-e5a9-465e-8b39-68dd07af5526", target: "591643c9-290c-496d-8f34-fa43b7392f4a", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "sword" }] } },
  { id: "9949e10a-d19f-4b67-9d01-4bb4f6d18ecd", source: "49b65588-e5a9-465e-8b39-68dd07af5526", target: "64aeac43-624d-4132-ae63-591c8266999a", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "proceed" }] } },
  { id: "2356bab2-0508-42bb-a2c0-02f8ded41a47", source: "591643c9-290c-496d-8f34-fa43b7392f4a", target: "64aeac43-624d-4132-ae63-591c8266999a", data: { conditions: [] } },
  { id: "ff1dd8f9-dccf-4466-aee9-db0c0913c89e", source: "64aeac43-624d-4132-ae63-591c8266999a", target: "8251b841-14dd-4160-add2-5f5751e441b5", data: { conditions: [armed()] } },
  { id: "0a71e3a2-33e4-4274-b24a-fd01ce9c2cbc", source: "64aeac43-624d-4132-ae63-591c8266999a", target: "9dbcbc8f-4e01-498e-8250-61ced2514daa", data: { conditions: [unarmed()] } },
  { id: "d8d33ab1-0c0d-4898-9353-9ab8f4ebbc43", source: "8251b841-14dd-4160-add2-5f5751e441b5", target: "be8510ed-0846-497f-8954-3c302adc95f9", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "north" }] } },
  { id: "d6e9dce1-c423-498d-adae-541641d2e648", source: "8251b841-14dd-4160-add2-5f5751e441b5", target: "05e96d83-3ad9-40cd-b781-6c5b56d9ab03", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "east" }] } },
  { id: "b624daea-1f4a-46e0-beb2-2ee73f25e03d", source: "9dbcbc8f-4e01-498e-8250-61ced2514daa", target: "be8510ed-0846-497f-8954-3c302adc95f9", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "north" }] } },
  { id: "30347c07-cd3e-477a-9509-74d056bde799", source: "9dbcbc8f-4e01-498e-8250-61ced2514daa", target: "05e96d83-3ad9-40cd-b781-6c5b56d9ab03", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "east" }] } },
  { id: "c4f64534-a5fc-4f5e-8bba-b6be0da2d93b", source: "be8510ed-0846-497f-8954-3c302adc95f9", target: "b21c8663-9eb7-4d5f-a230-cc760a3d10f4", data: { conditions: [] } },
  { id: "09445c07-76e3-41bb-a452-9f66db417bd9", source: "05e96d83-3ad9-40cd-b781-6c5b56d9ab03", target: "64aeac43-624d-4132-ae63-591c8266999a", data: { conditions: [] } },
  { id: "c40d0520-10a4-4b6e-8d1e-f8e888f583ab", source: "b21c8663-9eb7-4d5f-a230-cc760a3d10f4", target: "eafefc8c-5ab0-47d9-832f-3d5e1eca95b2", data: { conditions: [], weight: 2 } },
  { id: "b1baba96-8ca7-41ef-aeb0-061c530cc5b3", source: "b21c8663-9eb7-4d5f-a230-cc760a3d10f4", target: "58a25ffe-39bd-4feb-b2cc-2383bd24e0d0", data: { conditions: [] } },
  { id: "e3df0b09-3048-4796-aa2a-0e028f0d8c7a", source: "b21c8663-9eb7-4d5f-a230-cc760a3d10f4", target: "dd79fd52-8a02-46af-bb48-686f94f8be67", data: { conditions: [armed()], weight: 3 } },
  { id: "f01ac69f-f1b5-442e-84a3-3dcab70f97ee", source: "eafefc8c-5ab0-47d9-832f-3d5e1eca95b2", target: "26606793-69e7-49ea-81ff-1273cb07b008", data: { conditions: [] } },
  { id: "82e0932f-8d14-4200-859d-a973ea5de90c", source: "26606793-69e7-49ea-81ff-1273cb07b008", target: "766ac77e-e11f-4021-bc47-9f0240ca5bf9", data: { conditions: [{ variable: "97ee7c94-1989-473a-89b0-b9221e359180", comparator: COMPARATOR.CONTAINS, value: "POTION" }] } },
  { id: "7fad11e0-e7d8-4b1a-8203-5d8f8009f29d", source: "26606793-69e7-49ea-81ff-1273cb07b008", target: "a03d3966-b060-44eb-bedf-bc5c894035b8", data: { conditions: [] } },
  { id: "c58f7fdf-c7a5-49c3-8cfc-870a5a4ae104", source: "766ac77e-e11f-4021-bc47-9f0240ca5bf9", target: "a03d3966-b060-44eb-bedf-bc5c894035b8", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "drink" }] } },
  { id: "270c2574-1bbf-470d-a3aa-6e0f3a92b15a", source: "766ac77e-e11f-4021-bc47-9f0240ca5bf9", target: "a03d3966-b060-44eb-bedf-bc5c894035b8", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "save" }] } },
  { id: "96ef9686-a158-48ea-b2ff-263d12e5def0", source: "58a25ffe-39bd-4feb-b2cc-2383bd24e0d0", target: "a03d3966-b060-44eb-bedf-bc5c894035b8", data: { conditions: [] } },
  { id: "188d9e9a-4b4e-4c89-9e2b-70df6e268cc0", source: "dd79fd52-8a02-46af-bb48-686f94f8be67", target: "a03d3966-b060-44eb-bedf-bc5c894035b8", data: { conditions: [] } },
  { id: "6a8df118-5ff0-4660-ad83-96ff04615614", source: "a03d3966-b060-44eb-bedf-bc5c894035b8", target: "786f9003-edfb-4cd8-b023-7d35255a9008", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "enter" }] } },
  // Portal: TREASURE_ROOM
  { id: "f84d1668-c696-4bb1-a445-60035a72967a", source: "dabffacc-9976-4f32-9311-24d1662d2111", target: "dcf8da2c-7132-439a-92ea-d61d6cf6446d", data: { conditions: [firstTimeInTreasureRoom()] } },
  { id: "04d05c21-02d8-43af-bfd8-e6e62e9c8229", source: "dabffacc-9976-4f32-9311-24d1662d2111", target: "b3a1aee6-ea34-4a69-a840-e3d19cfc3b1f", data: { conditions: [] } },
  { id: "ae4ab6f6-7c9e-460b-97e2-951f757c6bd2", source: "dcf8da2c-7132-439a-92ea-d61d6cf6446d", target: "b3a1aee6-ea34-4a69-a840-e3d19cfc3b1f", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "take" }] } },
  { id: "31d31acb-7aee-42a3-9265-a86ec6b06dfc", source: "dcf8da2c-7132-439a-92ea-d61d6cf6446d", target: "b3a1aee6-ea34-4a69-a840-e3d19cfc3b1f", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "leave" }] } },
];

const script = `// A script-defined expression for rolling multiple dice (not just one random integer).
// The goblin's club hits for roll(2, 3).
sequill.define("roll", (count, sides) => {
  let total = 0;
  for (let i = 0; i < count; i++) total += Math.floor(sequill.random() * sides) + 1;
  return total;
});

// The boss chamber asks this whether to greet a hurt hero.
sequill.define("isWounded", () => sequill.get("hp") < 8);

// The boss chamber sets rank to this.
sequill.define("rankHero", () => {
  const hp = sequill.get("hp");
  const gold = sequill.get("gold");
  if (hp === 10 && gold >= 15) return "LEGEND";
  if (hp === 10) return "UNTOUCHABLE";
  if (gold >= 15) return "TREASURE HUNTER";
  return hp <= 3 ? "BARELY ALIVE" : "SURVIVOR";
});

// A status bar that stays under the theme's title strip: an HP gauge that follows every change.
sequill.on("render", () => {
  let hud = document.getElementById("hud");
  if (!hud) {
    hud = document.createElement("div");
    hud.id = "hud";
    hud.style.cssText =
      "position: sticky; top: calc(var(--head-top, 0px) + var(--strip-h, 0px)); z-index: 1; " +
      "margin-top: 12px; padding: 8px 0; background: #000000; border-bottom: 4px solid #ffffff";
    document.getElementById("blurb").after(hud);
  }
  const hp = sequill.get("hp");
  hud.textContent = "HP [" + "#".repeat(hp) + ".".repeat(10 - hp) + "] " + hp + "/10";
});
`;

const comments: StoryComment[] = [
  {
    id: "1f70a55a-1223-4a75-9c8a-b9c1fffb9dc9",
    position: { x: 410, y: 0 },
    width: 360,
    height: 115,
    color: COMMENT_COLOR.YELLOW,
    text: "Choices\nTAKE SWORD and PROCEED each have their own path. Taking the sword passes through Arm yourself on the way in; PROCEED goes straight to the fork.",
  },
  {
    id: "bd0669b6-7dad-4105-b192-16a95539a6d6",
    position: { x: 410, y: 574 },
    width: 325,
    height: 115,
    color: COMMENT_COLOR.GREEN,
    text: "Lists and branches\nTaking the sword adds it to inventory. The fork checks for a sword in that list. Format lists in Story settings > Advanced.",
  },
  {
    id: "64a200e7-3be7-4d9f-94f5-b6a562509ede",
    position: { x: -750, y: 1744 },
    width: 350,
    height: 160,
    color: COMMENT_COLOR.BLUE,
    text: "Random paths\nHigher weights make paths more likely: hit = 2, miss = 1, block = 3 (only with a sword). When hit, On enter rolls damage and shuffles inventory. HP stays between 0 and 10.",
  },
  {
    id: "bf2aa918-5a20-4cc2-85cc-aa09d3eb4c15",
    position: { x: 750, y: 1320 },
    width: 330,
    height: 180,
    color: COMMENT_COLOR.YELLOW,
    text: "Portal and repeat visits\nGoing east opens the TREASURE_ROOM portal. Its exit returns to the corridor so the player can visit again. visits counts how often a node is entered.",
  },
  {
    id: "3d260b4d-56a9-4296-a38d-f8096e4de944",
    position: { x: 100, y: 2718 },
    width: 350,
    height: 180,
    color: COMMENT_COLOR.PINK,
    text: "Script and ending\nOn enter runs rankHero to set rank. isWounded checks HP to choose text. A random text block picks a taunt. {{turns}} counts successful replies. See Script in Story settings.",
  },
  {
    id: "4057a667-c56a-4489-95bb-f8d5d8ecda55",
    position: { x: 1200, y: 550 },
    width: 350,
    height: 160,
    color: COMMENT_COLOR.GREEN,
    text: "Random treasure\nOn enter rolls 5–20 gold and one item on the first visit. Later visits show an empty chest. Try going east twice. Bitquest keeps the latest picture at the top.",
    portalMembership: "35d95788-9f4b-41d4-b778-20ae279f6965",
  },
  {
    id: "a90c1cc7-72cd-4a9b-a9a6-971cf4f5bece",
    position: { x: 1200, y: 1042 },
    width: 350,
    height: 120,
    color: COMMENT_COLOR.BLUE,
    text: "Inventory and status bar\nTAKE IT adds the item in loot to inventory. If the goblin hits and there's a POTION, a choice offers it: drinking adds 5 HP and removes it from inventory. The script's HP gauge follows with sequill.get().",
    portalMembership: "35d95788-9f4b-41d4-b778-20ae279f6965",
  },
];

export const bitquestStory: Story = {
  title: "Dungeon of DOOM.EXE",
  blurb: "Recover the stolen rain bell before dawn. An old-school dungeon of dice, loot, and a stubborn goblin.",
  theme: "bitquest",
  listFormat: { separator: " / ", lastSeparator: " + ", empty: "(EMPTY)" },
  nodes,
  paths,
  comments,
  images,
  variables,
  portals: [{ id: "35d95788-9f4b-41d4-b778-20ae279f6965", name: "TREASURE_ROOM" }],
  startNodeId: "49b65588-e5a9-465e-8b39-68dd07af5526",
  errorMessages: ["INVALID COMMAND. Try again.", "SYNTAX ERROR.", "THAT DOES NOT COMPUTE."],
  replaceNode: false,
  typewriter: true,
  script,
};
