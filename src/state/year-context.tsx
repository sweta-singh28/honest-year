"use client";

import { createContext, useContext, useEffect, useMemo, useReducer, useRef, type Dispatch, type ReactNode } from "react";
import { initialState, yearReducer, type YearAction, type YearState } from "./year-state";

const STORAGE_KEY = "honest-year";

interface YearContextValue {
  state: YearState;
  dispatch: Dispatch<YearAction>;
}

const YearContext = createContext<YearContextValue | null>(null);

function loadSaved(): YearState | null {
  try {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    return saved ? { ...initialState, ...(JSON.parse(saved) as YearState) } : null;
  } catch {
    return null;
  }
}

/** Keeps the year in this browser tab only. Closing the tab removes it. */
export function YearProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(yearReducer, initialState);
  const hasLoaded = useRef(false);

  useEffect(() => {
    if (!hasLoaded.current) {
      hasLoaded.current = true;
      const saved = loadSaved();
      if (saved) dispatch({ type: "restored", state: saved });
      return;
    }
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage can be full or blocked. The app still works, it just won't survive a reload.
    }
  }, [state]);

  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <YearContext.Provider value={value}>{children}</YearContext.Provider>;
}

export function useYear(): YearContextValue {
  const value = useContext(YearContext);
  if (!value) throw new Error("useYear must be used inside YearProvider");
  return value;
}
