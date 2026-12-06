"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { normalizeRoomCode } from "../../lib/config";

export function JoinInline() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const clean = normalizeRoomCode(code);

  return (
    <form
      className="flex h-11 w-full max-w-[21rem] items-center rounded-[3px] border border-line-strong bg-ink-deep/70 p-1 pl-3 backdrop-blur transition-colors focus-within:border-cream"
      onSubmit={e => {
        e.preventDefault();
        if (clean) router.push(`/chat?room=${encodeURIComponent(clean)}`);
      }}
    >
      <label htmlFor="hero-code" className="sr-only">
        Room code or invite link
      </label>
      <input
        id="hero-code"
        className="min-w-0 flex-1 bg-transparent text-[0.95rem] text-cream outline-none placeholder:text-steel focus-visible:outline-none"
        placeholder="Have a code? quiet-otter-42"
        value={code}
        onChange={e => setCode(e.target.value)}
        autoComplete="off"
        spellCheck={false}
      />
      <button type="submit" className="btn btn-line btn-sm h-full shrink-0" disabled={!clean}>
        Join
      </button>
    </form>
  );
}
