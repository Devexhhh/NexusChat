"use client";

import { useEffect, useState } from "react";
import { NumberTicker } from "../magicui/number-ticker";
import ShinyText from "../bits/ShinyText";
import { healthUrl } from "../../lib/config";
import { useTheme } from "../../lib/theme";

type Stats = { rooms: number; people: number };

/**
 * Live room count from the server's /health endpoint. The request also wakes a
 * sleeping free-tier server, so it's warm by the time the visitor opens a room.
 */
export function LiveCount() {
  const { palette } = useTheme();
  const [stats, setStats] = useState<Stats | null>(null);
  const [waking, setWaking] = useState(false);

  useEffect(() => {
    const url = healthUrl();
    if (!url) return;
    let alive = true;
    const slow = setTimeout(() => alive && setWaking(true), 2500);

    fetch(url, { cache: "no-store" })
      .then(r => r.json())
      .then((d: Partial<Stats>) => {
        if (!alive) return;
        if (typeof d.rooms === "number" && typeof d.people === "number") setStats({ rooms: d.rooms, people: d.people });
      })
      .catch(() => {})
      .finally(() => {
        clearTimeout(slow);
        if (alive) setWaking(false);
      });

    return () => {
      alive = false;
      clearTimeout(slow);
    };
  }, []);

  let label: React.ReactNode;
  if (stats && stats.rooms > 0) {
    label = (
      <>
        <NumberTicker value={stats.rooms} className="tabular-nums text-cream" />
        {stats.rooms === 1 ? " room open right now" : " rooms open right now"}
      </>
    );
  } else if (stats) {
    label = "No rooms open right now. Start the first one.";
  } else if (waking) {
    label = "Waking the server, it naps when nobody's around";
  } else {
    label = "No sign-up. No history. No trace.";
  }

  return (
    <div className="inline-flex items-center gap-2.5 rounded-[3px] border border-line-strong bg-ink-deep/60 px-3.5 py-1.5 text-[0.8rem] text-steel backdrop-blur">
      <span
        className={`h-1.5 w-1.5 rounded-full ${stats && stats.rooms > 0 ? "live-dot bg-cream" : "bg-steel"}`}
        aria-hidden="true"
      />
      <span aria-live="polite">
        {stats ? label : <ShinyText text={String(label)} color={palette.steel} shineColor={palette.cream} speed={3} />}
      </span>
    </div>
  );
}
