import { useEffect, useState } from "react";
import { LOADING_DELAY } from "@utils";

export const useLoadingDelay = (loading: boolean): boolean => {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setLate(true), LOADING_DELAY);
    return () => {
      clearTimeout(timer);
      setLate(false);
    };
  }, [loading]);
  return loading && late;
};
