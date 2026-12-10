"use client";

import MoltenMetal from "../bits/MoltenMetal";

/**
 * React Bits Molten Metal behind the whole page: glowing indigo and steel ribbons
 * with a cream-hot core, drifting slowly and warming up where the cursor passes.
 * It's fixed to the window, so it stays put while the content scrolls over it.
 */
export function HeroBackdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
      <MoltenMetal
        colors={["#3e4882", "#6a7fa3"]}
        coreColor="#ddd2be"
        backgroundColor="transparent"
        speed={0.3}
        brightness={1.1}
        haze={0.7}
        grain={0.04}
        mouseStrength={0.4}
      />
      {/* Keep text readable over the brightest part of the screen. */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_42%_30%_at_50%_50%,rgb(11_16_51/0.7),rgb(11_16_51/0.3)_60%,transparent_100%)]" />
    </div>
  );
}
