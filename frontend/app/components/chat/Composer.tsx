"use client";

import { useEffect, useRef, useState } from "react";
import { Check, CornerUpLeft, Pencil, SendHorizontal, X } from "lucide-react";
import { GifPicker } from "./GifPicker";
import { colorFor } from "../../lib/config";
import { isSticker } from "../../lib/stickers";
import type { ChatLine, GifAttachment } from "../../lib/useChat";

const MAX = 2000;

interface Props {
  disabled: boolean;
  replyTo: ChatLine | null;
  onCancelReply: () => void;
  /** The message being edited, if any. */
  editing: ChatLine | null;
  onCancelEdit: () => void;
  onSaveEdit: (text: string) => boolean;
  /** Up arrow in an empty box edits your last message, like Telegram. */
  onEditLast: () => void;
  onSend: (text: string) => boolean;
  onSendGif: (gif: GifAttachment) => boolean;
  onTyping: (isTyping: boolean) => void;
}

export function Composer(props: Props) {
  const { disabled, replyTo, onCancelReply, editing, onCancelEdit, onSaveEdit, onEditLast, onSend, onSendGif, onTyping } = props;
  const [text, setText] = useState("");
  const [gifsOpen, setGifsOpen] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  /** The unsent draft, put back when an edit ends. */
  const [draft, setDraft] = useState("");
  const editingId = editing?.id;

  // Entering edit mode loads the message into the box; leaving it restores the draft.
  const [shownEdit, setShownEdit] = useState<string | undefined>(undefined);
  if (editingId !== shownEdit) {
    setShownEdit(editingId);
    if (editing) {
      if (shownEdit === undefined) setDraft(text);
      setText(editing.text);
    } else {
      setText(draft);
      setDraft("");
    }
  }

  useEffect(() => {
    if (!editingId) return;
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, [editingId]);

  // Starting a reply puts the caret in the box, like Telegram.
  useEffect(() => {
    if (replyTo) ref.current?.focus();
  }, [replyTo]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [text]);

  useEffect(() => {
    // Desktop: focus on entry. Skip on touch so the keyboard doesn't cover the room.
    if (window.matchMedia("(pointer: fine)").matches) ref.current?.focus();
  }, []);

  function submit() {
    const clean = text.trim();
    if (editing) {
      if (clean.length > MAX || disabled || (!clean && !editing.gif)) return;
      if (clean === editing.text.trim()) onCancelEdit();
      else onSaveEdit(clean);
      ref.current?.focus();
      return;
    }
    if (!clean || clean.length > MAX || disabled) return;
    if (onSend(clean)) {
      setText("");
      onTyping(false);
    }
    // Keep the caret (and the phone keyboard) in the box so the next message can follow.
    ref.current?.focus();
  }

  const over = text.length > MAX;
  const showCount = text.length > MAX - 200;

  return (
    <form
      className="relative mx-auto w-full max-w-3xl px-4 pb-[calc(1rem+var(--sa-bottom))] sm:px-6 sm:pb-[calc(1.5rem+var(--sa-bottom))]"
      onSubmit={e => {
        e.preventDefault();
        submit();
      }}
    >
      {gifsOpen && (
        <GifPicker
          onClose={() => setGifsOpen(false)}
          onPick={gif => {
            if (!disabled && onSendGif(gif)) setGifsOpen(false);
          }}
        />
      )}

      {editing && (
        <div className="flex items-center gap-3 rounded-t-md border border-b-0 border-line-strong bg-panel px-3 py-2 animate-rise">
          <Pencil className="h-4 w-4 shrink-0 text-steel" aria-hidden="true" />
          <div className="min-w-0 flex-1 border-l-2 border-cream/60 pl-2.5 text-[0.85rem] leading-snug">
            <p className="font-semibold text-cream">Editing message</p>
            <p className="truncate text-steel">{editing.text || "GIF"}</p>
          </div>
          <button
            type="button"
            onClick={onCancelEdit}
            className="rounded-[3px] p-1.5 text-steel hover:bg-indigo/25 hover:text-cream"
            aria-label="Cancel editing"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {replyTo && !editing && (
        <div className="flex items-center gap-3 rounded-t-md border border-b-0 border-line-strong bg-panel px-3 py-2 animate-rise">
          <CornerUpLeft className="h-4 w-4 shrink-0 text-steel" aria-hidden="true" />
          <div
            className="min-w-0 flex-1 border-l-2 pl-2.5 text-[0.85rem] leading-snug"
            style={{ borderLeftColor: colorFor(replyTo.username) }}
          >
            <p className="name-ink font-semibold" style={{ color: colorFor(replyTo.username) }}>
              Replying to {replyTo.username}
            </p>
            <p className="truncate text-steel">{replyTo.text || (replyTo.gif ? (isSticker(replyTo.gif.url) ? `${replyTo.gif.title} Sticker` : "GIF") : "Message")}</p>
          </div>
          <button
            type="button"
            onClick={onCancelReply}
            className="rounded-[3px] p-1.5 text-steel hover:bg-indigo/25 hover:text-cream"
            aria-label="Cancel reply"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <div
        className={`flex items-end gap-2 border border-line-strong bg-ink-deep p-1.5 pl-1.5 transition-colors focus-within:border-cream/70 ${
          replyTo || editing ? "rounded-b-md" : "rounded-md"
        }`}
      >
        <button
          type="button"
          onClick={() => setGifsOpen(o => !o)}
          disabled={disabled || !!editing}
          aria-expanded={gifsOpen}
          aria-label="Send a GIF"
          className={`h-10 shrink-0 rounded-[3px] px-2.5 text-[0.72rem] font-bold tracking-[0.08em] transition-colors disabled:opacity-40 ${
            gifsOpen ? "bg-cream text-ink" : "text-steel hover:bg-indigo/25 hover:text-cream"
          }`}
        >
          GIF
        </button>
        <label htmlFor="composer" className="sr-only">
          Message
        </label>
        <textarea
          id="composer"
          ref={ref}
          rows={1}
          value={text}
          disabled={disabled}
          onChange={e => {
            setText(e.target.value);
            if (!editing) onTyping(e.target.value.trim().length > 0);
          }}
          onBlur={() => onTyping(false)}
          enterKeyHint="send"
          onKeyDown={e => {
            if (e.key === "Escape" && (editing || replyTo)) {
              e.preventDefault();
              if (editing) onCancelEdit();
              else onCancelReply();
              return;
            }
            if (e.key === "ArrowUp" && !text && !editing) {
              e.preventDefault();
              onEditLast();
              return;
            }
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder={disabled ? "Reconnecting…" : editing ? "Edit message" : "Write a message"}
          className="scroll-quiet max-h-[180px] min-h-[2.5rem] flex-1 resize-none bg-transparent py-2 text-[0.97rem] leading-snug outline-none placeholder:text-steel/70 focus-visible:outline-none disabled:opacity-60"
        />
        {showCount && (
          <span className={`self-center text-xs tabular-nums ${over ? "text-danger" : "text-steel"}`}>
            {MAX - text.length}
          </span>
        )}
        <button
          type="submit"
          className="btn btn-cream h-10 w-10 shrink-0 p-0"
          disabled={disabled || over || (!text.trim() && !editing?.gif)}
          aria-label={editing ? "Save edit" : "Send message"}
          // Tapping the button would move focus off the textarea and close the phone keyboard.
          onPointerDown={e => e.preventDefault()}
          onMouseDown={e => e.preventDefault()}
        >
          {editing ? (
            <Check className="h-[18px] w-[18px]" aria-hidden="true" />
          ) : (
            <SendHorizontal className="h-[18px] w-[18px]" aria-hidden="true" />
          )}
        </button>
      </div>
      <p className="mt-2 hidden px-4 text-xs text-steel sm:block">Enter to send, Shift + Enter for a new line</p>
    </form>
  );
}
