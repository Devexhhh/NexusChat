"use client";

// Client wrappers so the server-rendered landing page can use the interactive pieces.
import Link from "next/link";
import BlurText from "../bits/BlurText";
import Magnet from "../bits/Magnet";
import SpotlightCard from "../bits/SpotlightCard";
import { BorderBeam } from "../magicui/border-beam";
import { alpha, useTheme } from "../../lib/theme";

export function HeroTitle({ text, className }: { text: string; className?: string }) {
  return (
    <div role="heading" aria-level={1} className={className}>
      <BlurText text={text} animateBy="words" direction="bottom" delay={90} stepDuration={0.45} trigger="load" className="justify-center" />
    </div>
  );
}

export function MagnetLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Magnet padding={60} magnetStrength={4} maxOffset={10}>
      <Link href={href} className={className}>
        {children}
      </Link>
    </Magnet>
  );
}

export function Tile({ children }: { children: React.ReactNode }) {
  const { palette } = useTheme();
  return (
    <SpotlightCard
      spotlightColor={alpha(palette.cream, 0.16)}
      spotlightSize={420}
      grain={0.25}
      className="h-full"
      style={
        {
          "--spotlight-card-surface": alpha(palette.panel, 0.55),
          "--spotlight-card-border": alpha(palette.steel, 0.28),
          "--spotlight-card-shadow": "none",
          borderRadius: 8,
          padding: "1.75rem",
        } as React.CSSProperties
      }
    >
      {children}
    </SpotlightCard>
  );
}

export function Beam() {
  const { palette } = useTheme();
  return <BorderBeam size={220} duration={9} colorFrom={palette.cream} colorTo={palette.indigo} borderWidth={1.25} />;
}
