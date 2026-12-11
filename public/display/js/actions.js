// DOM actions for the display (wired by bindings.json via dom-primitive-bindings).

import { setSound, isSoundOn, chime } from "./sound.js";

export const actions = {
    onToggleSound(event, button) {
        const on = !isSoundOn();
        setSound(on);
        button.textContent = on ? "🔊 Sound on" : "🔇 Click to turn on sound";
        button.classList.toggle("on", on);
        if (on) chime(); // short test sound so staff know it works
    }
};

export default actions;
