export const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:4000/ws";

/** HTTP address of the same server, used to wake a sleeping Render instance. */
export function healthUrl(): string | null {
  try {
    const u = new URL(WS_URL);
    u.protocol = u.protocol === "wss:" ? "https:" : "http:";
    u.pathname = "/health";
    u.search = "";
    return u.toString();
  } catch {
    return null;
  }
}

export function normalizeRoomCode(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^.*[?&]room=/, "")
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .slice(0, 48);
}

export function inviteLink(roomId: string): string {
  if (typeof window === "undefined") return `/chat?room=${roomId}`;
  return `${window.location.origin}/chat?room=${encodeURIComponent(roomId)}`;
}

/** Stable colour per name: tints that sit between the steel and parchment of the palette. */
const NAME_COLORS = ["#a9bde0", "#d9c3a5", "#b8b0e6", "#9fcfc4", "#e0b4b4", "#c7d59a", "#e6cf9a"];

export function colorFor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return NAME_COLORS[h % NAME_COLORS.length];
}
