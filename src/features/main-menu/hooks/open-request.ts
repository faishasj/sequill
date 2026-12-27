let issued = 0;
let latest = 0;

/** Requests to open a story rank by when they were made; an unclaimed one supersedes nothing. */
export const newOpenRequest = () => {
  const request = ++issued;
  return {
    claim: () => {
      if (request < latest) return false;
      latest = request;
      return true;
    },
    isLatest: () => request === latest,
  };
};
