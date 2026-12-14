import { WebSocket } from "ws";

// ─── Types ────────────────────────────────────────────────────────────────

export interface CustomWebSocket extends WebSocket {
    roomId?: string;
    username?: string;
    clientId?: string;
    isAlive?: boolean;
    sentAt?: number[];
    reactedAt?: number[];
}

interface GifAttachment {
    url: string;
    width: number;
    height: number;
    title: string;
}

/** A frozen snapshot of the message being replied to, so the quote survives history trimming. */
interface ReplySnapshot {
    id: string;
    username: string;
    text: string;
}

interface StoredMessage {
    type: "message" | "system";
    id: string;
    username?: string;
    message: string;
    ts: number;
    gif?: GifAttachment;
    replyTo?: ReplySnapshot;
    /** emoji → usernames, Telegram style: one reaction per person per message. */
    reactions?: Record<string, string[]>;
    /** Set when the author edits the text. */
    editedAt?: number;
}

interface Room {
    id: string;
    clients: Set<CustomWebSocket>;
    history: StoredMessage[];
    createdAt: number;
}

// ─── Limits ───────────────────────────────────────────────────────────────

const MAX_NAME_LENGTH = 24;
const MAX_MESSAGE_LENGTH = 2000;
const MAX_ROOM_SIZE = 50;
const HISTORY_SIZE = 50;
const RATE_WINDOW_MS = 5000;
const RATE_MAX_MESSAGES = 12;
const RATE_MAX_REACTIONS = 20;
const REPLY_PREVIEW_LENGTH = 140;

export const REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🔥", "👏", "🎉"];

/**
 * Hosts GIF messages may point at: KLIPY's CDN, and Google's Noto animated emoji
 * (fonts.gstatic.com) used for the free stickers. Override with GIF_HOSTS="a.com,b.com".
 */
const GIF_HOSTS = (process.env.GIF_HOSTS ?? "klipy.com,fonts.gstatic.com")
    .split(",")
    .map(h => h.trim().toLowerCase())
    .filter(Boolean);

const rooms = new Map<string, Room>();

// ─── Room codes ───────────────────────────────────────────────────────────
// Word codes are easy to read aloud and have no 0/O or 1/l confusion.

const ADJECTIVES = [
    "amber", "brave", "calm", "clever", "cosy", "crisp", "dusty", "eager",
    "fair", "fuzzy", "gentle", "glad", "golden", "happy", "hazy", "jolly",
    "keen", "kind", "lucky", "mellow", "misty", "noble", "plucky", "proud",
    "quick", "quiet", "rapid", "rosy", "rusty", "shy", "silver", "sleepy",
    "snowy", "sunny", "swift", "tidy", "tiny", "velvet", "warm", "witty",
];

const NOUNS = [
    "badger", "bison", "comet", "cedar", "crane", "delta", "ember", "falcon",
    "fern", "finch", "fjord", "harbor", "heron", "island", "lantern", "lark",
    "maple", "meadow", "moose", "moth", "otter", "owl", "panda", "pebble",
    "pine", "quail", "raven", "reef", "river", "robin", "sparrow", "spruce",
    "summit", "tiger", "tulip", "valley", "walrus", "willow", "wren", "yak",
];

function pick<T>(arr: T[]): T {
    return arr[Math.floor(Math.random() * arr.length)];
}

function generateRoomId(): string {
    for (let i = 0; i < 20; i++) {
        const id = `${pick(ADJECTIVES)}-${pick(NOUNS)}-${Math.floor(10 + Math.random() * 90)}`;
        if (!rooms.has(id)) return id;
    }
    return Math.random().toString(36).slice(2, 10);
}

export function normalizeRoomId(raw: unknown): string {
    if (typeof raw !== "string") return "";
    return raw
        .trim()
        .toLowerCase()
        .replace(/^.*[?&]room=/, "") // accept a pasted invite link
        .replace(/[\s_]+/g, "-")
        .replace(/[^a-z0-9-]/g, "")
        .slice(0, 48);
}

function cleanName(raw: unknown): string {
    if (typeof raw !== "string") return "";
    return raw.replace(/\s+/g, " ").trim().slice(0, MAX_NAME_LENGTH);
}

let counter = 0;
function newId(): string {
    counter = (counter + 1) % 1_000_000;
    return `${Date.now().toString(36)}-${counter.toString(36)}`;
}

// ─── Helpers ──────────────────────────────────────────────────────────────

function send(ws: CustomWebSocket, data: unknown) {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}

function sendError(ws: CustomWebSocket, code: string, message: string) {
    send(ws, { type: "error", code, message });
}

function broadcast(room: Room, data: unknown, except?: CustomWebSocket) {
    const msg = JSON.stringify(data);
    room.clients.forEach(client => {
        if (client !== except && client.readyState === WebSocket.OPEN) {
            client.send(msg);
        }
    });
}

function remember(room: Room, msg: StoredMessage) {
    room.history.push(msg);
    if (room.history.length > HISTORY_SIZE) room.history.shift();
}

function systemMessage(room: Room, message: string) {
    const msg: StoredMessage = { type: "system", id: newId(), message, ts: Date.now() };
    remember(room, msg);
    broadcast(room, msg);
}

function roomUsers(room: Room): string[] {
    return Array.from(room.clients)
        .map(ws => ws.username)
        .filter(Boolean) as string[];
}

function broadcastPresence(room: Room) {
    broadcast(room, { type: "presence", users: roomUsers(room) });
}

function findByName(room: Room, name: string): CustomWebSocket | undefined {
    const lower = name.toLowerCase();
    for (const c of room.clients) {
        if (c.username?.toLowerCase() === lower) return c;
    }
    return undefined;
}

function addToRoom(ws: CustomWebSocket, room: Room, username: string, clientId: string | undefined) {
    room.clients.add(ws);
    ws.roomId = room.id;
    ws.username = username;
    ws.clientId = clientId;
}

/** Removes a socket from its room. `silent` skips the "left" notice (used for reconnects). */
function leaveRoom(ws: CustomWebSocket, silent = false) {
    const roomId = ws.roomId;
    if (!roomId) return;
    const room = rooms.get(roomId);
    ws.roomId = undefined;
    if (!room) return;

    room.clients.delete(ws);

    if (room.clients.size === 0) {
        rooms.delete(roomId);
        return;
    }

    if (!silent && ws.username) {
        broadcast(room, { type: "typing", username: ws.username, isTyping: false });
        systemMessage(room, `${ws.username} left`);
    }
    broadcastPresence(room);
}

function isRateLimited(ws: CustomWebSocket): boolean {
    const now = Date.now();
    ws.sentAt = (ws.sentAt ?? []).filter(t => now - t < RATE_WINDOW_MS);
    if (ws.sentAt.length >= RATE_MAX_MESSAGES) return true;
    ws.sentAt.push(now);
    return false;
}

function isReactionLimited(ws: CustomWebSocket): boolean {
    const now = Date.now();
    ws.reactedAt = (ws.reactedAt ?? []).filter(t => now - t < RATE_WINDOW_MS);
    if (ws.reactedAt.length >= RATE_MAX_REACTIONS) return true;
    ws.reactedAt.push(now);
    return false;
}

function findMessage(room: Room, id: unknown): StoredMessage | undefined {
    if (typeof id !== "string") return undefined;
    return room.history.find(m => m.id === id && m.type === "message");
}

/** Accepts only an https URL on an allow-listed GIF host, with sane dimensions. */
function cleanGif(raw: unknown): GifAttachment | undefined {
    if (!raw || typeof raw !== "object") return undefined;
    const g = raw as Record<string, unknown>;
    if (typeof g.url !== "string" || g.url.length > 600) return undefined;
    let url: URL;
    try {
        url = new URL(g.url);
    } catch {
        return undefined;
    }
    const host = url.hostname.toLowerCase();
    if (url.protocol !== "https:" || !GIF_HOSTS.some(h => host === h || host.endsWith(`.${h}`))) return undefined;
    const size = (v: unknown) => Math.min(2000, Math.max(1, Math.round(Number(v) || 200)));
    return {
        url: url.toString(),
        width: size(g.width),
        height: size(g.height),
        title: typeof g.title === "string" ? g.title.slice(0, 100) : "GIF",
    };
}

function replySnapshot(room: Room, id: unknown): ReplySnapshot | undefined {
    const target = findMessage(room, id);
    if (!target) return undefined;
    const sticker = target.gif?.url.startsWith("https://fonts.gstatic.com/");
    const text = target.message || (target.gif ? (sticker ? `${target.gif.title} Sticker` : "GIF") : "");
    return {
        id: target.id,
        username: target.username ?? "Someone",
        text: text.length > REPLY_PREVIEW_LENGTH ? `${text.slice(0, REPLY_PREVIEW_LENGTH - 1)}…` : text,
    };
}

// ─── Message handler ──────────────────────────────────────────────────────

export function handleMessage(ws: CustomWebSocket, raw: string) {
    let data: any;
    try {
        data = JSON.parse(raw);
    } catch {
        return;
    }
    if (!data || typeof data !== "object") return;

    const clientId = typeof data.clientId === "string" ? data.clientId.slice(0, 64) : undefined;

    switch (data.type) {
        case "create": {
            const username = cleanName(data.username);
            if (!username) return sendError(ws, "INVALID_NAME", "Enter a name to open a room.");

            leaveRoom(ws);

            const room: Room = {
                id: generateRoomId(),
                clients: new Set(),
                history: [],
                createdAt: Date.now(),
            };
            rooms.set(room.id, room);
            addToRoom(ws, room, username, clientId);

            send(ws, { type: "room_created", roomId: room.id, history: [], users: roomUsers(room) });
            broadcastPresence(room);
            return;
        }

        case "join": {
            const username = cleanName(data.username);
            const roomId = normalizeRoomId(data.roomId);
            if (!username) return sendError(ws, "INVALID_NAME", "Enter a name to join.");
            if (!roomId) return sendError(ws, "ROOM_NOT_FOUND", "Enter a room code to join.");

            const current = rooms.get(roomId);
            if (current && ws.roomId === roomId && ws.username === username) {
                return send(ws, { type: "joined", roomId, history: current.history, users: roomUsers(current) });
            }

            let room = rooms.get(roomId);

            // A reconnecting client may come back after the room emptied and was deleted.
            if (!room && data.rejoin === true) {
                room = { id: roomId, clients: new Set(), history: [], createdAt: Date.now() };
                rooms.set(roomId, room);
            }

            if (!room) {
                return sendError(ws, "ROOM_NOT_FOUND", `No room called “${roomId}” is open. Rooms close when everyone leaves.`);
            }

            const existing = findByName(room, username);
            let silent = false;
            if (existing && existing !== ws) {
                // Same browser reconnecting: replace the stale socket quietly.
                if (data.rejoin === true && clientId && existing.clientId === clientId) {
                    room.clients.delete(existing);
                    existing.roomId = undefined;
                    existing.terminate();
                    silent = true;
                } else {
                    return sendError(ws, "NAME_TAKEN", `Someone in this room is already called ${username}. Pick another name.`);
                }
            }

            if (room.clients.size >= MAX_ROOM_SIZE) {
                return sendError(ws, "ROOM_FULL", `This room is full (${MAX_ROOM_SIZE} people).`);
            }

            if (data.rejoin === true) silent = true;

            leaveRoom(ws);
            addToRoom(ws, room, username, clientId);

            send(ws, { type: "joined", roomId: room.id, history: room.history, users: roomUsers(room) });

            if (!silent) systemMessage(room, `${username} joined`);
            broadcastPresence(room);
            return;
        }

        case "message": {
            if (!ws.roomId) return;
            const room = rooms.get(ws.roomId);
            if (!room) return;

            const text = typeof data.message === "string" ? data.message.trim() : "";
            const gif = data.gif === undefined ? undefined : cleanGif(data.gif);
            if (data.gif !== undefined && !gif) {
                return sendError(ws, "BAD_GIF", "That GIF couldn't be sent.");
            }
            if (!text && !gif) return;
            if (text.length > MAX_MESSAGE_LENGTH) {
                return sendError(ws, "TOO_LONG", `Messages can be up to ${MAX_MESSAGE_LENGTH} characters.`);
            }
            if (isRateLimited(ws)) {
                return sendError(ws, "RATE_LIMITED", "You're sending messages too quickly. Wait a few seconds.");
            }

            const msg: StoredMessage = {
                type: "message",
                id: newId(),
                username: ws.username,
                message: text,
                ts: Date.now(),
            };
            if (gif) msg.gif = gif;
            const replyTo = replySnapshot(room, data.replyTo);
            if (replyTo) msg.replyTo = replyTo;
            remember(room, msg);
            broadcast(room, { ...msg, clientMsgId: typeof data.clientMsgId === "string" ? data.clientMsgId : undefined });
            return;
        }

        case "react": {
            if (!ws.roomId || !ws.username) return;
            const room = rooms.get(ws.roomId);
            if (!room) return;
            const target = findMessage(room, data.messageId);
            const emoji = typeof data.emoji === "string" ? data.emoji : "";
            if (!target || !REACTIONS.includes(emoji)) return;
            if (isReactionLimited(ws)) return;

            const me = ws.username;
            const reactions = target.reactions ?? {};
            const hadThis = reactions[emoji]?.includes(me) ?? false;
            // One reaction per person: clear any previous one, then add the new one unless it was a toggle-off.
            for (const key of Object.keys(reactions)) {
                reactions[key] = reactions[key].filter(u => u !== me);
                if (reactions[key].length === 0) delete reactions[key];
            }
            if (!hadThis) reactions[emoji] = [...(reactions[emoji] ?? []), me];
            target.reactions = reactions;

            broadcast(room, { type: "reaction", messageId: target.id, reactions });
            return;
        }

        case "edit": {
            if (!ws.roomId || !ws.username) return;
            const room = rooms.get(ws.roomId);
            if (!room) return;
            const target = findMessage(room, data.messageId);
            // Only the author can edit, and only the text.
            if (!target || target.username !== ws.username) return;
            const text = typeof data.message === "string" ? data.message.trim() : "";
            if (!text && !target.gif) return;
            if (text.length > MAX_MESSAGE_LENGTH) {
                return sendError(ws, "TOO_LONG", `Messages can be up to ${MAX_MESSAGE_LENGTH} characters.`);
            }
            if (text === target.message) return;
            if (isRateLimited(ws)) {
                return sendError(ws, "RATE_LIMITED", "You're sending messages too quickly. Wait a few seconds.");
            }

            target.message = text;
            target.editedAt = Date.now();
            // Keep quotes of this message in replies up to date, like Telegram.
            const snapshot = replySnapshot(room, target.id);
            for (const m of room.history) {
                if (m.replyTo?.id === target.id && snapshot) m.replyTo = snapshot;
            }
            broadcast(room, { type: "edited", messageId: target.id, message: text, editedAt: target.editedAt, replyText: snapshot?.text });
            return;
        }

        case "typing": {
            if (!ws.roomId) return;
            const room = rooms.get(ws.roomId);
            if (!room) return;
            broadcast(room, { type: "typing", username: ws.username, isTyping: !!data.isTyping }, ws);
            return;
        }

        case "leave": {
            leaveRoom(ws);
            send(ws, { type: "left" });
            return;
        }
    }
}

// ─── Disconnect ───────────────────────────────────────────────────────────

export function handleDisconnect(ws: CustomWebSocket) {
    leaveRoom(ws);
}

export function stats() {
    let people = 0;
    rooms.forEach(r => (people += r.clients.size));
    return { rooms: rooms.size, people };
}
