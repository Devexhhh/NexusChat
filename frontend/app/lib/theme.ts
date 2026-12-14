"use client";

import { useCallback, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { EVENT, STORAGE_KEY, THEMES, isTheme, type ThemeId } from "./themes";

export { THEMES, THEME_IDS, type Theme, type ThemeId, type Palette } from "./themes";

function read(): ThemeId {
  const t = document.documentElement.getAttribute("data-theme");
  return isTheme(t) ? t : "navy";
}

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return;
    apply(isTheme(e.newValue) ? e.newValue : "navy", false);
  };
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function apply(id: ThemeId, persist = true) {
  const root = document.documentElement;
  if (id === "navy") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", id);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEMES[id].palette.ink);
  if (persist) {
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {}
  }
  window.dispatchEvent(new Event(EVENT));
}

const REVEAL_MS = 650;

/**
 * Switch theme with a circular reveal that grows from `origin` (View Transitions API).
 * Only the old page is a still snapshot; the new side is live, so the remounted WebGL
 * backgrounds draw straight into the reveal. Browsers without the API get a short colour cross-fade instead;
 * visitors who prefer reduced motion get an instant switch.
 */
function switchTheme(id: ThemeId, origin?: { x: number; y: number }) {
  if (id === read()) return;
  const root = document.documentElement;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { ready: Promise<void> };
  };

  if (reduce) return apply(id);

  if (!doc.startViewTransition) {
    root.classList.add("theme-fade");
    apply(id);
    window.setTimeout(() => root.classList.remove("theme-fade"), 450);
    return;
  }

  const x = origin?.x ?? window.innerWidth - 40;
  const y = origin?.y ?? 40;
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

  // The update must finish synchronously: the browser pauses rendering (and rAF) until it does.
  const transition = doc.startViewTransition(() => {
    flushSync(() => apply(id));
  });
  transition.ready
    .then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: REVEAL_MS, easing: "cubic-bezier(0.65, 0, 0.35, 1)", pseudoElement: "::view-transition-new(root)" },
      );
    })
    .catch(() => {});
}

/** The active theme. Server render (and the first client render) is always navy. */
export function useTheme() {
  const id = useSyncExternalStore(subscribe, read, () => "navy" as ThemeId);
  const setTheme = useCallback((next: ThemeId, origin?: { x: number; y: number }) => switchTheme(next, origin), []);
  return { id, theme: THEMES[id], palette: THEMES[id].palette, setTheme };
}

/** `#rrggbb` plus an alpha, as an rgba() string, for components that want a solid string. */
export function alpha(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
