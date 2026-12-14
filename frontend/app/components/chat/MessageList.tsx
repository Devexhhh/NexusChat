"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import { MessageMenu, MessageRow, time } from "./Message";
import type { ChatLine, ChatMessage } from "../../lib/useChat";

const GROUP_WINDOW = 3 * 60 * 1000;

interface Props {
  messages: ChatMessage[];
  me: string;
  empty: React.ReactNode;
  onReply: (m: ChatLine) => void;
  onReact: (id: string, emoji: string) => void;
  onEdit: (m: ChatLine) => void;
}

export function MessageList({ messages, me, empty, onReply, onReact, onEdit }: Props) {
  const [menu, setMenu] = useState<{ m: ChatLine; x: number; y: number } | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const openMenu = useCallback((m: ChatLine, x: number, y: number) => setMenu({ m, x, y }), []);
  const ref = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const [unseen, setUnseen] = useState(0);
  const lastCount = useRef(messages.length);

  /** Scrolls to the message a reply quotes and flashes it, if it's still loaded. */
  const jumpTo = useCallback((id: string) => {
    const target = document.getElementById(`msg-${id}`);
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    target.animate(
      [{ backgroundColor: "color-mix(in srgb, var(--color-indigo) 35%, transparent)" }, { backgroundColor: "transparent" }],
      { duration: 1400, easing: "ease-out" },
    );
  }, []);

  function onScroll() {
    if (menu) setMenu(null);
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
        className="scroll-quiet h-full overflow-y-auto overflow-x-hidden"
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
              return (
                <MessageRow
                  key={m.id}
                  m={m}
                  me={me}
                  mine={m.username === me}
                  startsGroup={startsGroup}
                  endsGroup={endsGroup}
                  onReply={onReply}
                  onReact={onReact}
                  onEdit={onEdit}
                  onMenu={openMenu}
                  onJump={jumpTo}
                />
              );
            })
          )}
        </div>
      </div>

      {menu && (
        <MessageMenu m={menu.m} me={me} x={menu.x} y={menu.y} onReact={onReact} onReply={onReply} onEdit={onEdit} onClose={closeMenu} />
      )}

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
