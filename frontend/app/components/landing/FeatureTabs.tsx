"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Check, Link2, LogOut } from "lucide-react";
import DotGrid from "../bits/DotGrid";
import DecryptedText from "../bits/DecryptedText";
import { colorFor } from "../../lib/config";
import { useTheme } from "../../lib/theme";

const TABS = [
  {
    title: "Open a room",
    body: "Type the name people will see and press one button. No account, no email, no password.",
  },
  {
    title: "Share the link",
    body: "Every room gets a code you can read aloud, like quiet-otter-42. The invite link drops people straight in.",
  },
  {
    title: "Talk in real time",
    body: "Messages, typing and who's here update instantly. Join late and the last 50 messages are waiting.",
  },
  {
    title: "Leave nothing behind",
    body: "When the last person leaves, the room and every message in it are deleted from the server.",
  },
];

const CYCLE_MS = 6500;

const REDUCED = "(prefers-reduced-motion: reduce)";
function subscribeReduced(cb: () => void) {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

export function FeatureTabs() {
  const { theme } = useTheme();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = useSyncExternalStore(subscribeReduced, () => window.matchMedia(REDUCED).matches, () => false);
  const auto = !paused && !reduced;

  useEffect(() => {
    if (!auto) return;
    const t = setTimeout(() => setActive(a => (a + 1) % TABS.length), CYCLE_MS);
    return () => clearTimeout(t);
  }, [active, auto]);

  return (
    <div
      className="grid gap-10 lg:grid-cols-[19rem_1fr] lg:gap-14"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div role="tablist" aria-label="How Nexus works" aria-orientation="vertical" className="flex flex-col">
        {TABS.map((t, i) => {
          const on = i === active;
          return (
            <button
              key={t.title}
              role="tab"
              id={`tab-${i}`}
              aria-selected={on}
              aria-controls="feature-panel"
              onClick={() => setActive(i)}
              onKeyDown={e => {
                if (e.key === "ArrowDown") setActive((i + 1) % TABS.length);
                if (e.key === "ArrowUp") setActive((i - 1 + TABS.length) % TABS.length);
              }}
              className="group relative border-l hairline py-4 pr-4 pl-6 text-left"
            >
              <span
                className={`absolute top-0 -left-px h-full w-px origin-top bg-cream ${on ? "" : "opacity-0"}`}
                style={on && auto ? { animation: `progress ${CYCLE_MS}ms linear both` } : undefined}
                aria-hidden="true"
              />
              <span className={`block text-[0.975rem] transition-colors ${on ? "text-cream" : "text-steel group-hover:text-cream"}`}>
                {t.title}
              </span>
              <span
                className={`grid transition-[grid-template-rows,opacity] duration-500 ${
                  on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                }`}
              >
                <span className="overflow-hidden">
                  <span className="mt-2 block text-[0.875rem] leading-relaxed text-steel">{t.body}</span>
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div
        id="feature-panel"
        role="tabpanel"
        aria-labelledby={`tab-${active}`}
        className="frame relative h-[24rem] overflow-hidden sm:h-[26rem]"
      >
        <div className="absolute inset-0 opacity-70">
          <DotGrid dotSize={2.5} gap={20} baseColor={theme.dots} activeColor={theme.palette.cream} proximity={110} shockRadius={180} />
        </div>
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,color-mix(in_srgb,var(--color-ink)_85%,transparent)_85%)]" />
        <div key={active} className="pointer-events-none relative flex h-full items-center justify-center p-6 animate-rise">
          <Panel index={active} />
        </div>
      </div>
    </div>
  );
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`pointer-events-auto w-full max-w-sm rounded-md border border-line-strong bg-ink/90 p-5 shadow-2xl backdrop-blur ${className}`}>
      {children}
    </div>
  );
}

function Panel({ index }: { index: number }) {
  if (index === 0) {
    return (
      <Card>
        <p className="text-[0.75rem] font-medium text-steel">Your name</p>
        <div className="mt-2 flex h-10 items-center rounded-[3px] border border-line-strong bg-ink-deep px-3 text-cream">
          Maya<span className="ml-px h-4 w-px animate-pulse bg-cream" />
        </div>
        <div className="btn btn-cream mt-4 w-full">Open a new room</div>
        <p className="mt-4 flex items-center gap-2 border-t hairline pt-3 text-[0.78rem] text-steel">
          <span className="h-1.5 w-1.5 rounded-full bg-ok" /> Server is ready
        </p>
      </Card>
    );
  }

  if (index === 1) {
    return (
      <Card className="text-center">
        <p className="text-[0.75rem] text-steel">Your room</p>
        <DecryptedText
          text="quiet-otter-42"
          animateOn="view"
          sequential
          speed={50}
          className="text-cream"
          encryptedClassName="text-steel"
          parentClassName="mt-1 block font-display text-[2.1rem] leading-tight"
        />
        <div className="mt-5 flex items-center gap-2 rounded-[3px] border border-line-strong bg-ink-deep p-1.5 pl-3 text-left text-[0.8rem] text-steel">
          <span className="truncate">nexus.chat/chat?room=quiet-otter-42</span>
          <span className="btn btn-cream btn-sm ml-auto shrink-0">
            <Check className="h-3.5 w-3.5" /> Copied
          </span>
        </div>
      </Card>
    );
  }

  if (index === 2) {
    const msgs = [
      { who: "Jun", text: "slides are up" },
      { who: "Ana", text: "on it, give me two minutes" },
    ];
    return (
      <Card className="space-y-2.5">
        {msgs.map(m => (
          <div key={m.text} className="flex items-start gap-2.5">
            <span
              className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-[3px] text-[0.7rem] font-semibold on-tint"
              style={{ background: colorFor(m.who) }}
            >
              {m.who[0]}
            </span>
            <div>
              <p className="name-ink text-[0.72rem] font-semibold" style={{ color: colorFor(m.who) }}>
                {m.who}
              </p>
              <p className="text-[0.9rem]">{m.text}</p>
            </div>
          </div>
        ))}
        <div className="flex justify-end">
          <span className="rounded-[6px] bg-cream px-3 py-1.5 text-[0.9rem] text-ink">perfect, thanks</span>
        </div>
        <p className="flex items-center gap-2 pt-1 text-[0.78rem] text-steel">
          <span className="name-ink flex gap-1" style={{ color: colorFor("Jun") }}>
            <span className="typing-dot" />
            <span className="typing-dot" />
            <span className="typing-dot" />
          </span>
          Jun is typing
        </p>
      </Card>
    );
  }

  return (
    <Card>
      <p className="flex items-center gap-2 text-[0.95rem] font-semibold">
        <LogOut className="h-4 w-4 text-steel" /> You&apos;re the last one here.
      </p>
      <p className="mt-1 text-[0.85rem] text-steel">Leaving closes the room and deletes its messages.</p>
      <div className="mt-4 flex gap-2">
        <span className="btn btn-cream btn-sm flex-1">Leave and close</span>
        <span className="btn btn-line btn-sm">Stay</span>
      </div>
      <p className="mt-4 flex items-center gap-2 border-t hairline pt-3 text-[0.78rem] text-steel">
        <Link2 className="h-3.5 w-3.5" /> The code quiet-otter-42 stops working too.
      </p>
    </Card>
  );
}
