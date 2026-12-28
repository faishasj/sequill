import { useStore } from "@store";

let issued = 0;
let latest = 0;

export interface OpenRequest {
  claim: () => boolean;
  /** False once a later request is claimed or any story loads. */
  isLatest: () => boolean;
}

/** Requests to open a story rank by when they were made; an unclaimed one supersedes nothing. */
export const newOpenRequest = (): OpenRequest => {
  const request = ++issued;
  let loadCount: number | null = null;
  return {
    claim: () => {
      if (request < latest) return false;
      latest = request;
      loadCount = useStore.getState().loadCount;
      return true;
    },
    isLatest: () => request === latest && useStore.getState().loadCount === loadCount,
  };
};

export const claimOpenRequest = (): OpenRequest => {
  const request = newOpenRequest();
  request.claim();
  return request;
};
