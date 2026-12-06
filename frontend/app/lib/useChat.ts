"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { WS_URL, healthUrl } from "./config";

export type ChatMessage =
  | { kind: "chat"; id: string; username: string; text: string; ts: number }
  | { kind: "system"; id: string; text: string; ts: number };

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

function toMessage(raw: Incoming): ChatMessage | null {
  const id = typeof raw.id === "string" ? raw.id : localId();
  const ts = typeof raw.ts === "number" ? raw.ts : Date.now();
  if (raw.type === "message") {
    return { kind: "chat", id, ts, username: String(raw.username ?? "Someone"), text: String(raw.message ?? "") };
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
          const inRoom = ["RATE_LIMITED", "TOO_LONG"].includes(err.code);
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
    (text: string) => {
      const clean = text.trim();
      if (!clean) return false;
      return rawSend({ type: "message", message: clean });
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
    leave,
    cancel,
    dismissNotice: () => setNotice(null),
  };
}
