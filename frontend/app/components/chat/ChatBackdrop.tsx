"use client";

import PatternWaves from "../bits/PatternWaves";
import { useTheme } from "../../lib/theme";

/**
 * A quiet version of the landing page's Pattern Waves for behind the conversation:
 * smaller, dimmer steel-blue dots drifting slowly, ignoring the cursor so it never
 * competes with the messages. Fades out at the edges, so the header and composer
 * sit on plain navy.
 */
export function ChatBackdrop() {
  const { palette } = useTheme();
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
      <PatternWaves
        preset="ocean"
        light={-59}
        spacing={12}
        markSize={0.7}
        speed={0.22}
        color={palette.steel}
        backgroundColor="transparent"
        opacity={0.35}
        fade="edges"
        fadeSize={0.6}
        interactive={false}
      />
    </div>
  );
}
