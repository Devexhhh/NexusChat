# Nexus

Chat rooms that disappear when everyone leaves. Pick a name, open a room, share the link. Nothing is written to disk: when the last person leaves, the room and its messages are deleted.

- `frontend/` — Next.js 16 + Tailwind 4 + Motion, deployed on Vercel
- `backend/` — Node + `ws` WebSocket server, deployed on Render (free tier)

## Features

- Word room codes (`quiet-otter-42`) and invite links (`/chat?room=…`)
- The last 50 messages are kept while a room is open, so late joiners can catch up
- Typing indicators, live list of who's in the room
- One name per person per room
- Automatic reconnect: after a dropped connection or a server restart you're put back in the same room
- Wakes a sleeping Render instance on page load and explains the wait in the lobby
- Rate limit (12 messages per 5 seconds), 2000-character messages, 50 people per room
- Unread count in the tab title while the tab is in the background

## Design credits

- Display type: [Sinistre](https://www.collletttivo.it/typefaces/sinistre) by Jules Durand / Collletttivo, SIL Open Font License (`frontend/public/fonts/Sinistre-OFL.txt`)
- Text type: [Funnel Display](https://fonts.google.com/specimen/Funnel+Display) via Google Fonts
- Effects vendored from [React Bits](https://reactbits.dev) (`app/components/bits/`) and [Magic UI](https://magicui.design), also listed on 21st.dev (`app/components/magicui/`)

## Run locally

```bash
# terminal 1 — backend on :4000
cd backend
npm install
PORT=4000 npm run dev

# terminal 2 — frontend on :3000
cd frontend
npm install
echo NEXT_PUBLIC_WS_URL=ws://localhost:4000/ws > .env.local
npm run dev
```

## Deploy

**Render (backend)**: build command `npm install && npm run build`, start command `npm start`, root directory `backend`. Health check path: `/health`.

**Vercel (frontend)**: root directory `frontend`. Set the environment variable
`NEXT_PUBLIC_WS_URL=wss://<your-service>.onrender.com/ws`.

The frontend derives the wake-up URL (`https://<your-service>.onrender.com/health`) from that variable.

## Protocol

Client → server: `create {username}`, `join {roomId, username, rejoin?}`, `message {message}`, `typing {isTyping}`, `leave`.
Every client message may include a `clientId` (per browser tab) so a reconnect can replace its own stale connection.

Server → client: `room_created` / `joined {roomId, history, users}`, `message {id, username, message, ts}`, `system {id, message, ts}`, `presence {users}`, `typing {username, isTyping}`, `left`, `error {code, message}`.

Error codes: `ROOM_NOT_FOUND`, `NAME_TAKEN`, `ROOM_FULL`, `INVALID_NAME`, `TOO_LONG`, `RATE_LIMITED`.
