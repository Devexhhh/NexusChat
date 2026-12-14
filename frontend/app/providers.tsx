"use client";

import { useEffect } from "react";
import { MotionConfig } from "motion/react";
import { useTheme } from "./lib/theme";

type SystemBarsPlugin = { setStyle?: (o: { style: "LIGHT" | "DARK" }) => Promise<unknown> };

/**
 * Keeps the browser UI colour (mobile address bar) in step with the saved theme, and in the
 * Android app sets the status/navigation bar icons to suit it (dark icons on the light theme).
 */
function ThemeColorSync() {
  const { palette, theme } = useTheme();
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", palette.ink);
    const bars = (window as { Capacitor?: { Plugins?: { SystemBars?: SystemBarsPlugin } } }).Capacitor?.Plugins?.SystemBars;
    // Capacitor's naming: "DARK" means the bars sit on a dark background (light icons).
    bars?.setStyle?.({ style: theme.light ? "LIGHT" : "DARK" })?.catch(() => {});
  }, [palette.ink, theme.light]);
  return null;
}

/** Motion-based components honour the visitor's reduced-motion setting. */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeColorSync />
      {children}
    </MotionConfig>
  );
}
