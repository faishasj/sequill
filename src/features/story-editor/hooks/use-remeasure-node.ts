import { useCallback } from "react";
import { useStoreApi, useUpdateNodeInternals } from "@xyflow/react";

const queues = new WeakMap<object, Set<string>>();

export const useRemeasureNode = () => {
  // useStoreApi returns a different object to each component; getState is the same for the whole canvas.
  const { getState } = useStoreApi();
  const updateNodeInternals = useUpdateNodeInternals();

  return useCallback(
    (id: string) => {
      const queue = queues.get(getState);
      if (queue) {
        queue.add(id);
        return;
      }
      const ids = new Set([id]);
      queues.set(getState, ids);
      queueMicrotask(() => {
        queues.delete(getState);
        updateNodeInternals([...ids]);
      });
    },
    [getState, updateNodeInternals],
  );
};
