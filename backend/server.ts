import http from "http";
import { WebSocketServer } from "ws";
import { attachWebSocketHandlers } from "./ws/wsHandler";
import { stats } from "./ws/roomManager";

const PORT = process.env.PORT || 3000;
const startedAt = Date.now();

const server = http.createServer((req, res) => {
    // The frontend pings /health to wake the Render free-tier instance
    // before opening the socket, so it needs CORS.
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cache-Control", "no-store");

    const path = (req.url || "/").split("?")[0];

    if (path === "/health") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true, uptime: Math.round((Date.now() - startedAt) / 1000), ...stats() }));
        return;
    }

    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("Nexus WebSocket server running");
});

const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 16 * 1024,
});

attachWebSocketHandlers(wss);

server.on("upgrade", (req, socket, head) => {
    const url = new URL(req.url!, `http://${req.headers.host}`);

    if (url.pathname === "/ws") {
        wss.handleUpgrade(req, socket, head, (ws) => {
            wss.emit("connection", ws, req);
        });
    } else {
        socket.destroy();
    }
});

server.listen(Number(PORT), "0.0.0.0", () => {
    console.log(`WebSocket server running on ${PORT}`);
});
