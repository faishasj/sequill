import { act } from "@testing-library/react";
import { Story } from "@models";
import { useStore } from "@store";
import { node } from "../fixtures/storyBuilder";

export const installEditorDom = (menuAPI: Partial<typeof window.menuAPI> = {}) => {
  global.ResizeObserver = class {
    observe = jest.fn();
    unobserve = jest.fn();
    disconnect = jest.fn();
  };
  window.matchMedia = jest.fn().mockReturnValue({ matches: false, addEventListener: jest.fn(), removeEventListener: jest.fn() });
  Element.prototype.scrollIntoView = jest.fn();
  Object.assign(window, {
    menuAPI: { updateUndoLabel: jest.fn(), updateRedoLabel: jest.fn(), saveUserData: jest.fn(), ...menuAPI },
  });
};

export const openStory = (story: Partial<Story> = {}) =>
  act(() => {
    useStore.setState(useStore.getInitialState(), true);
    const { story: blank, loadStory } = useStore.getState();
    loadStory({ ...blank, nodes: [node("start", "Start")], startNodeId: "start", ...story });
  });

export const undo = () => act(() => useStore.getState().undo());
