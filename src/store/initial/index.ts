import {
  DEFAULT_NEW_NODE,
  DEFAULT_NEW_STORY,
  newDefaultNode,
  NewNodeDefaults,
  NewStoryDefaults,
  Story,
} from "@models";

export const newStory = (newNodes: NewNodeDefaults, newStories: NewStoryDefaults = DEFAULT_NEW_STORY): Story => {
  const startNode = newDefaultNode(newNodes);
  return {
    title: "Untitled",
    nodes: [startNode],
    paths: [],
    variables: [],
    portals: [],
    startNodeId: startNode.id,
    replaceNode: false,
    theme: "inkwell",
    ...(newStories.meaningModel !== undefined && { meaningModel: newStories.meaningModel }),
    ...(newStories.meaningThreshold !== undefined && { meaningThreshold: newStories.meaningThreshold }),
    ...(newStories.typewriter && { typewriter: true }),
    ...(newStories.rememberProgress === false && { rememberProgress: false }),
  };
};

export const initialStory: Story = newStory(DEFAULT_NEW_NODE);
