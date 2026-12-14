"use client";

import { memo, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { colorFor } from "../../lib/config";
import { useTheme } from "../../lib/theme";
import DecryptedText from "../bits/DecryptedText";
import GradualBlur from "../bits/GradualBlur";

type Line =
  | { kind: "msg"; who: string; text: string }
  | { kind: "sys"; text: string }
  | { kind: "typing"; who: string };

interface Script {
  room: string;
  people: string[];
  lines: { at: number; line: Line }[];
}

const ME = "You";

const SCRIPTS: Script[] = [
  {
    room: "quiet-otter-42",
    people: [ME, "Maya", "Jun"],
    lines: [
      { at: 400, line: { kind: "sys", text: "Maya joined" } },
      { at: 1200, line: { kind: "msg", who: "Maya", text: "slides are up — can you both check slide 4?" } },
      { at: 2000, line: { kind: "sys", text: "Jun joined" } },
      { at: 2600, line: { kind: "typing", who: "Jun" } },
      { at: 4000, line: { kind: "msg", who: "Jun", text: "the chart axis still says 2023" } },
      { at: 5200, line: { kind: "msg", who: ME, text: "good catch, fixing it now" } },
      { at: 6600, line: { kind: "msg", who: "Maya", text: "perfect. that's everything, thanks both" } },
      { at: 8000, line: { kind: "sys", text: "Jun left" } },
      { at: 8700, line: { kind: "sys", text: "Maya left" } },
    ],
  },
  {
    room: "sunny-heron-17",
    people: [ME, "Theo"],
    lines: [
      { at: 400, line: { kind: "sys", text: "Theo joined" } },
      { at: 1300, line: { kind: "msg", who: "Theo", text: "door code for tonight is 4471" } },
      { at: 2400, line: { kind: "msg", who: ME, text: "got it. see you at 8" } },
      { at: 3200, line: { kind: "typing", who: "Theo" } },
      { at: 4500, line: { kind: "msg", who: "Theo", text: "bring the good speaker" } },
      { at: 5900, line: { kind: "msg", who: ME, text: "already in the bag" } },
      { at: 7200, line: { kind: "sys", text: "Theo left" } },
    ],
  },
];

type Phase = "playing" | "dissolving" | "closed";

const REDUCED = "(prefers-reduced-motion: reduce)";

function subscribeReduced(cb: () => void) {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

// Memoised so the demo's frequent re-renders don't restart the decrypt effect.
const RoomTitle = memo(function RoomTitle({ room }: { room: string }) {
  return (
    <DecryptedText
      text={room}
      animateOn="view"
      sequential
      speed={45}
      className="text-cream"
      encryptedClassName="text-steel"
      parentClassName="block truncate font-display text-[1.35rem] leading-tight"
    />
  );
});

export function HeroDemo() {
  const { palette } = useTheme();
  const [scriptIndex, setScriptIndex] = useState(0);
  const [shownState, setShown] = useState(0);
  const [phaseState, setPhase] = useState<Phase>("playing");
  const reduced = useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
  const listRef = useRef<HTMLOListElement>(null);

  const script = SCRIPTS[scriptIndex];

  // With reduced motion, show the whole conversation and never dissolve it.
  const shown = reduced ? script.lines.length : shownState;
  const phase: Phase = reduced ? "playing" : phaseState;

  useEffect(() => {
    if (reduced) return;

    const timers: ReturnType<typeof setTimeout>[] = [];

    script.lines.forEach((l, i) => timers.push(setTimeout(() => setShown(i + 1), l.at)));

    const end = script.lines[script.lines.length - 1].at;
    timers.push(setTimeout(() => setPhase("dissolving"), end + 1400));
    timers.push(setTimeout(() => setPhase("closed"), end + 1400 + 2200));
    timers.push(
      setTimeout(() => {
        setShown(0);
        setPhase("playing");
        setScriptIndex(i => (i + 1) % SCRIPTS.length);
      }, end + 1400 + 2200 + 2600),
    );

    return () => timers.forEach(clearTimeout);
  }, [script, reduced]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: reduced ? "auto" : "smooth" });
  }, [shown, reduced]);

  // Typing lines only show while they're the latest line.
  const played = script.lines.slice(0, shown);
  const visible = played.filter((l, i, arr) => l.line.kind !== "typing" || i === arr.length - 1);

  // Who is in the room right now, worked out from the join/leave lines.
  const present = new Set<string>([ME]);
  for (const { line } of played) {
    if (line.kind !== "sys") continue;
    const [who, verb] = line.text.split(" ");
    if (verb === "joined") present.add(who);
    if (verb === "left") present.delete(who);
  }
  if (phase !== "playing") present.clear();
  const typingNow = played.at(-1)?.line.kind === "typing" ? (played.at(-1)!.line as { who: string }).who : null;

  return (
    <div className="frame w-full overflow-hidden text-left" aria-hidden="true">
      {/* Window chrome */}
      <div className="flex items-center gap-4 border-b hairline px-4 py-2.5">
        <div className="flex gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-steel/40" />
          <span className="h-2.5 w-2.5 rounded-full bg-steel/40" />
          <span className="h-2.5 w-2.5 rounded-full bg-steel/40" />
        </div>
        <div className="mx-auto flex h-6 min-w-0 max-w-xs flex-1 items-center justify-center rounded-[3px] bg-ink/70 px-3 text-[0.72rem] text-steel">
          <span className="truncate">nexus.chat/chat?room={script.room}</span>
        </div>
        <div className="w-10" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[11.5rem_1fr]">
        {/* People rail */}
        <aside className="hidden border-r hairline p-4 sm:block">
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-steel">In this room</p>
          <ul className="mt-3 space-y-2.5">
            {[...present].map(name => (
              <li key={name} className="flex items-center gap-2 text-[0.85rem] animate-rise">
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-[3px] text-[0.65rem] font-semibold ${name === ME ? "text-ink" : "on-tint"}`}
                  style={{ background: name === ME ? palette.cream : colorFor(name) }}
                >
                  {name[0]}
                </span>
                <span className="truncate">{name}</span>
                {typingNow === name && <span className="ml-auto text-[0.7rem] text-steel">typing</span>}
              </li>
            ))}
          </ul>
        </aside>

        {/* Conversation */}
        <div className="flex min-w-0 flex-col">
          <div className="flex items-center justify-between gap-4 border-b hairline px-5 py-3">
            <div className="min-w-0">
              <RoomTitle key={script.room} room={script.room} />
              <p className="text-[0.78rem] text-steel">
                {phase === "closed"
                  ? "Closed"
                  : phase === "dissolving"
                    ? "You left"
                    : present.size === 1
                      ? "Just you"
                      : `${present.size} people here`}
              </p>
            </div>
            <span
              className={`h-2 w-2 shrink-0 rounded-full transition-colors duration-700 ${
                phase === "playing" ? "live-dot bg-cream" : "bg-indigo"
              }`}
            />
          </div>

          <div className="relative h-[20rem] sm:h-[22rem]">
            <ol ref={listRef} className="flex h-full flex-col gap-2 overflow-hidden px-5 pt-10 pb-4">
              {visible.map(({ line }, i) => {
                const delay = phase === "dissolving" ? `${i * 90}ms` : undefined;
                const cls = phase === "playing" ? "animate-rise" : phase === "dissolving" ? "dissolve" : "opacity-0";
                const key = `${scriptIndex}-${i}`;

                if (line.kind === "sys") {
                  return (
                    <li key={key} className={`py-1 text-center text-[0.75rem] text-steel ${cls}`} style={{ animationDelay: delay }}>
                      {line.text}
                    </li>
                  );
                }

                if (line.kind === "typing") {
                  return (
                    <li key={key} className={`flex items-center gap-2 text-[0.8rem] text-steel ${cls}`} style={{ animationDelay: delay }}>
                      <span className="name-ink flex gap-1" style={{ color: colorFor(line.who) }}>
                        <span className="typing-dot" />
                        <span className="typing-dot" />
                        <span className="typing-dot" />
                      </span>
                      {line.who} is typing
                    </li>
                  );
                }

                const mine = line.who === ME;
                return (
                  <li
                    key={key}
                    className={`flex max-w-[85%] flex-col ${mine ? "items-end self-end" : "items-start"} ${cls}`}
                    style={{ animationDelay: delay }}
                  >
                    {!mine && (
                      <span className="name-ink mb-1 px-0.5 text-[0.72rem] font-semibold" style={{ color: colorFor(line.who) }}>
                        {line.who}
                      </span>
                    )}
                    <span
                      className={`rounded-[6px] px-3 py-1.5 text-[0.9rem] leading-snug ${
                        mine ? "bg-cream text-ink" : "border hairline bg-panel text-cream"
                      }`}
                    >
                      {line.text}
                    </span>
                  </li>
                );
              })}
            </ol>

            {/* Older lines soften as they scroll away. */}
            <GradualBlur position="top" target="parent" height="4.5rem" strength={1.6} curve="bezier" />

            {phase === "closed" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center px-8 text-center animate-rise">
                <p className="font-display text-3xl">{script.room} is gone.</p>
                <p className="mt-2 max-w-[30ch] text-[0.9rem] text-steel">
                  Everyone left, so the room and its messages were deleted.
                </p>
              </div>
            )}
          </div>

          <div className="border-t hairline px-4 py-3">
            <div className="flex h-9 items-center justify-between rounded-[3px] border hairline bg-ink/60 px-3 text-[0.82rem] text-steel">
              {phase === "playing" ? "Write a message" : "This room has closed"}
              <span className="text-[0.68rem] uppercase tracking-[0.1em]">Enter</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
