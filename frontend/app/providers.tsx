"use client";

import { useEffect } from "react";
import { MotionConfig } from "motion/react";
import { useTheme } from "./lib/theme";

/** Keeps the browser UI colour (mobile address bar) in step with the saved theme. */
function ThemeColorSync() {
  const { palette } = useTheme();
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", palette.ink);
  }, [palette.ink]);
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
