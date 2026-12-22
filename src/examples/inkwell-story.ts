import {
  ACTION,
  COMPARATOR,
  CONNECTIVE,
  PATH_TYPE,
  VARIABLE_TYPE,
  Story,
  StoryComment,
  COMMENT_COLOR,
  Variable,
  Node,
  Path,
} from "@models";

const variables: Variable[] = [
  {
    id: "2499684a-eb81-48f5-92d9-4c1f446968db",
    name: "suspicion",
    type: VARIABLE_TYPE.NUMBER,
    initialValue: 0,
  },
  {
    id: "026422ec-341f-49b9-a17e-d947e749dccd",
    name: "foundKey",
    type: VARIABLE_TYPE.BOOLEAN,
    initialValue: false,
  },
];

const nodes: Node[] = [
  {
    id: "86ebb305-e0fe-4bb3-9c67-90ceb44842bb",
    position: { x: 0, y: 0 },
    width: 300,
    height: 150,
    data: {
      name: "The sealed letter",
      pathType: PATH_TYPE.TEXT,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "The lighthouse has been dark for three nights. Its keeper, Mara Vale, has vanished, and the harbour pilot has hired you to find her. Her landlord insists she left of her own accord." }] },
          { type: "paragraph", children: [{ text: "Rain ticks against the windows of her lodging house. A sealed letter lies beneath the study door, addressed to Mr. Bell in Mara’s handwriting. The seal bears a tiny lighthouse." }] },
          { type: "paragraph", children: [{ text: "You can " }, { type: "link", id: "examine-envelope", children: [{ text: "examine the envelope" }] }, { text: " or " }, { type: "link", id: "open-letter", children: [{ text: "open the letter" }] }, { text: ". You may also type what you want to do." }] },
        ],
      },
      // Replies match by meaning, so "study the envelope" examines and "break the seal" opens.
      // Above the story's 25%, so a stray "hello" gets the error message instead.
      pathOptions: { meaningThreshold: 35 },
    },
  },
  {
    id: "ea1ccfdd-ca53-4fc7-872c-985ec7a72eea",
    position: { x: 400, y: 125 },
    width: 300,
    height: 120,
    data: {
      name: "Break the seal",
      pathType: PATH_TYPE.AUTO,
      delay: 800,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "The wax seal cracks under your thumb. Inside, a single line in Mara’s hand: “The light was put out on purpose. Look in the tide cabinet.”" }] },
          { type: "paragraph", children: [{ text: "The study chair scrapes. Someone has heard you break the seal." }] },
        ],
      },
      onEnter: [
        {
          actions: [{ variable: "2499684a-eb81-48f5-92d9-4c1f446968db", action: ACTION.ADD, value: 1 }],
        },
      ],
    },
  },
  {
    id: "4e580d91-ee3a-45c5-a598-3c4aa6db89a8",
    position: { x: 0, y: 250 },
    width: 300,
    height: 150,
    data: {
      name: "Question at the door",
      pathType: PATH_TYPE.BUTTON,
      delay: 1500,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "A voice speaks from behind the study door." }] },
          { type: "paragraph", children: [{ text: "“Who dares to read private correspondence?”", italic: true }] },
          { type: "paragraph", children: [{ text: "You recognise the landlord, Mr. Bell. He sounds frightened, not angry." }] },
        ],
      },
      pathOptions: {
        buttons: [
          { id: "pilot", label: "The harbour pilot hired me" },
          { id: "mara", label: "I am looking for Mara" },
        ],
      },
      onExit: [
        {
          actions: [{ variable: "2499684a-eb81-48f5-92d9-4c1f446968db", action: ACTION.ADD, value: 1 }],
        },
      ],
    },
  },
  {
    id: "fcbd2102-34e2-42fe-812e-f6dcdd4ec03d",
    position: { x: 0, y: 500 },
    width: 300,
    data: {
      pathType: PATH_TYPE.CONDITION,
      isForkNode: true,
    },
  },
  {
    id: "a768c548-20f4-4a68-a0e5-cd268e89f6b4",
    position: { x: -350, y: 750 },
    width: 300,
    height: 150,
    data: {
      name: "Bell grants entry",
      pathType: PATH_TYPE.BUTTON,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "The voice seems satisfied. A latch clicks." }] },
          { type: "paragraph", children: [{ text: "“Mara asked me to wait for someone from the harbour. Come inside. I owe her that much.”", italic: true }] },
        ],
      },
      pathOptions: {
        buttons: [
          { id: "enter", label: "Step inside" },
          { id: "leave", label: "Back away slowly" },
        ],
      },
    },
  },
  {
    id: "10054476-dd09-4025-930e-6a2fb9648fa9",
    position: { x: 350, y: 750 },
    width: 300,
    height: 150,
    data: {
      name: "Bell refuses",
      pathType: PATH_TYPE.AUTO,
      delay: 1000,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "The study door does not open. “You broke her seal. I cannot trust you with the rest.”" }] },
          { type: "paragraph", children: [{ text: "A bolt slides home. You hear him whisper Mara’s name. The letter is evidence, but he will tell you nothing more." }] },
        ],
      },
    },
  },
  {
    id: "df53687b-2231-4c89-bd0d-cc7aa2321ed8",
    position: { x: -350, y: 1000 },
    width: 300,
    data: {
      pathType: PATH_TYPE.CONDITION,
      isPortalRef: true,
      portalId: "a17adc68-4271-4ba8-a310-8bb0d83f9e48",
    },
  },
  {
    id: "5fe6915b-20ca-4b45-8a97-30474132e375",
    position: { x: 0, y: 1250 },
    width: 300,
    height: 150,
    data: {
      name: "Case report",
      pathType: PATH_TYPE.TEXT,
      isEndNode: true,
      content: {
        children: [
          {
            type: "conditional",
            children: [
              { type: "branch", conditions: [{ variable: "026422ec-341f-49b9-a17e-d947e749dccd", comparator: COMPARATOR.EQUAL_TO, value: true }], children: [{ type: "paragraph", children: [{ text: "Back at the harbour, you unlock the tide cabinet. Inside are payment records showing the harbour master sold the lighthouse oil to passing ships." }] }, { type: "paragraph", children: [{ text: "Mara left a note with the records: she is hiding on Gull Island until someone comes with proof. Before dawn, you bring her home and hand the ledger to the pilot." }] }, { type: "paragraph", children: [{ text: "At midnight the lighthouse burns again.", italic: true }] }] },
              { type: "branch", conditions: [{ variable: "2499684a-eb81-48f5-92d9-4c1f446968db", comparator: COMPARATOR.GEQ_TO, value: 2 }], children: [{ type: "paragraph", children: [{ text: "The letter leads you to the tide cabinet, but its lock will not yield. You take the letter to the harbour pilot. There will be an inquiry, though Mara must wait another night." }] }, { type: "paragraph", children: [{ text: "The lighthouse stays dark.", italic: true }] }] },
              { type: "branch", conditions: [], children: [{ type: "paragraph", children: [{ text: "You return to the pilot without the key. You can report Bell’s fear and the envelope, but not prove what happened. He agrees to search the island at sunrise." }] }, { type: "paragraph", children: [{ text: "The case is no longer cold, but the light is still out.", italic: true }] }] },
            ],
          },
        ],
      },
    },
  },
  // Portal: The Study
  {
    id: "93875d1b-02aa-417e-bfb5-d42b233c6151",
    position: { x: 700, y: 500 },
    width: 300,
    height: 150,
    data: {
      name: "Bell's testimony",
      pathType: PATH_TYPE.AUTO,
      delay: 800,
      isPortalEntry: true,
      portalMembership: "a17adc68-4271-4ba8-a310-8bb0d83f9e48",
      content: {
        children: [
          { type: "paragraph", children: [{ text: "Bell leads you past shelves of salt-stained ledgers. “Mara came to me because her logs had gone missing. She said the lamp had oil one day and none the next.”" }] },
          { type: "paragraph", children: [{ text: "He points at a brass key on the desk. “It opens her tide cabinet at the harbour. I was too afraid to go myself.”" }] },
        ],
      },
    },
  },
  {
    id: "fab994a5-3258-4a74-a6fb-6c3193262518",
    position: { x: 700, y: 750 },
    width: 300,
    height: 150,
    data: {
      name: "The brass key",
      pathType: PATH_TYPE.BUTTON,
      portalMembership: "a17adc68-4271-4ba8-a310-8bb0d83f9e48",
      content: {
        children: [
          { type: "paragraph", children: [{ text: "The little brass key would fit in your coat pocket. Bell offers it freely, but warns that the harbour master watches the cabinet. Will you take responsibility for the evidence?" }] },
        ],
      },
      pathOptions: {
        buttons: [
          { id: "take", label: "Take the key" },
          { id: "leave", label: "Leave it" },
        ],
      },
      onExit: [
        {
          conditions: [
            {
              variable: "response",
              comparator: COMPARATOR.EQUAL_TO,
              value: "take",
            },
          ],
          actions: [
            { variable: "026422ec-341f-49b9-a17e-d947e749dccd", action: ACTION.SET, value: true },
          ],
        },
      ],
    },
  },
  {
    id: "6b655d1f-1a95-48eb-8b51-c84286862928",
    position: { x: 700, y: 1000 },
    width: 300,
    height: 150,
    data: {
      name: "Leave the study",
      pathType: PATH_TYPE.CONDITION,
      isPortalExit: true,
      portalMembership: "a17adc68-4271-4ba8-a310-8bb0d83f9e48",
      content: {
        children: [
          {
            type: "conditional",
            children: [
              { type: "branch", conditions: [{ variable: "026422ec-341f-49b9-a17e-d947e749dccd", comparator: COMPARATOR.EQUAL_TO, value: true }], children: [{ type: "paragraph", children: [{ text: "Bell presses the key into your palm. “Bring her home.”" }] }] },
              { type: "branch", conditions: [], children: [{ type: "paragraph", children: [{ text: "You decline. Bell wraps the key in a handkerchief and promises to keep it safe." }] }] },
            ],
          },
        ],
      },
    },
  },
];

const paths: Path[] = [
  // Main graph: link clicks use their IDs; typed input uses the meaning model.
  { id: "d1123b5d-7a15-4a77-90f0-20fcab300207", source: "86ebb305-e0fe-4bb3-9c67-90ceb44842bb", target: "4e580d91-ee3a-45c5-a598-3c4aa6db89a8",
    data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, choice: true, value: "examine-envelope" }] } },
  { id: "0fc6ce4a-9d5d-4f4c-872c-ea39f8022650", source: "86ebb305-e0fe-4bb3-9c67-90ceb44842bb", target: "ea1ccfdd-ca53-4fc7-872c-985ec7a72eea",
    data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, choice: true, value: "open-letter" }] } },
  {
    id: "05cc14e4-7154-41c2-a821-3de76a03654b",
    source: "86ebb305-e0fe-4bb3-9c67-90ceb44842bb",
    target: "4e580d91-ee3a-45c5-a598-3c4aa6db89a8",
    data: {
      conditions: [
        { variable: "response", comparator: COMPARATOR.MEANS, value: "examine the envelope" },
        {
          variable: "response",
          comparator: COMPARATOR.MEANS,
          value: "look closely at the envelope",
          connective: CONNECTIVE.OR,
        },
      ],
    },
  },
  {
    id: "41fb4440-c773-40a2-89c4-770c7ec7f79a",
    source: "86ebb305-e0fe-4bb3-9c67-90ceb44842bb",
    target: "ea1ccfdd-ca53-4fc7-872c-985ec7a72eea",
    data: {
      conditions: [
        { variable: "response", comparator: COMPARATOR.MEANS, value: "open the letter" },
        { variable: "response", comparator: COMPARATOR.MEANS, value: "break the seal", connective: CONNECTIVE.OR },
        { variable: "response", comparator: COMPARATOR.MEANS, value: "tear it open", connective: CONNECTIVE.OR },
      ],
    },
  },
  {
    id: "dc8f43d7-e95e-463d-aa5f-e462c9e3c082",
    source: "ea1ccfdd-ca53-4fc7-872c-985ec7a72eea",
    target: "4e580d91-ee3a-45c5-a598-3c4aa6db89a8",
    data: { conditions: [] },
  },
  { id: "3c7e5385-a8a2-4df1-8962-a018da72e1be", source: "4e580d91-ee3a-45c5-a598-3c4aa6db89a8", target: "fcbd2102-34e2-42fe-812e-f6dcdd4ec03d", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "pilot" }] } },
  { id: "65f6172a-20de-4235-8a59-4e1e1e901580", source: "4e580d91-ee3a-45c5-a598-3c4aa6db89a8", target: "fcbd2102-34e2-42fe-812e-f6dcdd4ec03d", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "mara" }] } },
  {
    id: "d4030df7-21d6-429a-8042-84974d52d872",
    source: "fcbd2102-34e2-42fe-812e-f6dcdd4ec03d",
    target: "a768c548-20f4-4a68-a0e5-cd268e89f6b4",
    data: {
      conditions: [
        { variable: "2499684a-eb81-48f5-92d9-4c1f446968db", comparator: COMPARATOR.LESS_THAN, value: 2 },
      ],
    },
  },
  {
    id: "aafb1284-449b-4622-b313-f51b24b9b319",
    source: "fcbd2102-34e2-42fe-812e-f6dcdd4ec03d",
    target: "10054476-dd09-4025-930e-6a2fb9648fa9",
    data: {
      conditions: [
        { variable: "2499684a-eb81-48f5-92d9-4c1f446968db", comparator: COMPARATOR.GEQ_TO, value: 2 },
      ],
    },
  },
  {
    id: "adea2198-edc2-4fcc-bc0f-46cc9991503d",
    source: "a768c548-20f4-4a68-a0e5-cd268e89f6b4",
    target: "df53687b-2231-4c89-bd0d-cc7aa2321ed8",
    data: {
      conditions: [
        {
          variable: "response",
          comparator: COMPARATOR.EQUAL_TO,
          value: "enter",
        },
      ],
    },
  },
  {
    id: "0e36df2c-f17c-4ac3-be30-cffe89eff0a5",
    source: "a768c548-20f4-4a68-a0e5-cd268e89f6b4",
    target: "5fe6915b-20ca-4b45-8a97-30474132e375",
    data: {
      conditions: [
        {
          variable: "response",
          comparator: COMPARATOR.EQUAL_TO,
          value: "leave",
        },
      ],
    },
  },
  {
    id: "46d2af89-9c02-443d-bfda-78891a2ecd55",
    source: "10054476-dd09-4025-930e-6a2fb9648fa9",
    target: "5fe6915b-20ca-4b45-8a97-30474132e375",
    data: { conditions: [] },
  },
  {
    id: "4738fbb8-b1bb-43ad-839b-18af20b6a797",
    source: "df53687b-2231-4c89-bd0d-cc7aa2321ed8",
    target: "5fe6915b-20ca-4b45-8a97-30474132e375",
    data: { conditions: [] },
  },
  // Portal: The Study
  {
    id: "f1ca1d7c-e186-4c4e-9f0e-4bd731e14f1d",
    source: "93875d1b-02aa-417e-bfb5-d42b233c6151",
    target: "fab994a5-3258-4a74-a6fb-6c3193262518",
    data: { conditions: [] },
  },
  { id: "9efbf932-66cc-4b96-ab10-8dfb70d6ed83", source: "fab994a5-3258-4a74-a6fb-6c3193262518", target: "6b655d1f-1a95-48eb-8b51-c84286862928", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "take" }] } },
  { id: "b207ae80-1e7e-4106-a9c8-98f0e8edbba7", source: "fab994a5-3258-4a74-a6fb-6c3193262518", target: "6b655d1f-1a95-48eb-8b51-c84286862928", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "leave" }] } },
];

const comments: StoryComment[] = [
  {
    id: "09d472fe-b040-46eb-b05a-ebb602f645cf",
    position: { x: -390, y: 0 },
    width: 380,
    height: 180,
    color: COMMENT_COLOR.YELLOW,
    text: "Typed replies and links\nClick a link or type “study the envelope”. Links have their own paths; means accepts similar wording. Try Test reply in Paths. The match must score at least 35% (normally 25%).",
  },
  {
    id: "1e61aa37-49a2-4215-bf0f-8c2316eb3f0b",
    position: { x: 750, y: 125 },
    width: 350,
    height: 140,
    color: COMMENT_COLOR.BLUE,
    text: "On enter and On exit\nOn enter adds 1 to suspicion when the letter is opened. On exit adds another 1 when the player answers the next question.",
  },
  {
    id: "00316dd1-9ccf-43e7-98b5-ab4ac0d40530",
    position: { x: -400, y: 500 },
    width: 340,
    height: 125,
    color: COMMENT_COLOR.GREEN,
    text: "Fork\nThis node chooses a path without asking for a reply. If suspicion is 2 or more, Bell refuses entry. Otherwise, he opens the study.",
  },
  {
    id: "28c02f49-53dd-46da-9712-2d86ec5cca7f",
    position: { x: -740, y: 1000 },
    width: 320,
    height: 115,
    color: COMMENT_COLOR.BLUE,
    text: "Portal\nDouble-click The Study to open its own graph. Reaching the exit inside the portal brings the player back here, ready for the case report.",
  },
  {
    id: "30772bcd-dd94-462b-bb1b-8ae202d2fdbc",
    position: { x: 390, y: 1250 },
    width: 340,
    height: 150,
    color: COMMENT_COLOR.PINK,
    text: "Conditional text\nThe ending checks foundKey first, then suspicion. It shows the first version whose conditions are met. The last version is used if neither matches.",
  },
  {
    id: "0f5d6d3f-d50e-4ec6-a496-0ba1e58491ab",
    position: { x: 1100, y: 750 },
    width: 350,
    height: 135,
    color: COMMENT_COLOR.YELLOW,
    text: "Remembering a choice\nOn exit sets foundKey to true if the player takes the key. Both choices lead out of the study. The ending checks foundKey later.",
    portalMembership: "a17adc68-4271-4ba8-a310-8bb0d83f9e48",
  },
];

export const inkwellStory: Story = {
  title: "The Last Light",
  blurb: "A lighthouse has gone dark and its keeper has vanished. A sealed letter may be the only lead.",
  theme: "inkwell",
  meaningModel: "potion-base-8M",
  meaningThreshold: 25,
  nodes,
  paths,
  comments,
  variables,
  portals: [{ id: "a17adc68-4271-4ba8-a310-8bb0d83f9e48", name: "The Study" }],
  startNodeId: "86ebb305-e0fe-4bb3-9c67-90ceb44842bb",
  errorMessages: ["Hmm. Try again."],
  replaceNode: false,
};
