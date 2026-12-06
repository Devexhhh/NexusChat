"use client";

import { MotionConfig } from "motion/react";

/** Motion-based components honour the visitor's reduced-motion setting. */
export function Providers({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
