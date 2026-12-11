// Doctor desk entry point: wires everything together.

import { bindEvents } from "dom-primitive-bindings";
import { connectLiveSocket } from "/shared/live-socket.js";
import bindings from "./bindings.json" with { type: "json" };
import wsBindings from "./ws-bindings.json" with { type: "json" };
import actions from "./actions.js";
import wsActions from "./ws-actions.js";
import { refreshAppointments } from "./render.js";

// 1. One delegated listener per event type on #doctor-app (dom-primitive-bindings).
bindEvents("doctor-app", bindings, actions);

// 2. Load and draw the appointment list.
refreshAppointments();

// 3. Live updates over WebSocket (ws-primitive-bindings).
connectLiveSocket({ role: "doctor", bindings: wsBindings, actions: wsActions });

document.getElementById("patientName").focus();
