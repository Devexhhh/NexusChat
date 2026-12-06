import { WebSocket } from "ws";

// ─── Types ────────────────────────────────────────────────────────────────

export interface CustomWebSocket extends WebSocket {
    roomId?: string;
    username?: string;
    clientId?: string;
    isAlive?: boolean;
    sentAt?: number[];
}

interface StoredMessage {
    type: "message" | "system";
    id: string;
    username?: string;
    message: string;
    ts: number;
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
            if (!text) return;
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
            remember(room, msg);
            broadcast(room, { ...msg, clientMsgId: typeof data.clientMsgId === "string" ? data.clientMsgId : undefined });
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
