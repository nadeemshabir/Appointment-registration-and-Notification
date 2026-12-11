// Display entry point.

import { bindEvents } from "dom-primitive-bindings";
import { connectLiveSocket } from "/shared/live-socket.js";
import bindings from "./bindings.json" with { type: "json" };
import wsBindings from "./ws-bindings.json" with { type: "json" };
import actions from "./actions.js";
import wsActions from "./ws-actions.js";
import { renderState, loadState } from "./render.js";

// 1. Show the last known state at once (recovery after refresh).
//    The server sends a fresh snapshot as soon as the socket opens.
renderState(loadState() ?? { current: null, waitingCount: 0, upNext: [] });

// 2. Sound on/off button.
bindEvents("display-app", bindings, actions);

// 3. Live updates. role=display lets the server count the display screens.
connectLiveSocket({ role: "display", bindings: wsBindings, actions: wsActions });

// 4. Clock.
const clock = document.getElementById("clock");
const tick = () => {
    clock.textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};
tick();
setInterval(tick, 1000);
