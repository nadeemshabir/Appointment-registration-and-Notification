// WebSocket actions for the display (wired by ws-bindings.json via ws-primitive-bindings).

import { renderState, saveState, flash } from "./render.js";
import { announce } from "./sound.js";

function setConnection(online) {
    const badge = document.getElementById("connection");
    badge.textContent = online ? "Live" : "Reconnecting…";
    badge.className = `conn ${online ? "conn-online" : "conn-offline"}`;
}

export const wsActions = {
    onConnected() {
        setConnection(true);
    },

    // Every change on the server sends a "state" message.
    // event === "called" means the doctor just called (or recalled) a patient.
    // A "snapshot" (sent after connect / refresh) only redraws, with no sound.
    onState(state) {
        renderState(state);
        saveState(state);

        if (state.event === "called" && state.current) {
            flash();
            announce(state.current);
        }
    },

    onServerError(payload) {
        console.warn("Server:", payload.message);
    },

    onDisconnected() {
        setConnection(false);
    }
};

export default wsActions;
