import {
  ACTION,
  COMPARATOR,
  PATH_TYPE,
  VARIABLE_TYPE,
  Story,
  StoryComment,
  COMMENT_COLOR,
  Variable,
  Node,
  Path,
} from "@models";

import { CLOCK_AVATAR } from "./example-art";

const variables: Variable[] = [
  { id: "c7dba8b1-ab4d-41bf-a3a3-81c733faaa74", name: "userName", type: VARIABLE_TYPE.TEXT, initialValue: "" },
  { id: "67b541cc-3c0d-428d-8535-009e9562a0ad", name: "looked", type: VARIABLE_TYPE.BOOLEAN, initialValue: false },
];

const nodes: Node[] = [
  {
    id: "ae9b97c3-438f-4297-858c-eb82871f72ae",
    position: { x: 0, y: 0 },
    width: 300,
    height: 150,
    data: {
      name: "Unknown number",
      pathType: PATH_TYPE.TEXT,
      picture: CLOCK_AVATAR,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "hey. you awake?" }] },
          { type: "paragraph", children: [{ text: "sorry. weird question, but what’s your name?" }] },
        ],
      },
      onExit: [
        {
          actions: [
            { variable: "c7dba8b1-ab4d-41bf-a3a3-81c733faaa74", action: ACTION.SET, value: "{{response}}" },
          ],
        },
      ],
    },
  },
  {
    id: "e2128d96-d1ee-4e6f-8f0f-3cb87840d947",
    position: { x: 0, y: 250 },
    width: 300,
    height: 150,
    data: {
      name: "Name confirmation",
      pathType: PATH_TYPE.AUTO,
      picture: CLOCK_AVATAR,
      delay: 700,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "{{userName}}. okay. got the right number." }] },
        ],
      },
    },
  },
  {
    id: "e39dc6ee-b335-49dc-83fa-edb30c90066f",
    position: { x: 0, y: 500 },
    width: 300,
    height: 150,
    data: {
      name: "The frozen clock",
      pathType: PATH_TYPE.AUTO,
      picture: CLOCK_AVATAR,
      delay: 1100,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "look at the time on your phone. it’s 2:17, right?" }] },
          { type: "paragraph", children: [{ text: "mine has been stuck there for eleven years." }] },
        ],
      },
    },
  },
  {
    id: "b19cea87-a038-4b18-ae43-f69a8a744c3c",
    position: { x: 0, y: 750 },
    width: 300,
    height: 150,
    data: {
      name: "The warning",
      pathType: PATH_TYPE.BUTTON,
      picture: CLOCK_AVATAR,
      delay: 900,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "there’s going to be a knock at your window. please don’t answer it." }] },
          { type: "paragraph", children: [{ text: "i know how that sounds." }] },
        ],
      },
      pathOptions: {
        buttons: [
          { id: "who", label: "who is this?" },
          { id: "stop", label: "how do you know that?" },
        ],
      },
    },
  },
  {
    id: "946915a0-13bb-48ba-ae54-c67dca4badcd",
    position: { x: -350, y: 1000 },
    width: 300,
    height: 150,
    data: {
      name: "The previous tenant",
      pathType: PATH_TYPE.AUTO,
      picture: CLOCK_AVATAR,
      delay: 600,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "i was the last person in that room. i heard it too." }] },
          { type: "paragraph", children: [{ text: "i looked. wish i could take that back." }] },
        ],
      },
    },
  },
  {
    id: "bc7515e3-b89d-4c1e-b4d5-efc43f3e36c6",
    position: { x: 350, y: 1000 },
    width: 300,
    height: 150,
    data: {
      name: "The trapped sender",
      pathType: PATH_TYPE.AUTO,
      picture: CLOCK_AVATAR,
      delay: 600,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "because i did exactly what you did, {{userName}}." }] },
          { type: "paragraph", children: [{ text: "then i looked. i couldn’t see the room from the inside anymore." }] },
        ],
      },
    },
  },
  {
    id: "6f43e91d-5378-4719-9931-f6f99013cdd6",
    position: { x: 0, y: 1250 },
    width: 300,
    height: 150,
    data: {
      name: "Four taps",
      pathType: PATH_TYPE.AUTO,
      picture: CLOCK_AVATAR,
      delay: 1000,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "three taps. then a fourth." }] },
          { type: "paragraph", children: [{ text: "don’t pull the curtains open even a little." }] },
        ],
      },
    },
  },
  {
    id: "425a175b-2052-4562-b570-4f7b8c94166e",
    position: { x: 0, y: 1500 },
    width: 300,
    height: 150,
    data: {
      name: "Look or listen",
      pathType: PATH_TYPE.BUTTON,
      picture: CLOCK_AVATAR,
      delay: 1300,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "please. i can see your lamp from here." }] },
          { type: "paragraph", children: [{ text: "leave the curtains closed, just until the clock changes." }] },
        ],
      },
      pathOptions: {
        buttons: [
          { id: "check", label: "Look out the window" },
          { id: "ignore", label: "Leave the curtains closed" },
        ],
      },
      onExit: [{
        conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "check" }],
        actions: [{ variable: "67b541cc-3c0d-428d-8535-009e9562a0ad", action: ACTION.SET, value: true }],
      }],
    },
  },
  {
    id: "1953cc16-7db4-4cac-a654-a6c532f24aec",
    position: { x: -350, y: 1750 },
    width: 300,
    data: {
      pathType: PATH_TYPE.CONDITION,
      isPortalRef: true,
      portalId: "b056c4e9-0362-4d7c-b34e-4e77fa7081dd",
    },
  },
  {
    id: "8d087875-83eb-4e58-bcab-50a808e73781",
    position: { x: 350, y: 1750 },
    width: 300,
    height: 150,
    data: {
      name: "The minute passes",
      pathType: PATH_TYPE.AUTO,
      picture: CLOCK_AVATAR,
      delay: 700,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "good. keep your eyes on the clock." }] },
          { type: "paragraph", children: [{ text: "2:18. it’s gone. it finally went away." }] },
        ],
      },
    },
  },
  {
    id: "070cfbeb-100e-4c37-a0bb-3c5ffbff8f32",
    position: { x: 0, y: 2000 },
    width: 300,
    height: 150,
    data: {
      name: "Last transmission",
      pathType: PATH_TYPE.AUTO,
      isEndNode: true,
      picture: CLOCK_AVATAR,
      delay: 1000,
      content: {
        children: [
          {
            type: "conditional",
            children: [
              { type: "branch", conditions: [{ variable: "67b541cc-3c0d-428d-8535-009e9562a0ad", comparator: COMPARATOR.EQUAL_TO, value: true }], children: [{ type: "paragraph", children: [{ text: "oh, {{userName}}. i’m so sorry." }] }, { type: "paragraph", children: [{ text: "i can see the room from the inside again." }] }, { type: "paragraph", children: [{ text: "your phone is out there now. the screen will still say 2:17. when you find a signal, warn the next person." }] }] },
              { type: "branch", conditions: [], children: [{ type: "paragraph", children: [{ text: "thank you for listening, {{userName}}." }] }, { type: "paragraph", children: [{ text: "the clock moved on my phone too. for the first time in eleven years." }] }, { type: "paragraph", children: [{ text: "[message not delivered]" }] }] },
            ],
          },
        ],
      },
    },
  },
  // Portal: The Window
  {
    id: "43c6db40-0520-4611-8661-d201f85df700",
    position: { x: 700, y: 1000 },
    width: 300,
    height: 150,
    data: {
      name: "The reflected room",
      pathType: PATH_TYPE.AUTO,
      isPortalEntry: true,
      portalMembership: "b056c4e9-0362-4d7c-b34e-4e77fa7081dd",
      picture: CLOCK_AVATAR,
      delay: 1000,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "nothing there, is there?" }] },
          { type: "paragraph", children: [{ text: "just your reflection." }] },
        ],
      },
    },
  },
  {
    id: "39d8ad55-8da0-464d-ba33-836fc3b8c4ad",
    position: { x: 700, y: 1250 },
    width: 300,
    height: 150,
    data: {
      name: "It doesn't blink",
      pathType: PATH_TYPE.AUTO,
      portalMembership: "b056c4e9-0362-4d7c-b34e-4e77fa7081dd",
      picture: CLOCK_AVATAR,
      delay: 1400,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "wait. close your eyes." }] },
          { type: "paragraph", children: [{ text: "is the reflection still looking at you?" }] },
        ],
      },
    },
  },
  {
    id: "d3f5af28-81fd-40bd-999f-3fff5565ea17",
    position: { x: 700, y: 1500 },
    width: 300,
    height: 150,
    data: {
      name: "The exchange",
      pathType: PATH_TYPE.CONDITION,
      isPortalExit: true,
      portalMembership: "b056c4e9-0362-4d7c-b34e-4e77fa7081dd",
      picture: CLOCK_AVATAR,
      delay: 1100,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "i’m sorry. i didn’t know it could switch places twice." }] },
          { type: "paragraph", children: [{ text: "whatever you do, don’t look behind you." }] },
        ],
      },
    },
  },
];

const paths: Path[] = [
  // Main graph
  { id: "8af0b360-cd31-4fc0-96f1-1362daba3e9b", source: "ae9b97c3-438f-4297-858c-eb82871f72ae", target: "e2128d96-d1ee-4e6f-8f0f-3cb87840d947", data: { conditions: [] } },
  { id: "84f328c0-91b6-4819-b476-d28b1f32812e", source: "e2128d96-d1ee-4e6f-8f0f-3cb87840d947", target: "e39dc6ee-b335-49dc-83fa-edb30c90066f", data: { conditions: [] } },
  { id: "013f699d-c1a5-46aa-ad2a-785c7cc31e47", source: "e39dc6ee-b335-49dc-83fa-edb30c90066f", target: "b19cea87-a038-4b18-ae43-f69a8a744c3c", data: { conditions: [] } },
  { id: "97c76455-7934-4b03-aad7-65c2c5f84cb9", source: "b19cea87-a038-4b18-ae43-f69a8a744c3c", target: "946915a0-13bb-48ba-ae54-c67dca4badcd", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "who" }] } },
  { id: "55577771-419c-4e6f-ae96-509449a5d25f", source: "b19cea87-a038-4b18-ae43-f69a8a744c3c", target: "bc7515e3-b89d-4c1e-b4d5-efc43f3e36c6", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "stop" }] } },
  { id: "2fdf7ed2-8d99-462d-986d-cfa3bdeda049", source: "946915a0-13bb-48ba-ae54-c67dca4badcd", target: "6f43e91d-5378-4719-9931-f6f99013cdd6", data: { conditions: [] } },
  { id: "be84cdc1-4abd-48b5-96bd-9f6c6451bd66", source: "bc7515e3-b89d-4c1e-b4d5-efc43f3e36c6", target: "6f43e91d-5378-4719-9931-f6f99013cdd6", data: { conditions: [] } },
  { id: "ac5734a7-d3b5-4c26-b3d4-bb213cc1ca43", source: "6f43e91d-5378-4719-9931-f6f99013cdd6", target: "425a175b-2052-4562-b570-4f7b8c94166e", data: { conditions: [] } },
  { id: "419d223f-1fc5-4b33-b9db-0cb99dd681d5", source: "425a175b-2052-4562-b570-4f7b8c94166e", target: "1953cc16-7db4-4cac-a654-a6c532f24aec", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "check" }] } },
  { id: "9a6a5a13-594e-4a38-8a83-a3c8f92e89f2", source: "425a175b-2052-4562-b570-4f7b8c94166e", target: "8d087875-83eb-4e58-bcab-50a808e73781", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "ignore" }] } },
  { id: "b6072a0f-6f4a-470d-8e7c-fba80c27526e", source: "1953cc16-7db4-4cac-a654-a6c532f24aec", target: "070cfbeb-100e-4c37-a0bb-3c5ffbff8f32", data: { conditions: [] } },
  { id: "a9beb182-dbcc-464a-bcec-8eded294d3f7", source: "8d087875-83eb-4e58-bcab-50a808e73781", target: "070cfbeb-100e-4c37-a0bb-3c5ffbff8f32", data: { conditions: [] } },
  // Portal: The Window
  { id: "e2ba28cd-c3c0-4b84-9abd-2a718f575780", source: "43c6db40-0520-4611-8661-d201f85df700", target: "39d8ad55-8da0-464d-ba33-836fc3b8c4ad", data: { conditions: [] } },
  { id: "43e8e4c7-25b5-49a6-a471-0678bd5b29d7", source: "39d8ad55-8da0-464d-ba33-836fc3b8c4ad", target: "d3f5af28-81fd-40bd-999f-3fff5565ea17", data: { conditions: [] } },
];

const comments: StoryComment[] = [
  {
    id: "aecec7ed-bd87-4297-9ef6-43d1105efd6d",
    position: { x: -390, y: 0 },
    width: 340,
    height: 115,
    color: COMMENT_COLOR.YELLOW,
    text: "Save the player's name\nOn exit saves what the player types ({{response}}) in userName. Use {{userName}} in a message to show their name.",
  },
  {
    id: "74002704-0245-46ee-bbe3-cee77158bf1e",
    position: { x: 400, y: 500 },
    width: 335,
    height: 150,
    color: COMMENT_COLOR.BLUE,
    text: "Message timing\nAuto nodes move on without a reply. A delay creates a typing pause. Chatter shows the node's picture as the sender's avatar.",
  },
  {
    id: "8bbc4fdf-5534-416e-86d8-1bef7e08477d",
    position: { x: -735, y: 1500 },
    width: 330,
    height: 125,
    color: COMMENT_COLOR.GREEN,
    text: "Remember a choice\nLooking out the window sets looked to true and opens The Window portal. Keeping the curtains closed skips it. The ending checks looked.",
  },
  {
    id: "0ec3ec6e-b308-4291-b5c9-f4a18542baa8",
    position: { x: 400, y: 2000 },
    width: 335,
    height: 130,
    color: COMMENT_COLOR.PINK,
    text: "Two endings\nThe final message changes depending on looked. Remember progress is off in Story settings, so the exported story starts over when the page is reloaded.",
  },
  {
    id: "01467d23-c38a-4d0a-9139-6815c22ea86c",
    position: { x: 1100, y: 1250 },
    width: 330,
    height: 120,
    color: COMMENT_COLOR.BLUE,
    text: "Messages inside a portal\nThese three nodes are inside The Window. Each waits before showing its message. After the final message, the story returns to the main graph.",
    portalMembership: "b056c4e9-0362-4d7c-b34e-4e77fa7081dd",
  },
];

export const chatterStory: Story = {
  title: "2:17 AM",
  blurb: "An unknown number texts you in the middle of the night. You probably shouldn\u2019t answer.",
  theme: "chatter",
  nodes,
  paths,
  comments,
  variables,
  portals: [{ id: "b056c4e9-0362-4d7c-b34e-4e77fa7081dd", name: "The Window" }],
  startNodeId: "ae9b97c3-438f-4297-858c-eb82871f72ae",
  errorMessages: ["??"],
  replaceNode: false,
  rememberProgress: false,
};
