import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const STORAGE_KEY = "nalarkode-anim3d";

interface Animation3DContextValue {
  is3DEnabled: boolean;
  prefersReducedMotion: boolean;
  toggle3D: () => void;
}

const Animation3DContext = createContext<Animation3DContextValue | null>(null);

function getInitialReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getStoredPreference(): boolean | null {
  if (typeof window === "undefined") return null;
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    if (val === "on") return true;
    if (val === "off") return false;
  } catch {
    // Ignore storage errors (e.g. private browsing restrictions)
  }
  return null;
}

export function Animation3DProvider({ children }: { children: ReactNode }) {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(
    getInitialReducedMotion,
  );
  const [userOverride, setUserOverride] = useState<boolean | null>(getStoredPreference);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };

    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  const is3DEnabled = userOverride !== null ? userOverride : !prefersReducedMotion;

  const toggle3D = () => {
    const next = !is3DEnabled;
    setUserOverride(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? "on" : "off");
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <Animation3DContext.Provider value={{ is3DEnabled, prefersReducedMotion, toggle3D }}>
      {children}
    </Animation3DContext.Provider>
  );
}

export function useAnimation3D(): Animation3DContextValue {
  const ctx = useContext(Animation3DContext);
  if (!ctx) {
    throw new Error("useAnimation3D must be used within Animation3DProvider");
  }
  return ctx;
}
