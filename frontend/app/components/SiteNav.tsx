"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ArrowRight } from "lucide-react";
import PillNav, { type PillNavItem } from "./bits/PillNav";
import { Wordmark } from "./Wordmark";
import { ThemePicker } from "./ThemePicker";
import { alpha, useTheme } from "../lib/theme";
import { IN_APP_UA } from "../lib/themes";

const noop = () => () => {};
/** True inside the Windows or Android app (never on the server render). */
function useInApp() {
  return useSyncExternalStore(noop, () => IN_APP_UA.test(navigator.userAgent), () => false);
}

const SECTIONS = ["how", "privacy", "questions"] as const;

/** Highlights the section currently in view (only on the landing page). */
function useActiveSection(enabled: boolean) {
  const [active, setActive] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!enabled) return;
    const els = SECTIONS.map(id => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    if (!els.length) return;
    const seen = new Map<string, boolean>();
    const io = new IntersectionObserver(
      entries => {
        entries.forEach(e => seen.set(e.target.id, e.isIntersecting));
        const first = SECTIONS.find(id => seen.get(id));
        setActive(first ? `#${first}` : undefined);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    els.forEach(el => io.observe(el));
    return () => io.disconnect();
  }, [enabled]);

  return active;
}

function useScrolled() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return scrolled;
}

/**
 * Site navigation: wordmark, a React Bits PillNav in the middle and the main action
 * on the right. On the landing page the links scroll to sections and follow your
 * position; elsewhere they lead back to the landing page.
 */
export function SiteNav({ onLanding = false, cta = true }: { onLanding?: boolean; cta?: boolean }) {
  const active = useActiveSection(onLanding);
  const { palette } = useTheme();
  const scrolled = useScrolled();
  const inApp = useInApp();
  const base = onLanding ? "" : "/";

  const items: PillNavItem[] = [
    { label: "How it works", href: `${base}#how` },
    { label: "Privacy", href: `${base}#privacy` },
    ...(inApp ? [] : [{ label: "Get the app", href: `${base}#download` }]),
    { label: "Questions", href: `${base}#questions` },
  ];

  const navProps = {
    items,
    activeHref: onLanding ? (active ?? "") : undefined,
    defaultActiveIndex: -1,
    linkComponent: onLanding ? "a" : Link,
    theme: "dark",
    layout: "joined",
    size: "md",
    surface: "glass",
    itemStyle: "plain",
    hoverEffect: "glide",
    indicator: "dot",
    highlightColor: palette.cream,
    highlightTextColor: palette.ink,
    textColor: palette.cream,
    barColor: alpha(palette.panel, 0.78),
    ariaLabel: "Main",
    style: {
      "--pn-edge": alpha(palette.steel, 0.3),
      "--pn-rim": alpha(palette.cream, 0.06),
      "--pn-shadow": "0 18px 40px -22px var(--color-shadow)",
      "--pn-row-hover": alpha(palette.steel, 0.14),
      "--pn-tile": `linear-gradient(180deg, color-mix(in srgb, ${palette.indigo} 22%, ${palette.panel}) 0%, ${palette.panel} 100%)`,
      fontFamily: "var(--font-sans)",
    } as React.CSSProperties,
  } satisfies React.ComponentProps<typeof PillNav>;

  return (
    <header className="sticky top-0 z-40 pt-[var(--sa-top)]">
      {/* Turns into a blurred bar once the page scrolls, so content never fights the nav. */}
      <div
        className={`pointer-events-none absolute inset-0 border-b bg-ink/90 backdrop-blur-xl transition-[opacity,border-color] duration-500 ${
          scrolled ? "border-line opacity-100" : "border-transparent opacity-0"
        }`}
        aria-hidden="true"
      />
      <div className="relative mx-auto grid h-[4.5rem] max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-4 px-5 sm:px-8">
        <div className="justify-self-start">
          <Wordmark />
        </div>

        <div className="col-start-2 hidden md:block">
          <PillNav {...navProps} collapse="never" />
        </div>

        <div className="col-start-3 flex items-center gap-2 justify-self-end">
          <ThemePicker />
          {cta && (
            <Link href="/chat" className="btn btn-cream btn-sm group">
              <span className="hidden sm:inline">Open a room</span>
              <span className="sm:hidden">Start</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          )}
          {/* Phones: the same nav, folded into a menu button that opens a panel to the left. */}
          <div className="md:hidden">
            <PillNav
              {...navProps}
              collapse="always"
              className="data-[collapsed]:w-auto [&>[id]]:left-auto [&>[id]]:right-0 [&>[id]]:w-[13.5rem]"
            />
          </div>
        </div>
      </div>
    </header>
  );
}
