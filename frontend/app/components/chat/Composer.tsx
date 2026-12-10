"use client";

import { useEffect, useRef, useState } from "react";
import { SendHorizontal } from "lucide-react";

const MAX = 2000;

interface Props {
  disabled: boolean;
  onSend: (text: string) => boolean;
  onTyping: (isTyping: boolean) => void;
}

export function Composer({ disabled, onSend, onTyping }: Props) {
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);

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
      className="mx-auto w-full max-w-3xl px-4 pb-4 sm:px-6 sm:pb-6"
      onSubmit={e => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="flex items-end gap-2 rounded-md border border-line-strong bg-ink-deep p-1.5 pl-4 transition-colors focus-within:border-cream/70">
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
            onTyping(e.target.value.trim().length > 0);
          }}
          onBlur={() => onTyping(false)}
          enterKeyHint="send"
          onKeyDown={e => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder={disabled ? "Reconnecting…" : "Write a message"}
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
          disabled={disabled || !text.trim() || over}
          aria-label="Send message"
          // Tapping the button would move focus off the textarea and close the phone keyboard.
          onPointerDown={e => e.preventDefault()}
          onMouseDown={e => e.preventDefault()}
        >
          <SendHorizontal className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </div>
      <p className="mt-2 hidden px-4 text-xs text-steel sm:block">Enter to send, Shift + Enter for a new line</p>
    </form>
  );
}
