import {
  ACTION,
  COMPARATOR,
  CONNECTIVE,
  PATH_TYPE,
  VARIABLE_TYPE,
  Story,
  Variable,
  Node,
  Path,
} from "@models";

const demoVariables: Variable[] = [
  { id: "variable1", name: "name", type: VARIABLE_TYPE.TEXT, initialValue: "" },
  { id: "variable2", name: "age", type: VARIABLE_TYPE.NUMBER, initialValue: 0 },
  {
    id: "variable3",
    name: "inventory",
    type: VARIABLE_TYPE.LIST,
    initialValue: ["torch", "dirt"],
  },
  {
    id: "variable4",
    name: "isHuman",
    type: VARIABLE_TYPE.BOOLEAN,
    initialValue: false,
  },
];

const demoNodes: Node[] = [
  {
    id: "node1",
    position: { x: 0, y: 0 },
    width: 300,
    height: 150,
    data: {
      pathType: PATH_TYPE.TEXT,
      content: {
        children: [
          {
            type: "paragraph",
            children: [
              {
                text: "TEST 1A: Text response (exact match), equal to condition",
                bold: true,
                underline: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: 'Previous state: {response: "{{response}}", name: "{{name}}", age: {{age}}, inventory: {{inventory}}, isHuman: {{isHuman}}}',
                italic: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "Type 'hello' to continue. It must be exact (no capitalisation or punctuation).",
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "Test values: 'Hello', 'hello.', ",
              },
              { text: "'hello'", bold: true },
            ],
          },
        ],
      },
      isEndNode: false,
      onEnter: [],
      onExit: [],
    },
  },
  {
    id: "node2",
    position: { x: 0, y: 200 },
    width: 300,
    height: 150,
    data: {
      pathType: PATH_TYPE.TEXT,
      content: {
        children: [
          {
            type: "paragraph",
            children: [
              {
                text: "TEST 1B: Text response (ignore capitalisation), equal to condition",
                bold: true,
                underline: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: 'Previous state: {response: "{{response}}", name: "{{name}}", age: {{age}}, inventory: {{inventory}}, isHuman: {{isHuman}}}',
                italic: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "The response must match 'hello' to continue, but the compiler will ignore capitalisation.",
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "Test values: 'hello.', ",
              },
              { text: "'Hello'", bold: true },
            ],
          },
        ],
      },
      isEndNode: false,
      pathOptions: {
        ignoreCapitalisation: true,
      },
    },
  },
  {
    id: "node3",
    position: { x: 0, y: 400 },
    width: 300,
    height: 150,
    data: {
      pathType: PATH_TYPE.TEXT,
      content: {
        children: [
          {
            type: "paragraph",
            children: [
              {
                text: "TEST 1C: Text response (ignore punctuation), equal to condition",
                bold: true,
                underline: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: 'Previous state: {response: "{{response}}", name: "{{name}}", age: {{age}}, inventory: {{inventory}}, isHuman: {{isHuman}}}',
                italic: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "The response must match 'hello' to continue, but the compiler will ignore punctuation.",
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "Test values: 'Hello.', ",
              },
              { text: "'hello.'", bold: true },
            ],
          },
        ],
      },
      isEndNode: false,
      pathOptions: {
        ignorePunctuation: true,
      },
    },
  },
  {
    id: "node4",
    position: { x: 0, y: 600 },
    width: 300,
    height: 150,
    data: {
      pathType: PATH_TYPE.TEXT,
      content: {
        children: [
          {
            type: "paragraph",
            children: [
              {
                text: "TEST 1D: Text response, not equal to condition",
                bold: true,
                underline: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: 'Previous state: {response: "{{response}}", name: "{{name}}", age: {{age}}, inventory: {{inventory}}, isHuman: {{isHuman}}}',
                italic: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "The text response must NOT be equal to 'hello' to continue.",
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "Test values: 'hello', ",
              },
              { text: "'not hello'", bold: true },
            ],
          },
        ],
      },
      isEndNode: false,
    },
  },
  {
    id: "node5",
    position: { x: 0, y: 800 },
    width: 300,
    height: 150,
    data: {
      pathType: PATH_TYPE.TEXT,
      content: {
        children: [
          {
            type: "paragraph",
            children: [
              {
                text: "TEST 1E: Text response, contains condition",
                bold: true,
                underline: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: 'Previous state: {response: "{{response}}", name: "{{name}}", age: {{age}}, inventory: {{inventory}}, isHuman: {{isHuman}}}',
                italic: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "The text response must contain 'hello' to continue.",
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "Test values: 'world', 'hellos', ",
              },
              { text: "'hello world'", bold: true },
            ],
          },
        ],
      },
      isEndNode: false,
    },
  },
  {
    id: "node6",
    position: { x: 0, y: 1000 },
    width: 300,
    height: 150,
    data: {
      pathType: PATH_TYPE.TEXT,
      content: {
        children: [
          {
            type: "paragraph",
            children: [
              {
                text: "TEST 1F: Text response, not contains condition",
                bold: true,
                underline: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: 'Previous state: {response: "{{response}}", name: "{{name}}", age: {{age}}, inventory: {{inventory}}, isHuman: {{isHuman}}}',
                italic: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "The text response must NOT contain 'hello' to continue.",
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "Test values: 'hello world', ",
              },
              { text: "'bye world'", bold: true },
            ],
          },
        ],
      },
      isEndNode: false,
    },
  },
  {
    id: "node7",
    position: { x: 0, y: 1200 },
    width: 300,
    height: 150,
    data: {
      pathType: PATH_TYPE.BUTTON,
      content: {
        children: [
          {
            type: "paragraph",
            children: [
              {
                text: "TEST 2A: Button response, equal to condition",
                bold: true,
                underline: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: 'Previous state: {response: "{{response}}", name: "{{name}}", age: {{age}}, inventory: {{inventory}}, isHuman: {{isHuman}}}',
                italic: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "Press the 'Right' button to continue.",
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "Test values: 'Wrong', ",
              },
              { text: "'Right'", bold: true },
            ],
          },
        ],
      },
      isEndNode: false,
      pathOptions: {
        buttons: [
          { id: "button1", label: "Wrong" },
          { id: "button2", label: "Right" },
        ],
      },
    },
  },
  {
    id: "node8",
    position: { x: 0, y: 1400 },
    width: 300,
    height: 150,
    data: {
      pathType: PATH_TYPE.BUTTON,
      content: {
        children: [
          {
            type: "paragraph",
            children: [
              {
                text: "TEST 2B: Button response, not equal to condition",
                bold: true,
                underline: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: 'Previous state: {response: "{{response}}", name: "{{name}}", age: {{age}}, inventory: {{inventory}}, isHuman: {{isHuman}}}',
                italic: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "Do NOT press the 'Right' button to continue.",
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "Test values: 'Right', ",
              },
              { text: "'Wrong'", bold: true },
            ],
          },
        ],
      },
      isEndNode: false,
      pathOptions: {
        buttons: [
          { id: "button1", label: "Wrong" },
          { id: "button2", label: "Right" },
        ],
      },
    },
  },
  {
    id: "node9",
    position: { x: 0, y: 1600 },
    width: 300,
    height: 150,
    data: {
      pathType: PATH_TYPE.TEXT,
      content: {
        children: [
          {
            type: "paragraph",
            children: [
              {
                text: "TEST 3A: OR connective",
                bold: true,
                underline: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: 'Previous state: {response: "{{response}}", name: "{{name}}", age: {{age}}, inventory: {{inventory}}, isHuman: {{isHuman}}}',
                italic: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "The text response must contain 'apple' or 'orange' to continue.",
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "Test values: 'banana', 'apples', ",
              },
              { text: "'apple'", bold: true },
            ],
          },
        ],
      },
      isEndNode: false,
    },
  },
  {
    id: "node10",
    position: { x: 0, y: 1800 },
    width: 300,
    height: 150,
    data: {
      pathType: PATH_TYPE.TEXT,
      content: {
        children: [
          {
            type: "paragraph",
            children: [
              {
                text: "TEST 3B: AND connective",
                bold: true,
                underline: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: 'Previous state: {response: "{{response}}", name: "{{name}}", age: {{age}}, inventory: {{inventory}}, isHuman: {{isHuman}}}',
                italic: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "The text response must contain 'apple' AND 'orange' to continue.",
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "Test values: 'apple', 'orange', ",
              },
              { text: "'apple orange'", bold: true },
            ],
          },
        ],
      },
      isEndNode: false,
    },
  },
  {
    id: "node11",
    position: { x: 0, y: 2000 },
    width: 300,
    height: 150,
    data: {
      pathType: PATH_TYPE.TEXT,
      content: {
        children: [
          {
            type: "paragraph",
            children: [
              {
                text: "TEST 3C: AND + OR connective",
                bold: true,
                underline: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: 'Previous state: {response: "{{response}}", name: "{{name}}", age: {{age}}, inventory: {{inventory}}, isHuman: {{isHuman}}}',
                italic: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "The text response must contain ('apple' AND 'orange') or ('pear' AND 'banana') to continue.",
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "Test values: 'apple pear', 'apple banana', 'orange pear', 'orange banana', ",
              },
              { text: "'pear banana'", bold: true },
            ],
          },
        ],
      },
      isEndNode: false,
    },
  },
  {
    id: "node12",
    position: { x: 0, y: 2200 },
    width: 300,
    height: 150,
    data: {
      pathType: PATH_TYPE.TEXT,
      content: {
        children: [
          {
            type: "paragraph",
            children: [
              {
                text: "TEST 4A: SET response to text variable",
                bold: true,
                underline: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: 'Previous state: {response: "{{response}}", name: "{{name}}", age: {{age}}, inventory: {{inventory}}, isHuman: {{isHuman}}}',
                italic: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "What is your name? The variable 'name' will be set to your response.",
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "Test values: ",
              },
              { text: "any", bold: true },
            ],
          },
        ],
      },
      isEndNode: false,
      onExit: [
        {
          actions: [
            {
              variable: "variable1",
              action: ACTION.SET,
              value: "{{response}}",
            },
          ],
        },
      ],
    },
  },
  {
    id: "node13",
    position: { x: 0, y: 2400 },
    width: 300,
    height: 150,
    data: {
      pathType: PATH_TYPE.TEXT,
      content: {
        children: [
          {
            type: "paragraph",
            children: [
              {
                text: "TEST 4B: APPEND response to text variable",
                bold: true,
                underline: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: 'Previous state: {response: "{{response}}", name: "{{name}}", age: {{age}}, inventory: {{inventory}}, isHuman: {{isHuman}}}',
                italic: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "The response will be appended to the 'name' variable.",
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "Test values: ",
              },
              { text: "any", bold: true },
            ],
          },
        ],
      },
      isEndNode: false,
      onExit: [
        {
          actions: [
            {
              variable: "variable1",
              action: ACTION.APPEND,
              value: "{{response}}",
            },
          ],
        },
      ],
    },
  },
  {
    id: "node14",
    position: { x: 0, y: 2600 },
    width: 300,
    height: 150,
    data: {
      pathType: PATH_TYPE.TEXT,
      content: {
        children: [
          {
            type: "paragraph",
            children: [
              {
                text: "TEST 5A: Text response, equal to number",
                bold: true,
                underline: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: 'Previous state: {response: "{{response}}", name: "{{name}}", age: {{age}}, inventory: {{inventory}}, isHuman: {{isHuman}}}',
                italic: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "The response must be the number 10 to continue.",
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "Test values: '0', '1', 'ten', ",
              },
              { text: "'10'", bold: true },
            ],
          },
        ],
      },
      isEndNode: false,
    },
  },
  {
    id: "node15",
    position: { x: 0, y: 2800 },
    width: 300,
    height: 150,
    data: {
      pathType: PATH_TYPE.TEXT,
      content: {
        children: [
          {
            type: "paragraph",
            children: [
              {
                text: "TEST 5B: Text response, not equal to number",
                bold: true,
                underline: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: 'Previous state: {response: "{{response}}", name: "{{name}}", age: {{age}}, inventory: {{inventory}}, isHuman: {{isHuman}}}',
                italic: true,
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "The response must NOT be the number 10 to continue",
              },
            ],
          },
          {
            type: "paragraph",
            children: [
              {
                text: "Test values: '9', '11', ",
              },
              { text: "'10'", bold: true },
            ],
          },
        ],
      },
      isEndNode: false,
    },
  },
];

const demoPaths: Path[] = [
  {
    id: "edge1",
    source: "node1",
    target: "node2",
    data: {
      conditions: [
        {
          variable: "response",
          comparator: COMPARATOR.EQUAL_TO,
          value: "hello",
        },
      ],
    },
  },
  {
    id: "edge2",
    source: "node2",
    target: "node3",
    data: {
      conditions: [
        {
          variable: "response",
          comparator: COMPARATOR.EQUAL_TO,
          value: "hello",
        },
      ],
    },
  },
  {
    id: "edge3",
    source: "node3",
    target: "node4",
    data: {
      conditions: [
        {
          variable: "response",
          comparator: COMPARATOR.EQUAL_TO,
          value: "hello",
        },
      ],
    },
  },
  {
    id: "edge4",
    source: "node4",
    target: "node5",
    data: {
      conditions: [
        {
          variable: "response",
          comparator: COMPARATOR.NOT_EQUAL_TO,
          value: "hello",
        },
      ],
    },
  },
  {
    id: "edge5",
    source: "node5",
    target: "node6",
    data: {
      conditions: [
        {
          variable: "response",
          comparator: COMPARATOR.CONTAINS,
          value: "hello",
        },
      ],
    },
  },
  {
    id: "edge6",
    source: "node6",
    target: "node7",
    data: {
      conditions: [
        {
          variable: "response",
          comparator: COMPARATOR.NOT_CONTAINS,
          value: "hello",
        },
      ],
    },
  },
  {
    id: "edge7",
    source: "node7",
    target: "node8",
    data: {
      conditions: [
        {
          variable: "response",
          comparator: COMPARATOR.EQUAL_TO,
          value: "button2",
        },
      ],
    },
  },
  {
    id: "edge8",
    source: "node8",
    target: "node9",
    data: {
      conditions: [
        {
          variable: "response",
          comparator: COMPARATOR.NOT_EQUAL_TO,
          value: "button2",
        },
      ],
    },
  },
  {
    id: "edge9",
    source: "node9",
    target: "node10",
    data: {
      conditions: [
        {
          variable: "response",
          comparator: COMPARATOR.CONTAINS,
          value: "apple",
        },
        {
          connective: CONNECTIVE.OR,
          variable: "response",
          comparator: COMPARATOR.CONTAINS,
          value: "orange",
        },
      ],
    },
  },
  {
    id: "edge10",
    source: "node10",
    target: "node11",
    data: {
      conditions: [
        {
          variable: "response",
          comparator: COMPARATOR.CONTAINS,
          value: "apple",
        },
        {
          connective: CONNECTIVE.AND,
          variable: "response",
          comparator: COMPARATOR.CONTAINS,
          value: "orange",
        },
      ],
    },
  },
  {
    id: "edge11",
    source: "node11",
    target: "node12",
    data: {
      conditions: [
        {
          variable: "response",
          comparator: COMPARATOR.CONTAINS,
          value: "apple",
        },
        {
          connective: CONNECTIVE.AND,
          variable: "response",
          comparator: COMPARATOR.CONTAINS,
          value: "orange",
        },
        {
          connective: CONNECTIVE.OR,
          variable: "response",
          comparator: COMPARATOR.CONTAINS,
          value: "pear",
        },
        {
          connective: CONNECTIVE.AND,
          variable: "response",
          comparator: COMPARATOR.CONTAINS,
          value: "banana",
        },
      ],
    },
  },
  {
    id: "edge12",
    source: "node12",
    target: "node13",
    data: { conditions: [] },
  },
  {
    id: "edge13",
    source: "node13",
    target: "node14",
    data: { conditions: [] },
  },
  {
    id: "edge14",
    source: "node14",
    target: "node15",
    data: {
      conditions: [
        { variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "10" },
      ],
    },
  },
];

export const demoStory: Story = {
  title: "Once Upon A Test",
  blurb: "A boring story to test the Sequill compiler.",
  nodes: demoNodes,
  paths: demoPaths,
  variables: demoVariables,
  startNodeId: "node1",
  errorMessages: ["Sorry, I didn't get that."],
  replaceNode: false,
};

export const minimalStory: Story = {
  title: "Minimal",
  blurb: "A minimal story.",
  nodes: [
    {
      id: "start",
      position: { x: 0, y: 0 },
      width: 100,
      height: 100,
      data: {
        pathType: PATH_TYPE.TEXT,
        content: {
          children: [
            { type: "paragraph", children: [{ text: "Hello {{name}}" }] },
          ],
        },
        isEndNode: false,
      },
    },
    {
      id: "end",
      position: { x: 0, y: 200 },
      width: 100,
      height: 100,
      data: {
        pathType: PATH_TYPE.TEXT,
        content: {
          children: [{ type: "paragraph", children: [{ text: "Done" }] }],
        },
        isEndNode: true,
      },
    },
  ],
  paths: [
    {
      id: "p1",
      source: "start",
      target: "end",
      data: { conditions: [] },
    },
  ],
  variables: [
    { id: "var1", name: "name", type: VARIABLE_TYPE.TEXT, initialValue: "" },
  ],
  startNodeId: "start",
  errorMessages: ["Try again."],
  replaceNode: false,
};
