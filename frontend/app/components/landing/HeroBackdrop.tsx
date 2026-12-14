"use client";

import MoltenMetal from "../bits/MoltenMetal";
import { useTheme } from "../../lib/theme";

/**
 * React Bits Molten Metal behind the whole page: glowing ribbons in the
 * theme's accent colours with a hot core, drifting slowly and warming up where the cursor passes.
 * It's fixed to the window, so it stays put while the content scrolls over it.
 */
export function HeroBackdrop() {
  const { theme } = useTheme();
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
      <MoltenMetal
        key={theme.id}
        colors={theme.metal.colors}
        coreColor={theme.metal.core}
        lightMode={theme.light}
        backgroundColor="transparent"
        speed={0.3}
        brightness={1.1}
        haze={0.7}
        grain={0.04}
        mouseStrength={0.4}
      />
      {/* Keep text readable over the brightest part of the screen. */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_42%_30%_at_50%_50%,color-mix(in_srgb,var(--color-ink)_70%,transparent),color-mix(in_srgb,var(--color-ink)_30%,transparent)_60%,transparent_100%)]" />
    </div>
  );
}
