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

const variables: Variable[] = [
  { id: "531683a5-c3c1-4592-a649-0ae79a382665", name: "accessLevel", type: VARIABLE_TYPE.NUMBER, initialValue: 0 },
  { id: "f2e5bd90-b43c-48c0-b467-43eda83f6ff1", name: "alias", type: VARIABLE_TYPE.TEXT, initialValue: "" },
  { id: "7d62ab6c-b83f-4cf2-9fb7-0abdd39bf2a8", name: "archive", type: VARIABLE_TYPE.MAP, valueType: VARIABLE_TYPE.NUMBER, initialValue: {} },
  { id: "d053e798-e6e6-4fd9-b89a-9f412d372e79", name: "selection", type: VARIABLE_TYPE.TEXT, initialValue: "" },
];

const nodes: Node[] = [
  {
    id: "3a64b38d-e6a2-4c27-9441-f8bec70e5d81",
    position: { x: 0, y: 0 },
    width: 300,
    height: 150,
    data: {
      name: "Emergency login",
      pathType: PATH_TYPE.TEXT,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "NEXUS-7 // EMERGENCY RECOVERY", bold: true }] },
          { type: "paragraph", children: [{ text: "STATION MERIDIAN: ORBIT DECAY DETECTED" }] },
          { type: "paragraph", children: [{ text: "The last relay can transmit one of two records from the evacuation. Both will burn with the station. Register an operator alias to assume control." }] },
        ],
      },
      onExit: [
        {
          actions: [
            { variable: "f2e5bd90-b43c-48c0-b467-43eda83f6ff1", action: ACTION.SET, value: "{{response}}" },
          ],
        },
      ],
    },
  },
  {
    id: "59661178-c59a-404d-98de-3f35010bb7fe",
    position: { x: 0, y: 250 },
    width: 300,
    height: 150,
    data: {
      name: "Command menu",
      pathType: PATH_TYPE.BUTTON,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "OPERATOR: {{alias}}  |  CLEARANCE: {{accessLevel}}", bold: true }] },
          { type: "paragraph", children: [{ text: "ARCHIVE REGISTRY: {{archive}}" }] },
          {
            type: "conditional",
            children: [
              {
                type: "branch",
                conditions: [{ variable: "lastNode", comparator: COMPARATOR.EQUAL_TO, value: "a0f20ee8-00a9-450f-8e9a-d8aaea71a946" }],
                children: [{ type: "paragraph", children: [{ text: "SCAN VERIFIED. Vault operation is now authorised." }] }],
              },
              {
                type: "branch",
                conditions: [{ variable: "lastNode", comparator: COMPARATOR.EQUAL_TO, value: "ae16f876-a885-462a-921f-ab1afb85a82f" }],
                children: [{ type: "paragraph", children: [{ text: "ACCESS FAILED. A local scan will restore clearance." }] }],
              },
              { type: "branch", conditions: [], children: [{ type: "paragraph", children: [{ text: "AWAITING COMMAND." }] }] },
            ],
          },
          { type: "paragraph", children: [{ text: "The rescue relay is waiting. Run the local systems scan to unlock the vault, or request vault access now." }] },
        ],
      },
      pathOptions: {
        buttons: [
          { id: "scan", label: "SCAN_NETWORK" },
          { id: "vault", label: "ACCESS_VAULT" },
          { id: "disconnect", label: "ABORT_TRANSMISSION" },
        ],
      },
    },
  },
  {
    id: "99298bd1-b286-4a3f-a2dc-c62c208764b2",
    position: { x: 0, y: 500 },
    width: 300,
    data: {
      pathType: PATH_TYPE.CONDITION,
      isForkNode: true,
    },
  },
  {
    id: "62f88070-7453-48a5-a06c-992b79e1d7d5",
    position: { x: -350, y: 750 },
    width: 300,
    data: {
      pathType: PATH_TYPE.CONDITION,
      isPortalRef: true,
      portalId: "e821c036-7d78-47b0-93ab-2dffb7b0e652",
    },
  },
  {
    id: "ae16f876-a885-462a-921f-ab1afb85a82f",
    position: { x: 350, y: 750 },
    width: 300,
    height: 150,
    data: {
      name: "Clearance required",
      pathType: PATH_TYPE.AUTO,
      delay: 500,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "ACCESS DENIED // 0x00F3", bold: true }] },
          { type: "paragraph", children: [{ text: "Vault sealed by emergency protocol. Clearance {{accessLevel}} / 2. A systems scan verifies the relay. Returning to menu." }] },
        ],
      },
    },
  },
  {
    id: "a0f20ee8-00a9-450f-8e9a-d8aaea71a946",
    position: { x: -350, y: 250 },
    width: 300,
    height: 150,
    data: {
      name: "Read archive registry",
      pathType: PATH_TYPE.AUTO,
      delay: 1500,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "SYSTEMS SCAN COMPLETE", bold: true }] },
          { type: "paragraph", children: [{ text: "Life signs: 0. Evacuation pods: launched. Relay bandwidth: enough for just one surviving record." }] },
          { type: "paragraph", children: [{ text: "REGISTRY: {{archive}}" }] },
          { type: "paragraph", children: [{ text: "Emergency clearance granted. The two records cannot both be saved." }] },
        ],
      },
      // On enter populates the map before this node renders. Repeating the scan is safe.
      onEnter: [
        {
          actions: [
            { variable: "531683a5-c3c1-4592-a649-0ae79a382665", action: ACTION.SET, value: 2 },
            { variable: "7d62ab6c-b83f-4cf2-9fb7-0abdd39bf2a8", key: "manifest", action: ACTION.SET, value: 12408 },
            { variable: "7d62ab6c-b83f-4cf2-9fb7-0abdd39bf2a8", key: "voices", action: ACTION.SET, value: 99216 },
          ],
        },
      ],
    },
  },
  {
    id: "69c8b944-1900-4a9e-b6f0-0ba659e85348",
    position: { x: 0, y: 1000 },
    width: 300,
    height: 150,
    data: {
      name: "Relay report",
      pathType: PATH_TYPE.TEXT,
      isEndNode: true,
      content: {
        children: [
          { type: "paragraph", children: [{ text: "SESSION TERMINATED", bold: true }] },
          {
            type: "conditional",
            children: [
              { type: "branch", conditions: [{ variable: "d053e798-e6e6-4fd9-b89a-9f412d372e79", comparator: COMPARATOR.EQUAL_TO, value: "manifest" }], children: [{ type: "paragraph", children: [{ text: "RESCUE CONTROL: manifest verified. We have every passenger’s identity. We can reunite the families." }] }, { type: "paragraph", children: [{ text: "Voice archive lost. Their words will never reach home." }] }] },
              { type: "branch", conditions: [{ variable: "d053e798-e6e6-4fd9-b89a-9f412d372e79", comparator: COMPARATOR.EQUAL_TO, value: "voices" }], children: [{ type: "paragraph", children: [{ text: "RESCUE CONTROL: recordings received. We can hear the people who called for help." }] }, { type: "paragraph", children: [{ text: "Passenger manifest lost. Rescue teams must reconstruct the names." }] }] },
              { type: "branch", conditions: [], children: [{ type: "paragraph", children: [{ text: "TRANSMISSION ABORTED. Meridian falls below the horizon. Neither archive reaches the rescue relay." }] }] },
            ],
          },
          { type: "paragraph", children: [{ text: "OPERATOR: {{alias}}  |  COMMANDS: {{turns}}" }] },
          { type: "paragraph", children: [{ text: "SIGNAL LOST." }] },
        ],
      },
    },
  },
  // Portal: CORE_VAULT
  {
    id: "63d7e7cc-5e5a-461d-8249-db7ed5d93282",
    position: { x: 700, y: 500 },
    width: 300,
    height: 150,
    data: {
      name: "Inspect the archives",
      pathType: PATH_TYPE.AUTO,
      delay: 1000,
      isPortalEntry: true,
      portalMembership: "e821c036-7d78-47b0-93ab-2dffb7b0e652",
      content: {
        children: [
          { type: "paragraph", children: [{ text: "CORE_VAULT CONNECTED", bold: true }] },
          { type: "paragraph", children: [{ text: "MANIFEST: {{archive.manifest}} bytes. Names, pod allocations, destination coordinates." }] },
          { type: "paragraph", children: [{ text: "VOICES: {{archive.voices}} bytes. The station’s final personal messages." }] },
        ],
      },
    },
  },
  {
    id: "d00c10c8-e2df-41b8-b7cc-3d6670e70a06",
    position: { x: 700, y: 750 },
    width: 300,
    height: 150,
    data: {
      name: "Select surviving record",
      pathType: PATH_TYPE.BUTTON,
      portalMembership: "e821c036-7d78-47b0-93ab-2dffb7b0e652",
      content: {
        children: [
          { type: "paragraph", children: [{ text: "RELAY: one packet accepted. No retries. {{alias}}, select what the rescue teams should receive." }] },
        ],
      },
      pathOptions: {
        buttons: [
          { id: "manifest", label: "TRANSMIT_MANIFEST" },
          { id: "voices", label: "TRANSMIT_VOICES" },
        ],
      },
      // Button responses are IDs matching the map keys. Keep the selection for the receipt.
      onExit: [{ actions: [{ variable: "d053e798-e6e6-4fd9-b89a-9f412d372e79", action: ACTION.SET, value: "{{response}}" }] }],
    },
  },
  {
    id: "a071997b-6bc3-42d3-8762-09b12d4a4734",
    position: { x: 700, y: 1000 },
    width: 300,
    height: 150,
    data: {
      name: "Transmission receipt",
      pathType: PATH_TYPE.CONDITION,
      isPortalExit: true,
      portalMembership: "e821c036-7d78-47b0-93ab-2dffb7b0e652",
      content: {
        children: [
          { type: "paragraph", children: [{ text: "EXTRACTION COMPLETE", bold: true }] },
          { type: "paragraph", children: [{ text: "RELAY ACK: {{selection}} // {{archive[selection]}} bytes received." }] },
          { type: "paragraph", children: [{ text: "Remaining storage will be lost. Closing the vault." }] },
        ],
      },
    },
  },
];

const paths: Path[] = [
  // Main graph
  { id: "6da9319b-3182-460a-b0fc-cae5170a106a", source: "3a64b38d-e6a2-4c27-9441-f8bec70e5d81", target: "59661178-c59a-404d-98de-3f35010bb7fe", data: { conditions: [] } },
  { id: "76342722-bbff-49c2-b4a8-d9e4ce547856", source: "59661178-c59a-404d-98de-3f35010bb7fe", target: "a0f20ee8-00a9-450f-8e9a-d8aaea71a946", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "scan" }] } },
  { id: "330b35cb-8fe2-406d-b389-b1a851ce57dc", source: "59661178-c59a-404d-98de-3f35010bb7fe", target: "99298bd1-b286-4a3f-a2dc-c62c208764b2", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "vault" }] } },
  { id: "5d3f5ee8-9220-455b-92c8-a4a130fab6e4", source: "a0f20ee8-00a9-450f-8e9a-d8aaea71a946", target: "59661178-c59a-404d-98de-3f35010bb7fe", data: { conditions: [] } },
  { id: "714dbe74-e709-4ff3-8a76-efe8ffd4e878", source: "99298bd1-b286-4a3f-a2dc-c62c208764b2", target: "62f88070-7453-48a5-a06c-992b79e1d7d5", data: { conditions: [{ variable: "531683a5-c3c1-4592-a649-0ae79a382665", comparator: COMPARATOR.GEQ_TO, value: 2 }] } },
  { id: "bd3d8440-fbc3-4a2c-9c03-bfbb16f40582", source: "99298bd1-b286-4a3f-a2dc-c62c208764b2", target: "ae16f876-a885-462a-921f-ab1afb85a82f", data: { conditions: [{ variable: "531683a5-c3c1-4592-a649-0ae79a382665", comparator: COMPARATOR.LESS_THAN, value: 2 }] } },
  { id: "c9263fef-c41c-4ee8-b821-8ead281647b8", source: "ae16f876-a885-462a-921f-ab1afb85a82f", target: "59661178-c59a-404d-98de-3f35010bb7fe", data: { conditions: [] } },
  { id: "290f0783-dee7-40b3-8a4a-36b11df73a90", source: "62f88070-7453-48a5-a06c-992b79e1d7d5", target: "69c8b944-1900-4a9e-b6f0-0ba659e85348", data: { conditions: [] } },
  { id: "22586040-8bb7-4aa5-a8cd-e4605b171dcd", source: "59661178-c59a-404d-98de-3f35010bb7fe", target: "69c8b944-1900-4a9e-b6f0-0ba659e85348", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "disconnect" }] } },
  // Portal: CORE_VAULT
  { id: "ee8eecc4-ad94-4a07-98b7-92df460cc069", source: "63d7e7cc-5e5a-461d-8249-db7ed5d93282", target: "d00c10c8-e2df-41b8-b7cc-3d6670e70a06", data: { conditions: [] } },
  { id: "ab6f6940-a8ba-47b1-a112-8e9ffc90c64d", source: "d00c10c8-e2df-41b8-b7cc-3d6670e70a06", target: "a071997b-6bc3-42d3-8762-09b12d4a4734", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "voices" }] } },
  { id: "7b0631fd-611b-4dab-bc4c-cceeff97a89f", source: "d00c10c8-e2df-41b8-b7cc-3d6670e70a06", target: "a071997b-6bc3-42d3-8762-09b12d4a4734", data: { conditions: [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "manifest" }] } },
];

const comments: StoryComment[] = [
  {
    id: "dceac7e5-404f-4290-9e70-0a94b9075312",
    position: { x: 390, y: 0 },
    width: 340,
    height: 120,
    color: COMMENT_COLOR.YELLOW,
    text: "Save the player's reply\nOn exit saves {{response}} (what the player typed) in alias. Use {{alias}} in later text to show their chosen name.",
  },
  {
    id: "e0499f27-8798-4682-9830-2f7226c4ea1d",
    position: { x: -740, y: 250 },
    width: 350,
    height: 150,
    color: COMMENT_COLOR.BLUE,
    text: "Maps and numbers\nOn enter sets accessLevel to 2 and stores the two file sizes in the archive Map. {{archive}} shows both entries. Format maps and numbers in Story settings > Advanced.",
  },
  {
    id: "d5f05f7b-18c9-4638-9679-a94ff08d5895",
    position: { x: 420, y: 500 },
    width: 330,
    height: 150,
    color: COMMENT_COLOR.GREEN,
    text: "Fork and previous node\nThe vault opens if accessLevel is at least 2. Otherwise, the player returns to the menu. The menu uses lastNode to show a message after a scan or refusal.",
  },
  {
    id: "1807d8d6-326b-4829-a3ce-c1f4b29648ce",
    position: { x: -440, y: 1000 },
    width: 335,
    height: 135,
    color: COMMENT_COLOR.PINK,
    text: "Conditional ending\nThe final report changes based on selection (or if the player aborted). {{turns}} counts replies that move the story forward, not automatic steps.",
  },
  {
    id: "ee74880b-e85f-498e-b2c0-fd72c03434d1",
    position: { x: 1120, y: 750 },
    width: 350,
    height: 145,
    color: COMMENT_COLOR.YELLOW,
    text: "Read a map entry\nEach choice saves manifest or voices in selection. {{archive[selection]}} uses the saved choice to look up that record's size.",
    portalMembership: "e821c036-7d78-47b0-93ab-2dffb7b0e652",
  },
];

export const phosphorStory: Story = {
  title: "Terminal Access",
  blurb: "A dying orbital station. One working relay. Which record will survive?",
  theme: "phosphor",
  numberFormat: { thousands: "," },
  mapFormat: { keySeparator: " = ", separator: " | ", empty: "[REGISTRY NOT LOADED]" },
  nodes,
  paths,
  comments,
  variables,
  portals: [{ id: "e821c036-7d78-47b0-93ab-2dffb7b0e652", name: "CORE_VAULT" }],
  startNodeId: "3a64b38d-e6a2-4c27-9441-f8bec70e5d81",
  errorMessages: ["INVALID INPUT. Try again."],
  replaceNode: false,
};
