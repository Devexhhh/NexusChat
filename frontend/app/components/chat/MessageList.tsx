"use client";

import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import { Avatar } from "./Avatar";
import { colorFor } from "../../lib/config";
import type { ChatMessage } from "../../lib/useChat";

const GROUP_WINDOW = 3 * 60 * 1000;
const URL_RE = /(https?:\/\/[^\s<]+[^\s<.,:;"')\]!?])/g;

function time(ts: number) {
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function Linkified({ text }: { text: string }) {
  const parts = text.split(URL_RE);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <a key={i} href={p} target="_blank" rel="noopener noreferrer nofollow" className="break-all underline underline-offset-2">
            {p}
          </a>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}

interface Props {
  messages: ChatMessage[];
  me: string;
  empty: React.ReactNode;
}

export function MessageList({ messages, me, empty }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const [unseen, setUnseen] = useState(0);
  const lastCount = useRef(messages.length);

  function onScroll() {
    const el = ref.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    stick.current = nearBottom;
    if (nearBottom) setUnseen(0);
  }

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const added = messages.length - lastCount.current;
    lastCount.current = messages.length;
    const last = messages[messages.length - 1];
    const mineJustNow = last?.kind === "chat" && last.username === me;

    if (stick.current || mineJustNow) {
      el.scrollTop = el.scrollHeight;
      stick.current = true;
    } else if (added > 0) {
      setUnseen(n => n + added);
    }
  }, [messages, me]);

  // Keep pinned to the bottom when the container resizes (mobile keyboard, composer growing).
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      if (stick.current) el.scrollTop = el.scrollHeight;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  function jump() {
    const el = ref.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    setUnseen(0);
  }

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={ref}
        onScroll={onScroll}
        className="scroll-quiet h-full overflow-y-auto"
        role="log"
        aria-live="polite"
        aria-label="Messages"
      >
        <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-end px-4 py-6 sm:px-6">
          {messages.length === 0 ? (
            empty
          ) : (
            messages.map((m, i) => {
              if (m.kind === "system") {
                return (
                  <p key={m.id} className="my-3 text-center text-[0.8rem] text-steel animate-rise" title={time(m.ts)}>
                    {m.text}
                  </p>
                );
              }

              const prev = messages[i - 1];
              const next = messages[i + 1];
              const startsGroup = !(prev?.kind === "chat" && prev.username === m.username && m.ts - prev.ts < GROUP_WINDOW);
              const endsGroup = !(next?.kind === "chat" && next.username === m.username && next.ts - m.ts < GROUP_WINDOW);
              const mine = m.username === me;

              if (mine) {
                return (
                  <div key={m.id} className={`flex flex-col items-end animate-rise ${startsGroup ? "mt-4" : "mt-1"}`}>
                    <div
                      className={`max-w-[min(85%,36rem)] whitespace-pre-wrap break-words rounded-md bg-cream px-3.5 py-2 text-[0.97rem] leading-snug text-ink [&_a]:text-ink ${
                        endsGroup ? "rounded-br-[2px]" : ""
                      }`}
                    >
                      <Linkified text={m.text} />
                    </div>
                    {endsGroup && <span className="mt-1 px-1 text-[0.72rem] text-steel">{time(m.ts)}</span>}
                  </div>
                );
              }

              return (
                <div key={m.id} className={`flex items-end gap-2.5 animate-rise ${startsGroup ? "mt-4" : "mt-1"}`}>
                  <div className="w-8 shrink-0">{endsGroup && <Avatar name={m.username} />}</div>
                  <div className="flex min-w-0 flex-col items-start">
                    {startsGroup && (
                      <span className="mb-1 px-1 text-[0.8rem] font-semibold" style={{ color: colorFor(m.username) }}>
                        {m.username}
                      </span>
                    )}
                    <div
                      className={`max-w-[min(85vw,36rem)] whitespace-pre-wrap break-words rounded-md border hairline bg-panel px-3.5 py-2 text-[0.97rem] leading-snug [&_a]:text-cream ${
                        endsGroup ? "rounded-bl-[2px]" : ""
                      }`}
                    >
                      <Linkified text={m.text} />
                    </div>
                    {endsGroup && <span className="mt-1 px-1 text-[0.72rem] text-steel">{time(m.ts)}</span>}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {unseen > 0 && (
        <button
          onClick={jump}
          className="btn btn-sm absolute bottom-3 left-1/2 -translate-x-1/2 bg-panel text-cream shadow-lg animate-rise hover:bg-indigo/40"
        >
          <ArrowDown className="h-4 w-4" aria-hidden="true" />
          {unseen === 1 ? "1 new message" : `${unseen} new messages`}
        </button>
      )}
    </div>
  );
}
