"use client";

// Client wrappers so the server-rendered landing page can use the interactive pieces.
import Link from "next/link";
import BlurText from "../bits/BlurText";
import Magnet from "../bits/Magnet";
import SpotlightCard from "../bits/SpotlightCard";
import { BorderBeam } from "../magicui/border-beam";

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
  return (
    <SpotlightCard
      spotlightColor="rgba(221, 210, 190, 0.16)"
      spotlightSize={420}
      grain={0.25}
      className="h-full"
      style={
        {
          "--spotlight-card-surface": "rgba(15, 22, 64, 0.55)",
          "--spotlight-card-border": "rgba(106, 127, 163, 0.28)",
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
  return <BorderBeam size={220} duration={9} colorFrom="#ddd2be" colorTo="#3e4882" borderWidth={1.25} />;
}
