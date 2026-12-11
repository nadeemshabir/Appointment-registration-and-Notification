// Loads the list from the API and draws it with @keshavsoft/json-to-dom.
// A single root spec replaces the old content of the target element.

import jsonToDom from "@keshavsoft/json-to-dom";
import { api } from "./api.js";
import { state, sortedAppointments, currentAppointment } from "./state.js";
import { tableSpec, nowServingSpec, summarySpec } from "./views.js";

export function renderAppointments() {
    const appointments = sortedAppointments();

    jsonToDom({ jsonSpec: tableSpec(appointments), targetHtmlId: "appointments-table" });
    jsonToDom({ jsonSpec: nowServingSpec(currentAppointment()), targetHtmlId: "now-serving" });
    jsonToDom({ jsonSpec: summarySpec(appointments), targetHtmlId: "summary" });

    document.getElementById("call-next").disabled = !appointments.some((item) => item.status === "Waiting");
}

export function showListMessage(text = "") {
    document.getElementById("list-message").textContent = text;
}

// Several refreshes can overlap (own action + WebSocket message).
// Only the newest one is drawn, so old data never overwrites new data.
let latestRequest = 0;

export async function refreshAppointments() {
    const requestNo = ++latestRequest;
    try {
        const rows = await api.list();
        if (requestNo !== latestRequest) return;
        state.appointments = rows;
        renderAppointments();
    } catch (error) {
        if (requestNo === latestRequest) showListMessage(error.message);
    }
}
