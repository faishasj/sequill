import type { StoryFileRead } from "../../../story-files";
import type { OpenRequest } from "./open-request";
import type { Opening } from "./opening-story";

export interface PickedStory {
  read: StoryFileRead;
  opening: Opening;
  request: OpenRequest;
}

type Receiver = (picked: PickedStory) => void;

let receiver: Receiver | null = null;

export const onStoryHandedOver = (next: Receiver) => {
  receiver = next;
  return () => {
    if (receiver === next) receiver = null;
  };
};

export const handOverStory = (picked: PickedStory) => {
  if (receiver) receiver(picked);
  else picked.opening.hide();
};
