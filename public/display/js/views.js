// View specs for @keshavsoft/json-to-dom (see doctor/js/views.js for the format).

const STATUS_TEXT = {
    Called: { badge: "Called", hint: "Please go to the doctor." },
    Completed: { badge: "Completed", hint: "Consultation completed." },
    Waiting: { badge: "Waiting", hint: "Please wait." }
};

export function callCardSpec(current) {
    if (!current) {
        return {
            tagName: "div",
            classList: "call-card idle",
            children: [
                { tagName: "div", classList: "call-label", textContent: "Appointment number" },
                { tagName: "div", classList: "call-number", textContent: "—" },
                { tagName: "div", classList: "call-hint", textContent: "No appointment has been called yet." }
            ]
        };
    }

    const text = STATUS_TEXT[current.status] ?? { badge: current.status, hint: "" };
    return {
        tagName: "div",
        classList: "call-card",
        children: [
            { tagName: "div", classList: "call-label", textContent: "Appointment number" },
            { tagName: "div", classList: "call-number", textContent: String(current.appointmentNo) },
            { tagName: "div", classList: "call-name", textContent: current.patientName },
            {
                tagName: "div",
                classList: `call-status status-${String(current.status).toLowerCase()}`,
                textContent: `Status: ${text.badge}`
            },
            { tagName: "div", classList: "call-hint", textContent: text.hint }
        ]
    };
}

export function queueSpec(state) {
    const upNext = state.upNext?.length ? state.upNext.join(", ") : "—";
    return {
        tagName: "div",
        classList: "queue",
        children: [
            { tagName: "div", children: [{ tagName: "strong", textContent: "Waiting:" }, String(state.waitingCount ?? 0)] },
            { tagName: "div", children: [{ tagName: "strong", textContent: "Up next:" }, upNext] }
        ]
    };
}
