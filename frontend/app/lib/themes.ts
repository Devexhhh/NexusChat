/** Theme data, shared by the server layout (boot script) and client components. */

export type ThemeId = "navy" | "blush" | "mono";

export interface Palette {
  ink: string;
  inkDeep: string;
  panel: string;
  indigo: string;
  steel: string;
  cream: string;
}

export interface Theme {
  id: ThemeId;
  label: string;
  light: boolean;
  /** The colours shown in the theme picker. */
  swatches: string[];
  palette: Palette;
  /** Molten Metal ribbons and their hot core. */
  metal: { colors: string[]; core: string };
  /** Resting colour of the dot grid behind the feature tabs. */
  dots: string;
}

/** Keep in step with the html[data-theme] blocks in globals.css. */
export const THEMES: Record<ThemeId, Theme> = {
  navy: {
    id: "navy",
    label: "Navy",
    light: false,
    swatches: ["#0b1033", "#3e4882", "#6a7fa3", "#ddd2be"],
    palette: { ink: "#0b1033", inkDeep: "#060920", panel: "#0f1640", indigo: "#3e4882", steel: "#6a7fa3", cream: "#ddd2be" },
    metal: { colors: ["#3e4882", "#6a7fa3"], core: "#ddd2be" },
    dots: "#1f2758",
  },
  blush: {
    id: "blush",
    label: "Blush",
    light: true,
    swatches: ["#FDE5EC", "#FCBAAD", "#E48586", "#916DB3"],
    palette: { ink: "#FDE5EC", inkDeep: "#FFF5F8", panel: "#FFF9FB", indigo: "#E48586", steel: "#7d5a9f", cream: "#4a2c5e" },
    metal: { colors: ["#E48586", "#916DB3"], core: "#FCBAAD" },
    dots: "#f5c3d1",
  },
  mono: {
    id: "mono",
    label: "Mono",
    light: false,
    swatches: ["#272829", "#61677A", "#D8D9DA", "#FFF6E0"],
    palette: { ink: "#272829", inkDeep: "#1d1e1f", panel: "#303133", indigo: "#61677A", steel: "#a2a7b4", cream: "#FFF6E0" },
    metal: { colors: ["#61677A", "#D8D9DA"], core: "#FFF6E0" },
    dots: "#3a3b3e",
  },
};

export const THEME_IDS = Object.keys(THEMES) as ThemeId[];
export const STORAGE_KEY = "nexus:theme";
export const EVENT = "nexus:theme";

export function isTheme(value: unknown): value is ThemeId {
  return typeof value === "string" && value in THEMES;
}

/**
 * Runs before first paint (inlined in <head>) so a saved theme never flashes navy.
 * Plain ES5 on purpose: it is serialised into the page as a string.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(
  STORAGE_KEY,
)});if(t&&${JSON.stringify(THEME_IDS)}.indexOf(t)>-1&&t!=="navy"){document.documentElement.setAttribute("data-theme",t);}}catch(e){}if(navigator.userAgent.indexOf("NexusApp/")>-1)document.documentElement.classList.add("in-app");})();`;

/** The Windows and Android apps add "NexusApp/<platform>" to their user agent. */
export const IN_APP_UA = /NexusApp\//;

