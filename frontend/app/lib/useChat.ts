"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { WS_URL, healthUrl } from "./config";

export interface GifAttachment {
  url: string;
  width: number;
  height: number;
  title: string;
}

export interface ReplySnapshot {
  id: string;
  username: string;
  text: string;
}

/** emoji → usernames who reacted with it. */
export type Reactions = Record<string, string[]>;

export interface ChatLine {
  kind: "chat";
  id: string;
  username: string;
  text: string;
  ts: number;
  gif?: GifAttachment;
  replyTo?: ReplySnapshot;
  reactions: Reactions;
  /** When the author last edited the text. */
  editedAt?: number;
}

export type ChatMessage = ChatLine | { kind: "system"; id: string; text: string; ts: number };

/** Same set the server accepts. */
export const REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🔥", "👏", "🎉"] as const;
export const QUICK_REACTION = "👍";

export interface SendOptions {
  replyTo?: string;
  gif?: GifAttachment;
}

export type ConnectionStatus = "connecting" | "open" | "reconnecting";

export interface ChatError {
  code: string;
  message: string;
}

interface Room {
  id: string;
  users: string[];
}

type Outgoing = Record<string, unknown>;

const TYPING_TTL = 5000;

let localSeq = 0;
const localId = () => `local-${Date.now()}-${++localSeq}`;

function getClientId(): string {
  try {
    let id = sessionStorage.getItem("nexus:client");
    if (!id) {
      id = Math.random().toString(36).slice(2) + Date.now().toString(36);
      sessionStorage.setItem("nexus:client", id);
    }
    return id;
  } catch {
    return "anon";
  }
}

type Incoming = Record<string, unknown>;

function toReactions(raw: unknown): Reactions {
  if (!raw || typeof raw !== "object") return {};
  const out: Reactions = {};
  for (const [emoji, names] of Object.entries(raw as Record<string, unknown>)) {
    if (Array.isArray(names) && names.length) out[emoji] = names.map(String);
  }
  return out;
}

function toMessage(raw: Incoming): ChatMessage | null {
  const id = typeof raw.id === "string" ? raw.id : localId();
  const ts = typeof raw.ts === "number" ? raw.ts : Date.now();
  if (raw.type === "message") {
    const g = raw.gif as Partial<GifAttachment> | undefined;
    const r = raw.replyTo as Partial<ReplySnapshot> | undefined;
    return {
      kind: "chat",
      id,
      ts,
      username: String(raw.username ?? "Someone"),
      text: String(raw.message ?? ""),
      gif:
        g && typeof g.url === "string"
          ? { url: g.url, width: Number(g.width) || 200, height: Number(g.height) || 200, title: String(g.title ?? "GIF") }
          : undefined,
      replyTo:
        r && typeof r.id === "string"
          ? { id: r.id, username: String(r.username ?? "Someone"), text: String(r.text ?? "") }
          : undefined,
      reactions: toReactions(raw.reactions),
      editedAt: typeof raw.editedAt === "number" ? raw.editedAt : undefined,
    };
  }
  if (raw.type === "system") {
    return { kind: "system", id, ts, text: String(raw.message ?? "") };
  }
  return null;
}

/**
 * One WebSocket for the whole session. Reconnects with backoff and quietly
 * rejoins the room it was in, which matters on Render's free tier where the
 * server sleeps and restarts.
 */
export function useChat() {
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [slowStart, setSlowStart] = useState(false);
  const [room, setRoom] = useState<Room | null>(null);
  const [username, setUsername] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [typing, setTyping] = useState<string[]>([]);
  const [error, setError] = useState<ChatError | null>(null);
  const [notice, setNotice] = useState<ChatError | null>(null);
  const [pending, setPending] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const intentRef = useRef<{ roomId: string; username: string } | null>(null);
  const queueRef = useRef<Outgoing | null>(null);
  const lastRequestRef = useRef<Outgoing | null>(null);
  const pendingRef = useRef(false);
  const nameRef = useRef("");
  const roomIdRef = useRef<string | null>(null);
  const retryRef = useRef(0);
  const clientIdRef = useRef("anon");
  const typingTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const rawSend = useCallback((data: Outgoing) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify({ ...data, clientId: clientIdRef.current }));
    return true;
  }, []);

  const clearTyping = useCallback(() => {
    typingTimers.current.forEach(t => clearTimeout(t));
    typingTimers.current.clear();
    setTyping([]);
  }, []);

  useEffect(() => {
    clientIdRef.current = getClientId();
    let disposed = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    // Wake a sleeping free-tier instance as early as possible.
    const h = healthUrl();
    if (h) fetch(h, { cache: "no-store" }).catch(() => {});

    const slowTimer = setTimeout(() => {
      if (!disposed && wsRef.current?.readyState !== WebSocket.OPEN) setSlowStart(true);
    }, 4000);

    function handle(event: MessageEvent) {
      let data: Incoming;
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }

      switch (data.type) {
        case "room_created":
        case "joined": {
          const roomId = String(data.roomId);
          const name = nameRef.current;
          const wasIn = roomIdRef.current === roomId;
          intentRef.current = { roomId, username: name };
          roomIdRef.current = roomId;
          pendingRef.current = false;
          setPending(false);
          setError(null);
          setRoom(prev => ({ id: roomId, users: Array.isArray(data.users) ? (data.users as string[]) : prev?.users ?? [name] }));

          const history: ChatMessage[] = Array.isArray(data.history)
            ? ((data.history as Incoming[]).map(toMessage).filter(Boolean) as ChatMessage[])
            : [];

          setMessages(prev => {
            if (wasIn) {
              const seen = new Set(prev.map(m => m.id));
              return [...prev, ...history.filter(m => !seen.has(m.id))];
            }
            return history;
          });

          try {
            const url = new URL(window.location.href);
            url.searchParams.set("room", roomId);
            window.history.replaceState(null, "", url.toString());
          } catch {}
          return;
        }

        case "message":
        case "system": {
          const msg = toMessage(data);
          if (!msg) return;
          setMessages(prev => (prev.some(m => m.id === msg.id) ? prev : [...prev, msg]));
          if (msg.kind === "chat") {
            setTyping(prev => prev.filter(u => u !== msg.username));
          }
          return;
        }

        case "reaction": {
          const messageId = String(data.messageId ?? "");
          const reactions = toReactions(data.reactions);
          setMessages(prev => prev.map(m => (m.kind === "chat" && m.id === messageId ? { ...m, reactions } : m)));
          return;
        }

        case "edited": {
          const messageId = String(data.messageId ?? "");
          const text = String(data.message ?? "");
          const editedAt = typeof data.editedAt === "number" ? data.editedAt : Date.now();
          const replyText = typeof data.replyText === "string" ? data.replyText : undefined;
          setMessages(prev =>
            prev.map(m => {
              if (m.kind !== "chat") return m;
              if (m.id === messageId) return { ...m, text, editedAt };
              if (replyText !== undefined && m.replyTo?.id === messageId) return { ...m, replyTo: { ...m.replyTo, text: replyText } };
              return m;
            }),
          );
          return;
        }

        case "presence": {
          if (Array.isArray(data.users)) {
            setRoom(prev => (prev ? { ...prev, users: data.users as string[] } : prev));
          }
          return;
        }

        case "typing": {
          const who = String(data.username ?? "");
          if (!who) return;
          const timers = typingTimers.current;
          clearTimeout(timers.get(who));
          if (data.isTyping) {
            setTyping(prev => (prev.includes(who) ? prev : [...prev, who]));
            timers.set(who, setTimeout(() => setTyping(prev => prev.filter(u => u !== who)), TYPING_TTL));
          } else {
            timers.delete(who);
            setTyping(prev => prev.filter(u => u !== who));
          }
          return;
        }

        case "left": {
          intentRef.current = null;
          roomIdRef.current = null;
          setRoom(null);
          setMessages([]);
          return;
        }

        case "error": {
          const err: ChatError = {
            code: String(data.code ?? "ERROR"),
            message: String(data.message ?? "Something went wrong."),
          };
          pendingRef.current = false;
          setPending(false);
          const inRoom = ["RATE_LIMITED", "TOO_LONG", "BAD_GIF"].includes(err.code);
          if (inRoom) {
            setNotice(err);
          } else {
            // A failed join or rejoin puts us back in the lobby.
            intentRef.current = null;
            roomIdRef.current = null;
            setRoom(null);
            setMessages([]);
            setError(err);
          }
          return;
        }
      }
    }

    function connect() {
      if (disposed) return;
      setStatus(intentRef.current ? "reconnecting" : "connecting");

      let ws: WebSocket;
      try {
        ws = new WebSocket(WS_URL);
      } catch {
        scheduleRetry();
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) return;
        retryRef.current = 0;
        setStatus("open");
        setSlowStart(false);

        const intent = intentRef.current;
        if (intent) {
          rawSend({ type: "join", roomId: intent.roomId, username: intent.username, rejoin: true });
        } else if (queueRef.current) {
          rawSend(queueRef.current);
        }
        queueRef.current = null;
      };

      ws.onmessage = handle;

      ws.onclose = () => {
        if (wsRef.current !== ws) return;
        wsRef.current = null;
        clearTyping();
        // A create/join that never got an answer is resent on the next socket.
        if (pendingRef.current && !intentRef.current) queueRef.current = lastRequestRef.current;
        scheduleRetry();
      };

      ws.onerror = () => {
        // onclose follows and handles the retry.
      };
    }

    function scheduleRetry() {
      if (disposed) return;
      setStatus(intentRef.current ? "reconnecting" : "connecting");
      const delay = Math.min(800 * 2 ** retryRef.current, 8000);
      retryRef.current += 1;
      if (retryRef.current >= 3) setSlowStart(true);
      retryTimer = setTimeout(connect, delay);
    }

    connect();

    return () => {
      disposed = true;
      clearTimeout(retryTimer);
      clearTimeout(slowTimer);
      const ws = wsRef.current;
      wsRef.current = null;
      ws?.close();
    };
  }, [rawSend, clearTyping]);

  /** Sends now, or queues the request until the socket opens. */
  const request = useCallback(
    (data: Outgoing) => {
      setError(null);
      setPending(true);
      pendingRef.current = true;
      lastRequestRef.current = data;
      if (!rawSend(data)) queueRef.current = data;
    },
    [rawSend],
  );

  const createRoom = useCallback(
    (name: string) => {
      const clean = name.trim();
      if (!clean) return;
      setUsername(clean);
      intentRef.current = null;
      nameRef.current = clean;
      request({ type: "create", username: clean });
    },
    [request],
  );

  const joinRoom = useCallback(
    (name: string, roomId: string) => {
      const clean = name.trim();
      if (!clean || !roomId) return;
      setUsername(clean);
      intentRef.current = null;
      nameRef.current = clean;
      request({ type: "join", username: clean, roomId });
    },
    [request],
  );

  const sendMessage = useCallback(
    (text: string, options: SendOptions = {}) => {
      const clean = text.trim();
      if (!clean && !options.gif) return false;
      return rawSend({ type: "message", message: clean, replyTo: options.replyTo, gif: options.gif });
    },
    [rawSend],
  );

  /** Toggles a reaction; picking a different one replaces yours (the server decides). */
  const react = useCallback((messageId: string, emoji: string) => rawSend({ type: "react", messageId, emoji }), [rawSend]);

  /** Change the text of one of your own messages. */
  const editMessage = useCallback(
    (messageId: string, text: string) => {
      const clean = text.trim();
      if (clean.length > 2000) return false;
      return rawSend({ type: "edit", messageId, message: clean });
    },
    [rawSend],
  );

  const lastTypingSent = useRef(0);
  const sendTyping = useCallback(
    (isTyping: boolean) => {
      const now = Date.now();
      if (isTyping) {
        if (now - lastTypingSent.current < 2500) return;
        lastTypingSent.current = now;
      } else {
        if (lastTypingSent.current === 0) return;
        lastTypingSent.current = 0;
      }
      rawSend({ type: "typing", isTyping });
    },
    [rawSend],
  );

  const leave = useCallback(() => {
    rawSend({ type: "leave" });
    intentRef.current = null;
    roomIdRef.current = null;
    setRoom(null);
    setMessages([]);
    clearTyping();
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("room");
      window.history.replaceState(null, "", url.toString());
    } catch {}
  }, [rawSend, clearTyping]);

  const cancel = useCallback(() => {
    queueRef.current = null;
    pendingRef.current = false;
    setPending(false);
  }, []);

  return {
    status,
    slowStart,
    room,
    username,
    messages,
    typing,
    error,
    notice,
    pending,
    createRoom,
    joinRoom,
    sendMessage,
    sendTyping,
    react,
    editMessage,
    leave,
    cancel,
    dismissNotice: () => setNotice(null),
  };
}
