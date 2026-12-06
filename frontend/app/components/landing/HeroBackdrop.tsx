"use client";

import MoltenMetal from "../bits/MoltenMetal";

/**
 * React Bits Molten Metal behind the first screen: glowing indigo and steel ribbons
 * with a cream-hot core, drifting slowly and warming up where the cursor passes.
 * It fades into the plain navy below, so the rest of the page stays calm.
 */
export function HeroBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-dvh min-h-[40rem] overflow-hidden" aria-hidden="true">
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
      {/* Keep the copy readable over the brightest part, and melt into the page below. */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_42%_30%_at_50%_50%,rgb(11_16_51/0.7),rgb(11_16_51/0.3)_60%,transparent_100%)]" />
      <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-b from-transparent to-ink" />
    </div>
  );
}
