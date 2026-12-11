// WebSocket actions for the doctor page (wired by ws-bindings.json).
// Any change made anywhere (another doctor tab, another PC) refreshes this list.

import { refreshAppointments } from "./render.js";

function setConnection(online) {
    const badge = document.getElementById("connection");
    badge.textContent = online ? "Live" : "Reconnecting…";
    badge.className = `conn ${online ? "conn-online" : "conn-offline"}`;
}

export const wsActions = {
    onConnected() {
        setConnection(true);
    },

    onState(payload) {
        const displays = payload.displays ?? 0;
        document.getElementById("display-count").textContent = `Displays: ${displays}`;
        if (payload.event !== "presence") refreshAppointments();
    },

    onServerError(payload) {
        console.warn("Server:", payload.message);
    },

    onDisconnected() {
        setConnection(false);
    }
};

export default wsActions;
