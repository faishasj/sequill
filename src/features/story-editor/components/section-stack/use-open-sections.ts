import { useCallback, useState } from "react";

export const useOpenSections = (initiallyCollapsed: string[]) => {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set(initiallyCollapsed));

  const isOpen = useCallback((key: string) => !collapsed.has(key), [collapsed]);
  const toggle = useCallback((key: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);
  const open = useCallback((key: string) => {
    setCollapsed((prev) => {
      if (!prev.has(key)) return prev;
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
  }, []);

  return { isOpen, toggle, open };
};
