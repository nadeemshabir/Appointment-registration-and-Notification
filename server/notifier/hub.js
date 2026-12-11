// WebSocket hub: keeps every open screen up to date.
//
// - Path: /ws?role=display (display screens) or /ws?role=doctor
// - On connect, the new screen gets a "snapshot" at once. This is how a
//   display recovers the current appointment after a browser refresh.
// - After every change, publish() sends the new state to all screens, so
//   any number of display screens stay in sync.
// - A ping every 30 s removes dead connections, so the display count is right.

import { WebSocketServer } from "ws";
import { buildDisplayState } from "./display-state.js";

const HEARTBEAT_MS = 30_000;

export function createNotifier({ store, logger = console }) {
    const clients = new Set(); // { socket, role, alive }
    let wss = null;
    let heartbeat = null;

    const displayCount = () => [...clients].filter((client) => client.role === "display").length;

    async function buildMessage(event) {
        const rows = await store.list();
        return { ...buildDisplayState(rows, event), displays: displayCount() };
    }

    function send(socket, message) {
        if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
    }

    async function publish(event) {
        if (clients.size === 0) return;
        const message = await buildMessage(event);
        for (const client of clients) send(client.socket, message);
    }

    const publishSafely = (event) => publish(event).catch((error) => logger.error("Notify failed:", error));

    async function onConnection(socket, request) {
        const role = new URL(request.url, "http://localhost").searchParams.get("role") === "display" ? "display" : "doctor";
        const client = { socket, role, alive: true };
        clients.add(client);

        socket.on("pong", () => { client.alive = true; });
        socket.on("error", (error) => logger.error("WebSocket error:", error.message));
        socket.on("close", () => {
            clients.delete(client);
            if (role === "display") publishSafely("presence");
        });

        try {
            send(socket, await buildMessage("snapshot"));
        } catch (error) {
            logger.error("Snapshot failed:", error);
            send(socket, { type: "error", message: "Could not load the current state." });
        }
        if (role === "display") publishSafely("presence"); // doctor screens update their display count
    }

    function attach(server) {
        wss = new WebSocketServer({ server, path: "/ws" });
        wss.on("connection", onConnection);

        heartbeat = setInterval(() => {
            for (const client of clients) {
                if (!client.alive) {
                    client.socket.terminate();
                    continue;
                }
                client.alive = false;
                client.socket.ping();
            }
        }, HEARTBEAT_MS);
        heartbeat.unref();
    }

    function close() {
        clearInterval(heartbeat);
        for (const client of clients) client.socket.terminate();
        clients.clear();
        wss?.close();
    }

    return { attach, publish, close, displayCount };
}

export default createNotifier;
