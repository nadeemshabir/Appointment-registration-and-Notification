// Draws the display from a state message, and remembers the last state.
// The cache lets the screen show the last known appointment at once after a
// refresh, even before the WebSocket is connected (or if the server is down).

import jsonToDom from "@keshavsoft/json-to-dom";
import { callCardSpec, queueSpec } from "./views.js";

const CACHE_KEY = "appointment-display:last-state";
const FLASH_MS = 3000;

export function renderState(state) {
    jsonToDom({ jsonSpec: callCardSpec(state.current), targetHtmlId: "now-serving" });
    jsonToDom({ jsonSpec: queueSpec(state), targetHtmlId: "queue-info" });
}

export function flash() {
    const stage = document.getElementById("now-serving");
    stage.classList.remove("flash");
    void stage.offsetWidth; // restart the CSS animation
    stage.classList.add("flash");
    setTimeout(() => stage.classList.remove("flash"), FLASH_MS);
}

export function saveState(state) {
    try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(state));
    } catch {
        // storage full or blocked: the live data still works
    }
}

export function loadState() {
    try {
        return JSON.parse(localStorage.getItem(CACHE_KEY)) ?? null;
    } catch {
        return null;
    }
}
