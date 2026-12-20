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

import { STAGE_BACKDROP } from "./example-art";

const customCss = `
/* Lighting: the current scene's tags sit on <body>, so each scene sets the beam. */
@property --beam {
  syntax: "<color>";
  inherits: true;
  initial-value: rgba(255, 244, 214, 0.35);
}
@property --beam-size {
  syntax: "<percentage>";
  inherits: true;
  initial-value: 38%;
}

body { transition: --beam 1.2s ease, --beam-size 1.2s ease; }

body[data-tags~="spotlight"] { --beam: rgba(255, 244, 214, 0.35); --beam-size: 38%; }
body[data-tags~="warm"] { --beam: rgba(255, 196, 120, 0.45); --beam-size: 55%; }
body[data-tags~="dim"] { --beam: rgba(150, 170, 210, 0.18); --beam-size: 26%; }
body[data-tags~="scene"] { --beam: rgba(214, 60, 60, 0.32); --beam-size: 46%; }
body[data-tags~="blackout"] { --beam: rgba(0, 0, 0, 0); --beam-size: 10%; }

#stage::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(ellipse var(--beam-size) 60% at 50% 35%, var(--beam), transparent 70%);
}

/* The shipped Spotlight theme already supplies the delayed-scene cue. */

/* Tags are classes on each scene's text: the performance reads warmer. */
.node.scene { color: #f6dcd2; }

/* The entry under the beam rises into place; the line before it has already gone. */
.node.current { animation: rise 0.6s ease-out; }
@keyframes rise { from { opacity: 0; transform: translateY(8px); } }

/* Variables sit on <body>: data-var-* for selectors, --var-* for numbers in calc(). */
@property --nerve {
  syntax: "<percentage>";
  inherits: true;
  initial-value: 0%;
}
body { --nerve: calc(var(--var-confidence) * 33.34%); transition: --nerve 0.8s ease; }

body::before,
body::after {
  position: fixed;
  top: 20px;
  z-index: 20;
  transition: opacity 0.6s ease;
}
body::before {
  content: "";
  right: 24px;
  width: 120px;
  height: 4px;
  margin-top: 7px;
  background: linear-gradient(to right, #e9c98a var(--nerve), rgba(240, 236, 224, 0.15) 0);
}
body::after {
  content: "NERVE";
  right: 152px;
  font-size: 11px;
  letter-spacing: 0.2em;
  color: rgba(240, 236, 224, 0.55);
}
body[data-var-confidence="0"]::before,
body[data-var-confidence="0"]::after { opacity: 0; }
body[data-var-confidence="3"]::before { box-shadow: 0 0 10px #e9c98a; }

/* Prose tags: the director is a voice from the dark, wherever they speak. */
.director { color: #e9c98a; }

/* A tagged paragraph: the stage direction reads like a lighting cue. */
p.cue {
  margin-top: 10px;
  font-size: 0.75em;
  letter-spacing: 0.25em;
  text-transform: uppercase;
  color: rgba(240, 236, 224, 0.55);
}

/* A tag and a variable together: the last word sounds how it was delivered. */
body[data-var-delivery="whisper"] .echo { font-size: 0.85em; letter-spacing: 0.08em; opacity: 0.7; }
body[data-var-delivery="ring"] .echo { letter-spacing: 0.2em; text-shadow: 0 0 12px rgba(255, 220, 160, 0.8); }

/* Anchors pick out single scenes. */
.node[data-anchor="monologue"] p:first-child {
  text-align: center;
  font-size: 1.3em;
  letter-spacing: 0.02em;
}

body[data-anchor="curtain"] .node.current {
  animation: fade-out 3s ease-in 8s forwards;
}
@keyframes fade-out { to { opacity: 0.75; } }

/* Story-specific movement follows the same accessibility preference as the theme. */
@media (prefers-reduced-motion: reduce) {
  body, body::before, body::after { transition: none; }
  .node.current, body[data-anchor="curtain"] .node.current { animation: none; }
}
`;

const variables: Variable[] = [
  { id: "ab00cdc8-3c45-4422-adec-8293b2418faa", name: "confidence", type: VARIABLE_TYPE.NUMBER, initialValue: 0 },
  { id: "e4540d60-24a5-41b3-9359-4613aa713382", name: "characterName", type: VARIABLE_TYPE.TEXT, initialValue: "" },
  { id: "8c65442a-2475-4f0c-bbe9-3b770a9e368c", name: "delivery", type: VARIABLE_TYPE.TEXT, initialValue: "" },
];

const nodes: Node[] = [
  {
    id: "c3bf4ea7-502d-40b6-90bf-46637fe69062",
    position: { x: 0, y: 0 },
    width: 300,
    height: 150,
    data: {
      name: "Enter the stage",
      tags: ["spotlight"],
      pathType: PATH_TYPE.TEXT,
      picture: STAGE_BACKDROP,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "An empty stage. One light. Your mother used to play here before the theatre closed. Tonight, the company is holding auditions for its reopening.", italic: true }] },
          { type: "paragraph", children: [{ text: "“The role is the keeper of a ferry, telling a village why the last boat must leave without them. What name will you give the keeper?”", italic: true, tags: ["director"] }] },
        ],
      },
      onExit: [
        {
          actions: [
            { variable: "e4540d60-24a5-41b3-9359-4613aa713382", action: ACTION.SET, value: "{{response}}" },
          ],
        },
      ],
    },
  },
  {
    id: "d7d2251a-0884-40a8-ac56-62c39f1f4a2c",
    position: { x: 0, y: 250 },
    width: 300,
    height: 150,
    data: {
      name: "First direction",
      tags: ["spotlight"],
      pathType: PATH_TYPE.BUTTON,
      picture: STAGE_BACKDROP,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "“{{characterName}}. All right. We begin at the moment the keeper must decide who gets the last seat.”", italic: true, tags: ["director"] }] },
          { type: "paragraph", children: [{ text: "The only person in the stalls places a pencil beside her notebook. You can hear the ventilation stop." }] },
        ],
      },
      pathOptions: {
        buttons: [
          { id: "ready", label: "I am ready." },
          { id: "moment", label: "Give me a moment." },
        ],
      },
      onExit: [
        {
          conditions: [
            { variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "ready" },
          ],
          actions: [
            { variable: "ab00cdc8-3c45-4422-adec-8293b2418faa", action: ACTION.ADD, value: 2 },
          ],
        },
        {
          conditions: [
            { variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "moment" },
          ],
          actions: [
            { variable: "ab00cdc8-3c45-4422-adec-8293b2418faa", action: ACTION.ADD, value: 1 },
          ],
        },
      ],
    },
  },
  {
    id: "a8b27ba5-69b2-4765-808e-9e5ef851c04d",
    position: { x: 0, y: 500 },
    width: 300,
    data: {
      pathType: PATH_TYPE.CONDITION,
      isForkNode: true,
    },
  },
  {
    id: "02150936-83f2-4f85-84f4-b3cfdb6afa4e",
    position: { x: -350, y: 750 },
    width: 300,
    height: 150,
    data: {
      name: "Find your mark",
      tags: ["warm"],
      pathType: PATH_TYPE.AUTO,
      picture: STAGE_BACKDROP,
      delay: 1000,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "You step forward without hesitation. Warm light finds your face. For an instant, the empty stalls look full." }] },
        ],
      },
    },
  },
  {
    id: "32bcab06-f89b-4ace-a2bb-a16c86159732",
    position: { x: 350, y: 750 },
    width: 300,
    height: 150,
    data: {
      name: "Take a breath",
      tags: ["dim"],
      pathType: PATH_TYPE.AUTO,
      picture: STAGE_BACKDROP,
      delay: 1500,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "You take a breath and feel the old boards under your shoes. The light narrows. You begin when the room is quiet enough to hear you." }] },
        ],
      },
    },
  },
  {
    id: "c1d31842-9ecf-4fe6-885c-9f3197027bf7",
    position: { x: 0, y: 1000 },
    width: 300,
    data: {
      pathType: PATH_TYPE.CONDITION,
      isPortalRef: true,
      portalId: "d55e647e-7d3f-4e74-be20-c41ae059690d",
    },
  },
  {
    id: "a9cf14b9-d8d8-4735-bf3d-1afe708b9352",
    position: { x: 0, y: 1250 },
    width: 300,
    height: 150,
    data: {
      name: "The casting decision",
      anchor: "curtain",
      tags: ["blackout"],
      pathType: PATH_TYPE.TEXT,
      delay: 2000,
      isEndNode: true,
      picture: STAGE_BACKDROP,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "The director’s chair scrapes the floor." }] },
          {
            type: "conditional",
            children: [
              { type: "branch", conditions: [{ variable: "ab00cdc8-3c45-4422-adec-8293b2418faa", comparator: COMPARATOR.GEQ_TO, value: 3 }], children: [{ type: "paragraph", children: [{ text: "“That was brave, {{characterName}}. You found a choice, not just a speech. We start rehearsals Monday.”", italic: true, tags: ["director"] }] }] },
              { type: "branch", conditions: [{ variable: "8c65442a-2475-4f0c-bbe9-3b770a9e368c", comparator: COMPARATOR.EQUAL_TO, value: "whisper" }], children: [{ type: "paragraph", children: [{ text: "“That quiet line reached me. It may not carry to the balcony yet. Come back tomorrow; I want to hear it again.”", italic: true, tags: ["director"] }] }] },
              { type: "branch", conditions: [], children: [{ type: "paragraph", children: [{ text: "“There is something there. Keep the truth of the line, but let the silence around it work. I’d like a callback.”", italic: true, tags: ["director"] }] }] },
            ],
          },
          { type: "paragraph", tags: ["cue"], children: [{ text: "House lights rise. Curtain." }] },
        ],
      },
    },
  },
  // Portal: The Monologue
  {
    id: "b4e0009c-f6e5-4fc0-a83f-519bba1211e5",
    position: { x: 700, y: 500 },
    width: 300,
    height: 150,
    data: {
      name: "The ferry keeper",
      anchor: "monologue",
      tags: ["scene"],
      pathType: PATH_TYPE.AUTO,
      isPortalEntry: true,
      delay: 1200,
      portalMembership: "d55e647e-7d3f-4e74-be20-c41ae059690d",
      picture: STAGE_BACKDROP,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "“There is one seat left in the boat.”", italic: true }] },
          { type: "paragraph", children: [{ text: "“I could give it to my brother. I could give it to the child who came here alone. Or I could stay on this shore and let someone else choose.”" }] },
          { type: "paragraph", children: [{ text: "You remember your mother waiting in the wings, saying that the hardest thing on stage is to do nothing." }] },
        ],
      },
    },
  },
  {
    id: "71bca6ba-b982-4b5d-950c-e5b8cd4867be",
    position: { x: 700, y: 750 },
    width: 300,
    height: 150,
    data: {
      name: "Choose a delivery",
      tags: ["scene"],
      pathType: PATH_TYPE.BUTTON,
      delay: 2500,
      portalMembership: "d55e647e-7d3f-4e74-be20-c41ae059690d",
      picture: STAGE_BACKDROP,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "You look toward the empty seat. Your next words decide what the play is about: a private promise, or a public act of defiance. How will {{characterName}} say the last line?" }] },
        ],
      },
      pathOptions: {
        buttons: [
          { id: "whisper", label: "Whisper it." },
          { id: "ring", label: "Let it ring out." },
        ],
      },
      onExit: [
        {
          actions: [
            { variable: "8c65442a-2475-4f0c-bbe9-3b770a9e368c", action: ACTION.SET, value: "{{response}}" },
          ],
        },
        {
          conditions: [
            { variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "ring" },
          ],
          actions: [
            { variable: "ab00cdc8-3c45-4422-adec-8293b2418faa", action: ACTION.ADD, value: 1 },
          ],
        },
      ],
    },
  },
  {
    id: "0d4076b6-d9cd-4a88-890c-0b8feaa5bb5d",
    position: { x: 700, y: 1000 },
    width: 300,
    height: 150,
    data: {
      name: "The last line",
      tags: ["scene"],
      pathType: PATH_TYPE.CONDITION,
      isPortalExit: true,
      portalMembership: "d55e647e-7d3f-4e74-be20-c41ae059690d",
      picture: STAGE_BACKDROP,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "“Then let the child go. I will keep the light until morning.”", tags: ["echo"] }] },
          {
            type: "conditional",
            children: [
              { type: "branch", conditions: [{ variable: "8c65442a-2475-4f0c-bbe9-3b770a9e368c", comparator: COMPARATOR.EQUAL_TO, value: "whisper" }], children: [{ type: "paragraph", children: [{ text: "You speak as if there is only one person left to hear you." }] }] },
              { type: "branch", conditions: [], children: [{ type: "paragraph", children: [{ text: "The words carry all the way to the back row." }] }] },
            ],
          },
        ],
      },
    },
  },
];

const paths: Path[] = [
  // Main graph
  { id: "d5f28b2f-da9b-4745-9dba-ed56daad295e", source: "c3bf4ea7-502d-40b6-90bf-46637fe69062", target: "d7d2251a-0884-40a8-ac56-62c39f1f4a2c", data: { conditions: [] } },
  { id: "05975ad2-11dd-47ad-8e31-e00ad0ee90b7", source: "d7d2251a-0884-40a8-ac56-62c39f1f4a2c", target: "a8b27ba5-69b2-4765-808e-9e5ef851c04d", data: { conditions: [] } },
  { id: "6d7dca1d-2a7b-466f-afec-58246e246422", source: "a8b27ba5-69b2-4765-808e-9e5ef851c04d", target: "02150936-83f2-4f85-84f4-b3cfdb6afa4e", data: { conditions: [{ variable: "ab00cdc8-3c45-4422-adec-8293b2418faa", comparator: COMPARATOR.GEQ_TO, value: 2 }] } },
  { id: "a8b30700-f09a-489f-a428-ff27e9ddd04e", source: "a8b27ba5-69b2-4765-808e-9e5ef851c04d", target: "32bcab06-f89b-4ace-a2bb-a16c86159732", data: { conditions: [{ variable: "ab00cdc8-3c45-4422-adec-8293b2418faa", comparator: COMPARATOR.LESS_THAN, value: 2 }] } },
  { id: "fd3152a4-932d-4e15-ab20-b8c0e8fc0692", source: "02150936-83f2-4f85-84f4-b3cfdb6afa4e", target: "c1d31842-9ecf-4fe6-885c-9f3197027bf7", data: { conditions: [] } },
  { id: "b2ed59f0-77be-4aef-9940-1a3de2af4b02", source: "32bcab06-f89b-4ace-a2bb-a16c86159732", target: "c1d31842-9ecf-4fe6-885c-9f3197027bf7", data: { conditions: [] } },
  { id: "79aac747-af8b-4a92-8f57-a19c8d21a221", source: "c1d31842-9ecf-4fe6-885c-9f3197027bf7", target: "a9cf14b9-d8d8-4735-bf3d-1afe708b9352", data: { conditions: [] } },
  // Portal: The Monologue
  { id: "ca363605-7e7c-4800-975b-47534b68bd4b", source: "b4e0009c-f6e5-4fc0-a83f-519bba1211e5", target: "71bca6ba-b982-4b5d-950c-e5b8cd4867be", data: { conditions: [] } },
  { id: "3f9a0eba-06d1-4a2a-aff2-701ce859aa38", source: "71bca6ba-b982-4b5d-950c-e5b8cd4867be", target: "0d4076b6-d9cd-4a88-890c-0b8feaa5bb5d", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "whisper" }] } },
  { id: "b140d41c-b6d7-4d8f-b4ff-3679be843b6a", source: "71bca6ba-b982-4b5d-950c-e5b8cd4867be", target: "0d4076b6-d9cd-4a88-890c-0b8feaa5bb5d", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "ring" }] } },
];

const comments: StoryComment[] = [
  {
    id: "87b41c63-2d36-47c9-a47b-c56538954eb0",
    position: { x: -420, y: 0 },
    width: 355,
    height: 140,
    color: COMMENT_COLOR.YELLOW,
    text: "Name the character\nOn exit saves the reply in characterName. Use {{characterName}} to show that name in dialogue. Spotlight shows one scene at a time over the latest picture.",
  },
  {
    id: "c7af05e1-2047-4928-82f3-31653f683eb3",
    position: { x: 410, y: 250 },
    width: 355,
    height: 140,
    color: COMMENT_COLOR.GREEN,
    text: "Actions and lighting\nBeing ready adds 2 to confidence; asking for a moment adds 1. The fork chooses a scene. Custom CSS uses the warm or dim tag to change the lighting.",
  },
  {
    id: "81ad22ca-a57b-4b7e-94cb-42fcf488ca03",
    position: { x: -415, y: 1000 },
    width: 340,
    height: 115,
    color: COMMENT_COLOR.BLUE,
    text: "Portal\nBoth preparation scenes lead into The Monologue. Double-click the portal to edit that part of the story. Its exit leads to the casting decision.",
  },
  {
    id: "8f5bea1b-c17b-4a72-b249-af8351eb4019",
    position: { x: 410, y: 1250 },
    width: 360,
    height: 145,
    color: COMMENT_COLOR.PINK,
    text: "Anchors and variables\nThe curtain anchor lets Custom CSS fade just this scene. confidence affects the NERVE meter and casting result. delivery changes how the final line looks.",
  },
  {
    id: "8db80633-d1bc-4ab8-b3b1-d1f0a1290156",
    position: { x: 1120, y: 500 },
    width: 340,
    height: 150,
    color: COMMENT_COLOR.YELLOW,
    text: "Tags and Custom CSS\nThe scene tag makes lighting red. Text tags style the director's speech, the echo of the final line and stage directions (cue). The monologue anchor styles the opening line.",
    portalMembership: "d55e647e-7d3f-4e74-be20-c41ae059690d",
  },
  {
    id: "36fa3286-d197-421a-947b-ed0d79a5b662",
    position: { x: 1120, y: 1000 },
    width: 340,
    height: 125,
    color: COMMENT_COLOR.GREEN,
    text: "Remembering the delivery\nOn exit saves whisper or ring in delivery. Ring also adds 1 to confidence. Both choices lead to the same node, but its text and style change with delivery.",
    portalMembership: "d55e647e-7d3f-4e74-be20-c41ae059690d",
  },
];

export const spotlightStory: Story = {
  title: "The Audition",
  blurb: "The theatre where your mother once performed is reopening. Make a character your own in a single audition.",
  theme: "spotlight",
  nodes,
  paths,
  comments,
  variables,
  portals: [{ id: "d55e647e-7d3f-4e74-be20-c41ae059690d", name: "The Monologue" }],
  startNodeId: "c3bf4ea7-502d-40b6-90bf-46637fe69062",
  errorMessages: ["Please answer."],
  replaceNode: false,
  customCss,
};
