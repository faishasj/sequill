import {
  DEFAULT_NEW_NODE,
  DEFAULT_NEW_STORY,
  newDefaultNode,
  NewNodeDefaults,
  NewStoryDefaults,
  Story,
} from "@models";

export const DEFAULT_STORY_TITLE = "Untitled";

export const newStory = (
  newNodes: NewNodeDefaults,
  newStories: NewStoryDefaults = DEFAULT_NEW_STORY,
  { title, theme = "inkwell" }: Pick<Partial<Story>, "title" | "theme"> = {},
): Story => {
  const startNode = newDefaultNode(newNodes);
  return {
    title: title?.trim() || DEFAULT_STORY_TITLE,
    nodes: [startNode],
    paths: [],
    variables: [],
    portals: [],
    startNodeId: startNode.id,
    replaceNode: false,
    theme,
    ...(newStories.meaningModel !== undefined && { meaningModel: newStories.meaningModel }),
    ...(newStories.meaningThreshold !== undefined && { meaningThreshold: newStories.meaningThreshold }),
    ...(newStories.typewriter && { typewriter: true }),
    ...(newStories.typewriterSpeed !== undefined && { typewriterSpeed: newStories.typewriterSpeed }),
    ...(newStories.rememberProgress === false && { rememberProgress: false }),
  };
};

export const initialStory: Story = newStory(DEFAULT_NEW_NODE);
