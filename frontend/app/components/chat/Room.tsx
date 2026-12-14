"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Link2, LogOut, Users, X } from "lucide-react";
import { Wordmark } from "../Wordmark";
import { ThemePicker } from "../ThemePicker";
import { Avatar } from "./Avatar";
import { MessageList } from "./MessageList";
import { Composer } from "./Composer";
import { ChatBackdrop } from "./ChatBackdrop";
import { inviteLink } from "../../lib/config";
import type { ChatError, ChatLine, ChatMessage, ConnectionStatus, GifAttachment, SendOptions } from "../../lib/useChat";

interface RoomProps {
  roomId: string;
  users: string[];
  me: string;
  messages: ChatMessage[];
  typing: string[];
  status: ConnectionStatus;
  notice: ChatError | null;
  onDismissNotice: () => void;
  onSend: (text: string, options?: SendOptions) => boolean;
  onReact: (messageId: string, emoji: string) => void;
  onEdit: (messageId: string, text: string) => boolean;
  onTyping: (isTyping: boolean) => void;
  onLeave: () => void;
}

function useCopy() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  }
  return { copied, copy };
}

/** Shows "(3) room" in the tab title while the tab is in the background. */
function useUnreadTitle(roomId: string, messages: ChatMessage[], me: string) {
  const unread = useRef(0);
  const seen = useRef(messages.length);

  useEffect(() => {
    const base = `${roomId} — Nexus`;
    const fresh = messages.slice(seen.current).filter(m => m.kind === "chat" && m.username !== me).length;
    seen.current = messages.length;
    if (document.hidden && fresh > 0) unread.current += fresh;
    document.title = unread.current ? `(${unread.current}) ${base}` : base;
  }, [messages, roomId, me]);

  useEffect(() => {
    const reset = () => {
      if (!document.hidden) {
        unread.current = 0;
        document.title = `${roomId} — Nexus`;
      }
    };
    document.addEventListener("visibilitychange", reset);
    return () => {
      document.removeEventListener("visibilitychange", reset);
      document.title = "Nexus";
    };
  }, [roomId]);
}

/**
 * While someone is in a room, the browser's Back button (or a phone's back gesture)
 * shouldn't silently drop them out of the conversation. Keep an extra history entry
 * in front of the room; when Back uses it up, put it back and ask instead. Reloading
 * or closing the tab gets the browser's own "leave site?" prompt.
 *
 * The Android app asks the page first: its Back button dispatches a cancelable
 * "nexus:back" event and only navigates or offers to close the app if nobody cancels it.
 */
function useBackGuard(onBack: () => void) {
  const onBackRef = useRef(onBack);
  useEffect(() => {
    onBackRef.current = onBack;
  });

  useEffect(() => {
    const arm = () =>
      window.history.pushState({ ...window.history.state, nexusGuard: true }, "", window.location.href);
    if (!window.history.state?.nexusGuard) arm();

    const onPop = () => {
      arm();
      onBackRef.current();
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    const onAppBack = (e: Event) => {
      e.preventDefault();
      onBackRef.current();
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("beforeunload", onUnload);
    window.addEventListener("nexus:back", onAppBack);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("beforeunload", onUnload);
      window.removeEventListener("nexus:back", onAppBack);
    };
  }, []);
}

function typingText(names: string[]) {
  if (names.length === 0) return "";
  if (names.length === 1) return `${names[0]} is typing`;
  if (names.length === 2) return `${names[0]} and ${names[1]} are typing`;
  return "Several people are typing";
}

export function Room(props: RoomProps) {
  const { roomId, users, me, messages, typing, status, notice, onDismissNotice, onSend, onReact, onEdit, onTyping, onLeave } = props;
  const [replyTo, setReplyTo] = useState<ChatLine | null>(null);
  const [editing, setEditing] = useState<ChatLine | null>(null);

  function startReply(m: ChatLine) {
    setEditing(null);
    setReplyTo(m);
  }

  function startEdit(m: ChatLine) {
    if (m.username !== me) return;
    setReplyTo(null);
    setEditing(m);
  }

  function editLast() {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (m.kind === "chat" && m.username === me) return startEdit(m);
    }
  }

  function send(text: string, gif?: GifAttachment) {
    const ok = onSend(text, { replyTo: replyTo?.id, gif });
    if (ok) setReplyTo(null);
    return ok;
  }
  const { copied, copy } = useCopy();
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [backPrompt, setBackPrompt] = useState(false);
  const online = status === "open";
  const alone = users.length <= 1;

  useUnreadTitle(roomId, messages, me);
  // Back closes whatever sheet or prompt is open first, like Android's own back; otherwise it asks.
  useBackGuard(() => {
    if (backPrompt || peopleOpen || confirmLeave) {
      setPeopleOpen(false);
      setConfirmLeave(false);
      setBackPrompt(false);
      return;
    }
    setBackPrompt(true);
  });

  /** Confirmed from the Back prompt: leave, then carry on to the page before the room. */
  function leaveAndGoBack() {
    setBackPrompt(false);
    onLeave();
    // Step over the guard entry and the room's own entry.
    window.history.go(-2);
  }

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(onDismissNotice, 4500);
    return () => clearTimeout(t);
  }, [notice, onDismissNotice]);

  useEffect(() => {
    if (!peopleOpen && !confirmLeave && !backPrompt) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPeopleOpen(false);
        setConfirmLeave(false);
        setBackPrompt(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [peopleOpen, confirmLeave, backPrompt]);

  function leave() {
    if (alone && !confirmLeave) {
      setConfirmLeave(true);
      return;
    }
    onLeave();
  }

  const peopleLabel = users.length === 1 ? "Just you" : `${users.length} people here`;

  const empty = (
    <div className="mx-auto my-auto flex max-w-sm flex-col items-center py-12 text-center">
      <p className="font-display text-2xl">
        {alone ? "It's just you so far." : "Say hello."}
      </p>
      <p className="mt-3 text-steel">
        {alone
          ? "Send the invite link to anyone you want here. It opens this room directly."
          : "Messages appear here for everyone in the room."}
      </p>
      {alone && (
        <button onClick={() => copy(inviteLink(roomId))} className="btn btn-cream mt-6">
          {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Link2 className="h-4 w-4" aria-hidden="true" />}
          {copied ? "Invite link copied" : "Copy invite link"}
        </button>
      )}
    </div>
  );

  return (
    <div className="flex h-dvh flex-col">
      {/* ── Header ── */}
      <header className="relative z-20 border-b border-line bg-ink/90 pt-[var(--sa-top)] backdrop-blur">
        <div className="flex items-center gap-2 px-3 py-3 sm:gap-5 sm:px-6">
          <div className="hidden sm:block">
            <Wordmark />
          </div>
          <span className="hidden h-6 w-px bg-line sm:block" aria-hidden="true" />

          <div className="min-w-0 flex-1">
            <h1 className="font-display truncate text-[1.2rem] leading-tight sm:text-[1.45rem]">{roomId}</h1>
            <p className="text-sm leading-tight text-steel">{peopleLabel}</p>
          </div>

          <ThemePicker />

          <button
            onClick={() => copy(inviteLink(roomId))}
            className="btn btn-line btn-sm shrink-0 max-lg:w-9 max-lg:px-0"
            aria-live="polite"
          >
            {copied ? <Check className="h-4 w-4 text-ok" aria-hidden="true" /> : <Link2 className="h-4 w-4" aria-hidden="true" />}
            {/* Full label only on wide screens, so the room name keeps its room. */}
            <span className="hidden lg:inline">{copied ? "Copied" : "Copy invite link"}</span>
            <span className="sr-only lg:hidden">{copied ? "Invite link copied" : "Copy invite link"}</span>
          </button>

          <button
            onClick={() => setPeopleOpen(true)}
            className="btn btn-line btn-sm shrink-0 gap-1.5 max-sm:px-2.5 lg:hidden"
            aria-label={`Show people, ${users.length} in the room`}
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span className="tabular-nums">{users.length}</span>
          </button>

          <div className="relative">
            <button onClick={leave} className="btn btn-line btn-sm shrink-0 max-sm:w-9 max-sm:px-0" aria-expanded={confirmLeave}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Leave</span>
              <span className="sr-only sm:hidden">Leave room</span>
            </button>

            {confirmLeave && (
              <div
                role="dialog"
                aria-label="Close this room?"
                className="absolute right-0 top-[calc(100%+0.5rem)] w-72 max-w-[calc(100vw-1.5rem)] rounded-md border border-line bg-panel p-4 shadow-2xl animate-rise"
              >
                <p className="font-semibold">You&apos;re the last one here.</p>
                <p className="mt-1 text-sm text-steel">Leaving closes the room and deletes its messages.</p>
                <div className="mt-4 flex gap-2">
                  <button onClick={onLeave} className="btn btn-cream btn-sm flex-1">
                    Leave and close
                  </button>
                  <button onClick={() => setConfirmLeave(false)} className="btn btn-line btn-sm">
                    Stay
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {!online && (
          <div className="flex items-center gap-2.5 border-t border-line bg-cream/10 px-4 py-2 text-sm sm:px-6" role="status">
            <span className="live-dot h-2 w-2 rounded-full bg-cream" aria-hidden="true" />
            Connection lost. Reconnecting and putting you back in {roomId}.
          </div>
        )}
      </header>

      {/* ── Body ── */}
      <div className="flex min-h-0 flex-1">
        <section className="relative isolate flex min-w-0 flex-1 flex-col" aria-label="Conversation">
          <ChatBackdrop />
          <MessageList messages={messages} me={me} empty={empty} onReply={startReply} onReact={onReact} onEdit={startEdit} />

          <div className="mx-auto h-6 w-full max-w-3xl px-6 text-sm text-steel" aria-live="polite">
            {typing.length > 0 && (
              <span className="flex items-center gap-2 animate-rise">
                <span className="flex gap-1">
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                </span>
                {typingText(typing)}
              </span>
            )}
          </div>

          {notice && (
            <div className="mx-auto w-full max-w-3xl px-4 sm:px-6">
              <p role="alert" className="mb-2 flex items-center justify-between gap-3 rounded-[4px] border border-danger/30 bg-danger/10 px-4 py-2.5 text-sm text-danger animate-rise">
                {notice.message}
                <button onClick={onDismissNotice} aria-label="Dismiss" className="rounded p-1 hover:bg-danger/10">
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </p>
            </div>
          )}

          <Composer
            disabled={!online}
            replyTo={replyTo}
            onCancelReply={() => setReplyTo(null)}
            editing={editing}
            onCancelEdit={() => setEditing(null)}
            onSaveEdit={text => {
              const ok = !!editing && onEdit(editing.id, text);
              if (ok) setEditing(null);
              return ok;
            }}
            onEditLast={editLast}
            onSend={text => send(text)}
            onSendGif={gif => send("", gif)}
            onTyping={onTyping}
          />
        </section>

        <aside className="hidden w-72 shrink-0 border-l border-line lg:block" aria-label="People in this room">
          <PeopleList users={users} me={me} typing={typing} />
        </aside>
      </div>

      {/* ── Back button prompt ── */}
      {backPrompt && (
        <div
          className="fixed inset-0 z-50 grid place-items-center p-5"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="back-title"
          aria-describedby="back-desc"
        >
          <button
            className="absolute inset-0 bg-ink-deep/75 backdrop-blur-sm"
            onClick={() => setBackPrompt(false)}
            aria-label="Stay in the room"
          />
          <div className="frame w-full max-w-sm p-6 animate-rise">
            <p id="back-title" className="font-display text-[1.6rem] leading-tight">
              Leave {roomId}?
            </p>
            <p id="back-desc" className="mt-2 text-sm leading-relaxed text-steel">
              {alone
                ? "You're the last one here. Leaving closes the room and deletes its messages."
                : "You'll leave the conversation. While the room is open, the invite link brings you back."}
            </p>
            <div className="mt-6 flex gap-2">
              <button autoFocus onClick={() => setBackPrompt(false)} className="btn btn-cream btn-sm flex-1">
                Stay in the room
              </button>
              <button onClick={leaveAndGoBack} className="btn btn-line btn-sm">
                {alone ? "Leave and close" : "Leave"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Mobile people sheet ── */}
      {peopleOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="People in this room">
          <button className="absolute inset-0 bg-ink-deep/70 backdrop-blur-sm" onClick={() => setPeopleOpen(false)} aria-label="Close" />
          <div className="absolute inset-x-0 bottom-0 max-h-[75dvh] overflow-y-auto rounded-t-md border-t border-line bg-panel pb-[var(--sa-bottom)] animate-rise">
            <div className="flex justify-end px-3 pt-3">
              <button onClick={() => setPeopleOpen(false)} className="rounded-sm p-2 text-steel hover:text-cream" aria-label="Close people list">
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <PeopleList users={users} me={me} typing={typing} />
          </div>
        </div>
      )}
    </div>
  );
}

function PeopleList({ users, me, typing }: { users: string[]; me: string; typing: string[] }) {
  const sorted = [...users].sort((a, b) => (a === me ? -1 : b === me ? 1 : a.localeCompare(b)));
  return (
    <div className="px-5 py-5">
      <h2 className="text-sm font-semibold">In this room</h2>
      <ul className="mt-4 space-y-1">
        {sorted.map(u => (
          <li key={u} className="flex items-center gap-3 rounded-[4px] px-2 py-2">
            <Avatar name={u} size={30} />
            <span className="min-w-0 flex-1 truncate">
              {u}
              {u === me && <span className="text-steel"> (you)</span>}
            </span>
            {typing.includes(u) && <span className="text-xs text-steel">typing</span>}
          </li>
        ))}
      </ul>
      <p className="mt-6 border-t border-line pt-4 text-sm text-steel">
        The room stays open while anyone is here. When the last person leaves, it closes and the messages are deleted.
      </p>
    </div>
  );
}
