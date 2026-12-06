"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { SiteNav } from "../SiteNav";
import { HeroBackdrop } from "../landing/HeroBackdrop";
import { normalizeRoomCode } from "../../lib/config";
import type { ChatError, ConnectionStatus } from "../../lib/useChat";

interface LobbyProps {
  linkedRoom: string;
  status: ConnectionStatus;
  slowStart: boolean;
  pending: boolean;
  error: ChatError | null;
  onCreate: (name: string) => void;
  onJoin: (name: string, roomId: string) => void;
  onCancel: () => void;
}

const NAME_KEY = "nexus:name";

export function Lobby({ linkedRoom, status, slowStart, pending, error, onCreate, onJoin, onCancel }: LobbyProps) {
  // /chat renders on the client only (it reads the URL), so localStorage is safe here.
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem(NAME_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [code, setCode] = useState(linkedRoom);
  const [mode, setMode] = useState<"join" | "create">(linkedRoom ? "join" : "create");

  const cleanName = name.trim();
  const cleanCode = normalizeRoomCode(code);
  const online = status === "open";

  function remember() {
    try {
      localStorage.setItem(NAME_KEY, cleanName);
    } catch {}
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!cleanName || pending) return;
    remember();
    if (mode === "join") {
      if (cleanCode) onJoin(cleanName, cleanCode);
    } else {
      onCreate(cleanName);
    }
  }

  const canSubmit = !!cleanName && (mode === "create" || !!cleanCode) && !pending;
  const actionLabel = mode === "join" ? "Join room" : "Open a new room";

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-x-clip">
      <HeroBackdrop />
      <SiteNav cta={false} />

      <main className="relative mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-5 pb-16 sm:px-8 lg:grid-cols-[1fr_26rem] lg:gap-20">
        <div className="max-w-xl">
          <h1 className="font-display text-[clamp(2.2rem,4.4vw,3.5rem)]">
            {mode === "join" && cleanCode ? "You've been invited to a room." : "Start a room in a few seconds."}
          </h1>
          <p className="measure mt-5 text-[1rem] text-steel">
            {mode === "join"
              ? "Choose the name people in the room will see. You can join as long as at least one person is still there."
              : "Choose the name people will see. You'll get a link to share, and the room closes once everyone has left."}
          </p>
        </div>

        <form onSubmit={submit} className="frame p-6 sm:p-8" noValidate>
          <div className="space-y-2">
            <label htmlFor="name" className="block text-sm font-medium">
              Your name
            </label>
            <input
              id="name"
              className="field"
              value={name}
              maxLength={24}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Maya"
              autoComplete="nickname"
              autoFocus
              aria-invalid={error?.code === "NAME_TAKEN" || error?.code === "INVALID_NAME"}
            />
          </div>

          {mode === "join" && (
            <div className="mt-5 space-y-2">
              <label htmlFor="code" className="block text-sm font-medium">
                Room code or invite link
              </label>
              <input
                id="code"
                className="field"
                value={code}
                onChange={e => setCode(e.target.value)}
                placeholder="quiet-otter-42"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={error?.code === "ROOM_NOT_FOUND"}
              />
            </div>
          )}

          {error && (
            <p role="alert" className="mt-5 rounded-[4px] border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
              {error.message}
            </p>
          )}

          <button type="submit" className="btn btn-cream mt-6 w-full" disabled={!canSubmit}>
            {pending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                {online ? (mode === "join" ? "Joining" : "Opening room") : "Waiting for the server"}
              </>
            ) : (
              actionLabel
            )}
          </button>

          {pending && !online && (
            <button type="button" onClick={onCancel} className="mt-2 w-full rounded-sm py-2 text-sm text-steel hover:text-cream">
              Cancel
            </button>
          )}

          <p className="mt-5 text-center text-sm text-steel">
            {mode === "join" ? (
              <button type="button" className="rounded underline decoration-steel/50 underline-offset-4 hover:text-cream" onClick={() => setMode("create")}>
                Open a new room instead
              </button>
            ) : (
              <button type="button" className="rounded underline decoration-steel/50 underline-offset-4 hover:text-cream" onClick={() => setMode("join")}>
                I have a room code
              </button>
            )}
          </p>

          <ServerStatus status={status} slowStart={slowStart} />
        </form>
      </main>
    </div>
  );
}

function ServerStatus({ status, slowStart }: { status: ConnectionStatus; slowStart: boolean }) {
  const online = status === "open";
  return (
    <div className="mt-6 border-t border-line pt-5 text-sm" aria-live="polite">
      <p className="flex items-center gap-2.5">
        <span className={`h-2 w-2 shrink-0 rounded-full ${online ? "bg-ok" : "live-dot bg-cream"}`} aria-hidden="true" />
        <span className={online ? "text-steel" : "text-cream"}>
          {online ? "Server is ready" : slowStart ? "Waking the server" : "Connecting"}
        </span>
      </p>
      {!online && slowStart && (
        <p className="mt-2 text-steel">
          The server sleeps when nobody&apos;s around and takes up to a minute to start. You can fill in your name and
          press the button now; it&apos;ll go through as soon as the server is ready.
        </p>
      )}
    </div>
  );
}
