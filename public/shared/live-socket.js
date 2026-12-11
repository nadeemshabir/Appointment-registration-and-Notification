// Opens the WebSocket to the server and keeps it open.
// ws-primitive-bindings (KeshavSoft) routes each socket event to an action:
// bindings.json says which event / message "type" goes to which action.
// If the connection drops, we open a new socket after 1 s, 2 s, 4 s ... (max 10 s).

import { bindWs } from "ws-primitive-bindings";

const MAX_DELAY_MS = 10_000;

export function connectLiveSocket({ role, bindings, actions }) {
    let attempt = 0;

    function open() {
        const protocol = location.protocol === "https:" ? "wss:" : "ws:";
        const socket = new WebSocket(`${protocol}//${location.host}/ws?role=${role}`);

        bindWs(socket, bindings, actions);

        socket.addEventListener("open", () => { attempt = 0; });
        socket.addEventListener("close", () => {
            const delay = Math.min(1000 * 2 ** attempt, MAX_DELAY_MS);
            attempt += 1;
            setTimeout(open, delay);
        });
    }

    open();
}

export default connectLiveSocket;
