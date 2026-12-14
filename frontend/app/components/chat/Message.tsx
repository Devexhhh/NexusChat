"use client";

import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Copy, CornerUpLeft, Pencil, SmilePlus } from "lucide-react";
import { Avatar } from "./Avatar";
import { colorFor } from "../../lib/config";
import { isSticker } from "../../lib/stickers";
import { QUICK_REACTION, REACTIONS, type ChatLine } from "../../lib/useChat";

const URL_RE = /(https?:\/\/[^\s<]+[^\s<.,:;"')\]!?])/g;
const SWIPE_TRIGGER = 56;
const SWIPE_MAX = 84;
const LONG_PRESS_MS = 430;

export function time(ts: number) {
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

function buzz() {
  try {
    navigator.vibrate?.(8);
  } catch {}
}

export interface MessageActions {
  onReply: (m: ChatLine) => void;
  onReact: (id: string, emoji: string) => void;
  onEdit: (m: ChatLine) => void;
  /** Open the action menu (reactions, reply, copy) at a screen point. */
  onMenu: (m: ChatLine, x: number, y: number) => void;
  onJump: (id: string) => void;
}

interface RowProps extends MessageActions {
  m: ChatLine;
  me: string;
  mine: boolean;
  startsGroup: boolean;
  endsGroup: boolean;
}

/**
 * One chat message. Desktop: hover for react and reply buttons, right-click for the
 * menu, double-click to send a quick 👍. Touch: swipe left to reply, long-press for
 * the menu, double-tap for a quick 👍.
 */
export function MessageRow({ m, me, mine, startsGroup, endsGroup, onReply, onReact, onEdit, onMenu, onJump }: RowProps) {
  const [offset, setOffset] = useState(0);
  const gesture = useRef<{ x: number; y: number; axis: "x" | "y" | null; timer?: ReturnType<typeof setTimeout> } | null>(null);
  const pressed = useRef(false);

  function endGesture() {
    const g = gesture.current;
    if (g?.timer) clearTimeout(g.timer);
    gesture.current = null;
  }

  function onPointerDown(e: React.PointerEvent) {
    if (e.pointerType !== "touch") return;
    pressed.current = false;
    const x = e.clientX;
    const y = e.clientY;
    gesture.current = {
      x,
      y,
      axis: null,
      timer: setTimeout(() => {
        pressed.current = true;
        buzz();
        onMenu(m, x, y);
      }, LONG_PRESS_MS),
    };
  }

  function onPointerMove(e: React.PointerEvent) {
    const g = gesture.current;
    if (!g) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (!g.axis && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      if (g.timer) clearTimeout(g.timer);
      g.axis = Math.abs(dx) > Math.abs(dy) && dx < 0 ? "x" : "y";
    }
    if (g.axis === "x") {
      // Follow the finger, with resistance past the trigger point.
      const pull = Math.min(0, dx);
      const eased = pull < -SWIPE_TRIGGER ? -SWIPE_TRIGGER + (pull + SWIPE_TRIGGER) * 0.35 : pull;
      const next = Math.max(-SWIPE_MAX, eased);
      if (offset > -SWIPE_TRIGGER && next <= -SWIPE_TRIGGER) buzz();
      setOffset(next);
    }
  }

  function onPointerUp() {
    if (offset <= -SWIPE_TRIGGER) onReply(m);
    setOffset(0);
    endGesture();
  }

  const reactions = Object.entries(m.reactions);
  const gifOnly = !!m.gif && !m.text;
  const sticker = !!m.gif && isSticker(m.gif.url);
  const swipeProgress = Math.min(1, -offset / SWIPE_TRIGGER);

  const bubble = (
    <div
      className={
        gifOnly
          ? "overflow-hidden rounded-md"
          : mine
            ? `min-w-0 max-w-[min(85vw,36rem)] whitespace-pre-wrap break-words rounded-md bg-cream px-3.5 py-2 text-[0.97rem] leading-snug text-ink [&_a]:text-ink ${
                endsGroup ? "rounded-br-[2px]" : ""
              }`
            : `min-w-0 max-w-[min(85vw,36rem)] whitespace-pre-wrap break-words rounded-md border hairline bg-panel px-3.5 py-2 text-[0.97rem] leading-snug [&_a]:text-cream ${
                endsGroup ? "rounded-bl-[2px]" : ""
              }`
      }
    >
      {m.replyTo && (
        <button
          type="button"
          onClick={() => onJump(m.replyTo!.id)}
          className={`mb-1.5 block w-full min-w-[9rem] rounded-[3px] border-l-2 px-2 py-1 text-left text-[0.82rem] leading-snug ${
            mine ? "border-ink/50 bg-ink/10" : "bg-cream/[0.06]"
          } ${gifOnly ? (mine ? "bg-cream text-ink" : "border hairline bg-panel") : ""}`}
          style={mine ? undefined : { borderLeftColor: colorFor(m.replyTo.username) }}
          aria-label={`Reply to ${m.replyTo.username}: ${m.replyTo.text}. Show message`}
        >
          <span className={`block font-semibold ${mine ? "" : "name-ink"}`} style={mine ? undefined : { color: colorFor(m.replyTo.username) }}>
            {m.replyTo.username}
          </span>
          <span className="line-clamp-2 opacity-80">{m.replyTo.text || "Message"}</span>
        </button>
      )}
      {m.gif && (
        // eslint-disable-next-line @next/next/no-img-element -- remote GIF from the allow-listed GIF CDN
        <img
          src={m.gif.url}
          alt={m.gif.title || "GIF"}
          width={m.gif.width}
          height={m.gif.height}
          loading="lazy"
          referrerPolicy="no-referrer"
          draggable={false}
          className={`block h-auto ${sticker ? "w-[7.5rem]" : "max-w-[min(70vw,260px)] rounded-[4px] bg-ink-deep"} ${m.text ? "mb-1.5" : ""}`}
          style={{ aspectRatio: `${m.gif.width} / ${m.gif.height}` }}
        />
      )}
      {m.text && <Linkified text={m.text} />}
    </div>
  );

  const toolbar = (
    <div
      className={`hidden shrink-0 items-center gap-0.5 self-center opacity-0 transition-opacity group-hover/msg:opacity-100 focus-within:opacity-100 [@media(hover:hover)]:flex ${
        mine ? "order-first mr-1.5" : "ml-1.5"
      }`}
    >
      <button
        type="button"
        onClick={e => {
          const r = e.currentTarget.getBoundingClientRect();
          onMenu(m, r.left + r.width / 2, r.top);
        }}
        className="rounded-[3px] p-1.5 text-steel transition-colors hover:bg-indigo/25 hover:text-cream"
        aria-label="React"
        title="React"
      >
        <SmilePlus className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => onReply(m)}
        className="rounded-[3px] p-1.5 text-steel transition-colors hover:bg-indigo/25 hover:text-cream"
        aria-label="Reply"
        title="Reply"
      >
        <CornerUpLeft className="h-4 w-4" aria-hidden="true" />
      </button>
      {mine && (
        <button
          type="button"
          onClick={() => onEdit(m)}
          className="rounded-[3px] p-1.5 text-steel transition-colors hover:bg-indigo/25 hover:text-cream"
          aria-label="Edit"
          title="Edit"
        >
          <Pencil className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );

  const stamp = (
    <span className="mt-1 px-1 text-[0.72rem] text-steel">
      {m.editedAt && <span title={`Edited at ${time(m.editedAt)}`}>edited · </span>}
      {time(m.ts)}
    </span>
  );

  const chips = reactions.length > 0 && (
    <div className={`mt-1 flex flex-wrap gap-1 ${mine ? "justify-end" : ""}`}>
      {reactions.map(([emoji, names]) => {
        const minePick = names.includes(me);
        return (
          <button
            key={emoji}
            type="button"
            onClick={() => onReact(m.id, emoji)}
            title={names.join(", ")}
            aria-label={`${emoji} ${names.length}${minePick ? ", including you" : ""}. ${minePick ? "Remove" : "Add"} reaction`}
            aria-pressed={minePick}
            className={`inline-flex h-6 items-center gap-1 rounded-full border px-2 text-[0.82rem] leading-none transition-colors animate-rise ${
              minePick ? "border-cream/60 bg-cream/15" : "border-line bg-panel/80 hover:border-line-strong"
            }`}
          >
            <span>{emoji}</span>
            <span className="text-[0.72rem] font-semibold tabular-nums">{names.length}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      id={`msg-${m.id}`}
      className={`relative touch-pan-y animate-rise ${startsGroup ? "mt-4" : "mt-1"}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onContextMenu={e => {
        e.preventDefault();
        endGesture();
        setOffset(0);
        if (!pressed.current) onMenu(m, e.clientX, e.clientY);
        pressed.current = false;
      }}
      onDoubleClick={e => {
        if ((e.target as HTMLElement).closest("button, a")) return;
        window.getSelection()?.removeAllRanges();
        onReact(m.id, QUICK_REACTION);
      }}
    >
      {/* Reply arrow revealed by the swipe. */}
      <span
        className="pointer-events-none absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-indigo/40 text-cream"
        style={{ opacity: swipeProgress, transform: `translateY(-50%) scale(${0.6 + swipeProgress * 0.4})` }}
        aria-hidden="true"
      >
        <CornerUpLeft className="h-4 w-4" />
      </span>

      <div
        className={`[@media(hover:none)]:select-none [-webkit-touch-callout:none] ${offset === 0 ? "transition-transform duration-200" : ""}`}
        style={{ transform: offset ? `translateX(${offset}px)` : undefined }}
      >
        {mine ? (
          <div className="flex flex-col items-end">
            <div className="group/msg flex max-w-full items-end justify-end">
              {toolbar}
              {bubble}
            </div>
            {chips}
            {(endsGroup || m.editedAt) && stamp}
          </div>
        ) : (
          <div className="flex items-end gap-2.5">
            <div className="w-8 shrink-0 self-end">{endsGroup && <Avatar name={m.username} />}</div>
            <div className="flex min-w-0 flex-col items-start">
              {startsGroup && (
                <span className="name-ink mb-1 px-1 text-[0.8rem] font-semibold" style={{ color: colorFor(m.username) }}>
                  {m.username}
                </span>
              )}
              <div className="group/msg flex max-w-full items-end">
                {bubble}
                {toolbar}
              </div>
              {chips}
              {(endsGroup || m.editedAt) && stamp}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface MenuProps {
  m: ChatLine;
  me: string;
  x: number;
  y: number;
  onReact: (id: string, emoji: string) => void;
  onReply: (m: ChatLine) => void;
  onEdit: (m: ChatLine) => void;
  onClose: () => void;
}

/** Telegram-style action menu: a row of reactions, then Reply and Copy. */
export function MessageMenu({ m, me, x, y, onReact, onReply, onEdit, onClose }: MenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y, ready: false });
  const myReaction = Object.entries(m.reactions).find(([, names]) => names.includes(me))?.[0];

  // Place the menu above the point if there's room, otherwise below; keep it on screen.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    const pad = 8;
    const left = Math.min(Math.max(pad, x - width / 2), window.innerWidth - width - pad);
    const above = y - height - 10;
    const top = above > pad ? above : Math.min(y + 10, window.innerHeight - height - pad);
    setPos({ left, top, ready: true });
  }, [x, y]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onClose);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onClose);
    };
  }, [onClose]);

  return (
    <>
      <div className="fixed inset-0 z-40" onPointerDown={onClose} onContextMenu={e => e.preventDefault()} aria-hidden="true" />
      <div
        ref={ref}
        role="menu"
        aria-label="Message actions"
        className="fixed z-50 w-max min-w-[13rem] rounded-md border border-line-strong bg-panel p-1.5 shadow-2xl animate-rise"
        style={{ left: pos.left, top: pos.top, visibility: pos.ready ? "visible" : "hidden" }}
      >
        <div className="flex gap-0.5" role="group" aria-label="React">
          {REACTIONS.map((emoji, i) => (
            <button
              key={emoji}
              type="button"
              role="menuitemradio"
              aria-checked={myReaction === emoji}
              autoFocus={i === 0}
              onClick={() => {
                onReact(m.id, emoji);
                onClose();
              }}
              className={`flex h-9 w-9 items-center justify-center rounded-full text-[1.25rem] transition-transform hover:scale-125 focus-visible:scale-125 ${
                myReaction === emoji ? "bg-cream/20" : ""
              }`}
              aria-label={`React with ${emoji}`}
            >
              {emoji}
            </button>
          ))}
        </div>
        <div className="my-1.5 h-px bg-line" />
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onReply(m);
            onClose();
          }}
          className="flex w-full items-center gap-3 rounded-[4px] px-2.5 py-2 text-left text-[0.9rem] hover:bg-indigo/20"
        >
          <CornerUpLeft className="h-4 w-4 text-steel" aria-hidden="true" />
          Reply
        </button>
        {m.username === me && (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onEdit(m);
              onClose();
            }}
            className="flex w-full items-center gap-3 rounded-[4px] px-2.5 py-2 text-left text-[0.9rem] hover:bg-indigo/20"
          >
            <Pencil className="h-4 w-4 text-steel" aria-hidden="true" />
            Edit
          </button>
        )}
        {m.text && (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              navigator.clipboard?.writeText(m.text).catch(() => {});
              onClose();
            }}
            className="flex w-full items-center gap-3 rounded-[4px] px-2.5 py-2 text-left text-[0.9rem] hover:bg-indigo/20"
          >
            <Copy className="h-4 w-4 text-steel" aria-hidden="true" />
            Copy text
          </button>
        )}
      </div>
    </>
  );
}
