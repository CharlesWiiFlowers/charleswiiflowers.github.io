import rawConfig from "./config.json";

/* Typed access to `config.json`, the one file to edit for site-wide switches:
   the default theme, which theme families appear in the picker, and what each
   family brings along (particles style/colors, ambient easter eggs). */

export type ThemeMode = "system" | "light" | "dark";
export type ResolvedMode = "light" | "dark";
export type ParticleStyle = "stars" | "snow";

export interface ThemeFamilyConfig {
  label: string;
  themeColor: Record<ResolvedMode, string>;
  particles: {
    style: ParticleStyle;
    label: string;
    icon: { on: string; off: string };
    colors: Record<ResolvedMode, { particle: string; link: string }>;
  };
  /** Ids from `src/ambient/registry.ts` shown while this family is active. */
  ambientObjects: string[];
}

export interface SiteConfig {
  theme: {
    /** `<family>-<mode>`, e.g. "christmas-system". */
    default: string;
    /** Families offered in the theme picker, in display order. */
    families: string[];
  };
  families: Record<string, ThemeFamilyConfig>;
  particles: {
    /** Initial state for first-time visitors (reduced-motion still wins). */
    enabledByDefault: boolean;
  };
}

export const siteConfig = rawConfig as SiteConfig;

export const THEME_MODES: readonly ThemeMode[] = ["dark", "light", "system"];

const listedFamilies = siteConfig.theme.families.filter((id) => id in siteConfig.families);

// Falls back to every defined family so a misconfigured list never leaves the site without a theme.
export const themeFamilies: string[] =
  listedFamilies.length > 0 ? listedFamilies : Object.keys(siteConfig.families);
