// Starts the HTTP server (Hono on Node.js) and the WebSocket hub on the same port.

import os from "node:os";
import { serve } from "@hono/node-server";
import { createApp } from "./app.js";

const PORT = Number(process.env.PORT ?? 3000);
const { app, notifier } = createApp();

// Other devices (for example a TV used as the display) open the LAN address.
function lanAddresses() {
    return Object.values(os.networkInterfaces())
        .flat()
        .filter((net) => net && net.family === "IPv4" && !net.internal)
        .map((net) => net.address);
}

const server = serve({ fetch: app.fetch, port: PORT, hostname: "0.0.0.0" }, () => {
    console.log(`Appointment system running on port ${PORT}`);
    console.log(`  Doctor desk : http://localhost:${PORT}/doctor/`);
    console.log(`  Display     : http://localhost:${PORT}/display/`);
    for (const address of lanAddresses()) {
        console.log(`  On your network: http://${address}:${PORT}/display/`);
    }
});

notifier.attach(server);

server.on("error", (error) => {
    if (error.code === "EADDRINUSE") {
        console.error(`Port ${PORT} is already in use. Stop the other program or run with PORT=3001.`);
        process.exit(1);
    }
    throw error;
});

function shutdown() {
    notifier.close();
    server.close(() => process.exit(0));
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
