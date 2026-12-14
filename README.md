# Nexus

Chat rooms that disappear when everyone leaves. Pick a name, open a room, share the link. Nothing is written to disk: when the last person leaves, the room and its messages are deleted.

- `frontend/` — Next.js 16 + Tailwind 4 + Motion, deployed on Vercel
- `backend/` — Node + `ws` WebSocket server, deployed on Render (free tier)

## Features

- Word room codes (`quiet-otter-42`) and invite links (`/chat?room=…`)
- The last 50 messages are kept while a room is open, so late joiners can catch up
- Typing indicators, live list of who's in the room
- Reactions, Telegram style: one per person per message (👍 ❤️ 😂 😮 😢 🔥 👏 🎉); double-click or double-tap for a quick 👍
- Replies: swipe a message left on touch screens, or use the hover Reply button or the right-click menu on desktop
- Edit your own messages (right-click → Edit, the hover pencil, or Up arrow in an empty box); others see "edited", and quotes of the message update
- Free animated stickers (Google's Noto Animated Emoji, CC BY 4.0), no key needed
- GIFs from KLIPY (needs a free API key, see Deploy)
- Themes: Navy (default), Blush and Mono, saved in the browser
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

**GIFs**: create a free API key in the KLIPY Partner Panel (https://partner.klipy.com) and set it on Vercel as
`KLIPY_API_KEY` (server-side only, no `NEXT_PUBLIC_` prefix). Testing keys allow 100 requests an hour; request
production access in the panel for more. Without a key the GIF picker says GIFs aren't switched on.
The backend only accepts GIF URLs from `klipy.com` and `fonts.gstatic.com` (stickers) and their subdomains;
if KLIPY serves media from another host, set `GIF_HOSTS=klipy.com,fonts.gstatic.com,other-host.com` on Render.

The frontend derives the wake-up URL (`https://<your-service>.onrender.com/health`) from that variable.

## Protocol

Client → server: `create {username}`, `join {roomId, username, rejoin?}`, `message {message, replyTo?, gif?}`, `react {messageId, emoji}`, `edit {messageId, message}` (author only), `typing {isTyping}`, `leave`.
Every client message may include a `clientId` (per browser tab) so a reconnect can replace its own stale connection.

Server → client: `room_created` / `joined {roomId, history, users}`, `message {id, username, message, ts, replyTo?, gif?, reactions?, editedAt?}`, `reaction {messageId, reactions}`, `edited {messageId, message, editedAt, replyText?}`, `system {id, message, ts}`, `presence {users}`, `typing {username, isTyping}`, `left`, `error {code, message}`.

`gif` is `{url, width, height, title}`; `replyTo` is a snapshot `{id, username, text}`; `reactions` maps each emoji to the names who picked it.

Error codes: `ROOM_NOT_FOUND`, `NAME_TAKEN`, `ROOM_FULL`, `INVALID_NAME`, `TOO_LONG`, `RATE_LIMITED`, `BAD_GIF`.

## Apps

Both apps are thin shells around the live site (`https://nexus-chat-three-swart.vercel.app/`), so site deploys
reach them without a new install. They add `NexusApp/windows` or `NexusApp/android` to the user agent, which
hides the "Get the app" section inside them. The landing page links to the files on the latest GitHub
release (`releases/latest/download/Nexus-Setup.exe` and `Nexus.apk`), so keep those file names.

**Windows (Electron)**: in `desktop/`, `npm install`, then `npm run dist` → `desktop/dist/Nexus-Setup.exe`.
`npm start` runs it without installing; `NEXUS_URL=http://localhost:3000/` points it at a local site.
The installer is unsigned, so SmartScreen warns until it builds reputation or is signed with a certificate.

**Android (Capacitor)**: needs JDK 21 and the Android SDK (platform 37, build-tools 37). In `mobile/`,
`npm install`, `npx cap sync android`, then in `mobile/android` run `gradlew assembleRelease` →
`app/build/outputs/apk/release/app-release.apk` (publish it as `Nexus.apk`). Set `sdk.dir` in
`mobile/android/local.properties`. Release builds are signed with the key described by
`~/.nexus-signing/keystore.properties` (or the file `NEXUS_KEYSTORE_PROPERTIES` points to); it is not in the
repo. Keep it safe: Android only accepts updates signed with the same key. `npm run icons` regenerates icons
and splash screens from `mobile/assets/`.
