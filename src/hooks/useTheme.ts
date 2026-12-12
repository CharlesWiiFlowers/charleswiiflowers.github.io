import { useCallback, useEffect, useState } from "react";
import {
  siteConfig,
  themeFamilies,
  type ResolvedMode,
  type ThemeMode,
} from "../data/siteConfig";

/** `<family>-<mode>`, e.g. "christmas-system". */
export type ThemePreference = string;
export type ResolvedTheme = ResolvedMode;

const STORAGE_KEY = "cosmic-place-theme";
const MODES: readonly ThemeMode[] = ["system", "light", "dark"];

export interface ParsedTheme {
  family: string;
  mode: ThemeMode;
}

function isMode(value: string): value is ThemeMode {
  return (MODES as readonly string[]).includes(value);
}

/** Parse a stored/selected value; legacy bare modes map onto the default family. */
export function parseTheme(value: string | null | undefined): ParsedTheme | null {
  if (!value) {
    return null;
  }
  if (isMode(value)) {
    return { family: defaultTheme().family, mode: value };
  }
  const dash = value.lastIndexOf("-");
  const family = value.slice(0, dash);
  const mode = value.slice(dash + 1);
  if (dash > 0 && themeFamilies.includes(family) && isMode(mode)) {
    return { family, mode };
  }
  return null;
}

function defaultTheme(): ParsedTheme {
  const [family = "original", mode = "system"] = (() => {
    const value = siteConfig.theme.default;
    const dash = value.lastIndexOf("-");
    return [value.slice(0, dash), value.slice(dash + 1)];
  })();
  return {
    family: themeFamilies.includes(family) ? family : themeFamilies[0],
    mode: isMode(mode) ? mode : "system",
  };
}

function getStoredPreference(): ParsedTheme {
  try {
    const parsed = parseTheme(localStorage.getItem(STORAGE_KEY));
    if (parsed) {
      return parsed;
    }
  } catch {
    /* storage unavailable — fall through to the configured default */
  }
  return defaultTheme();
}

function systemMode(): ResolvedTheme {
  if (typeof window !== "undefined" && window.matchMedia) {
    return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  }
  return "dark";
}

export function resolveTheme(mode: ThemeMode): ResolvedTheme {
  return mode === "system" ? systemMode() : mode;
}

function applyToDocument(family: string, resolved: ResolvedTheme) {
  const root = document.documentElement;
  root.setAttribute("data-season", family);
  root.setAttribute("data-theme", resolved);
  root.style.colorScheme = resolved;
  const color = siteConfig.families[family]?.themeColor[resolved];
  const meta = document.querySelector('meta[name="theme-color"]');
  if (color && meta) {
    meta.setAttribute("content", color);
  }
}

export function useTheme() {
  const [theme, setTheme] = useState<ParsedTheme>(() => getStoredPreference());
  const [resolved, setResolved] = useState<ResolvedTheme>(() => resolveTheme(getStoredPreference().mode));

  // Apply the resolved theme to <html> and persist the explicit preference.
  useEffect(() => {
    const next = resolveTheme(theme.mode);
    setResolved(next);
    applyToDocument(theme.family, next);
    try {
      localStorage.setItem(STORAGE_KEY, `${theme.family}-${theme.mode}`);
    } catch {
      /* storage unavailable — theme still applies for this session */
    }
  }, [theme]);

  // Follow the OS while the user stays on a "system" mode.
  useEffect(() => {
    if (theme.mode !== "system" || !window.matchMedia) {
      return;
    }
    const query = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = () => {
      const next: ResolvedTheme = query.matches ? "light" : "dark";
      setResolved(next);
      applyToDocument(theme.family, next);
    };
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, [theme]);

  const setPreference = useCallback((value: ThemePreference) => {
    const parsed = parseTheme(value);
    if (parsed) {
      setTheme(parsed);
    }
  }, []);

  return {
    preference: `${theme.family}-${theme.mode}` as ThemePreference,
    family: theme.family,
    mode: theme.mode,
    resolved,
    setPreference,
  };
}
