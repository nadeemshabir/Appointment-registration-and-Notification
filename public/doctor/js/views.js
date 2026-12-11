// View specs for @keshavsoft/json-to-dom.
// Each function turns data into a JSON description of the HTML:
//   { tagName, classList, textContent, attributes, children }
// json-to-dom then builds the real DOM. Text is set with textContent,
// so a patient name can never inject HTML.

const STATUS_CLASS = {
    Waiting: "status-waiting",
    Called: "status-called",
    Completed: "status-completed"
};

const formatTime = (iso) => (iso
    ? new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : "–");

const cell = (textContent, classList = "") => ({ tagName: "td", classList, textContent: String(textContent) });

const statusBadge = (status) => ({
    tagName: "span",
    classList: `status ${STATUS_CLASS[status] ?? ""}`,
    textContent: status
});

// data-action tells dom-primitive-bindings which action to run (see bindings.json).
const actionButton = (action, label, id, style) => ({
    tagName: "button",
    classList: `btn btn-sm ${style}`,
    textContent: label,
    attributes: { type: "button", "data-action": action, "data-id": String(id) }
});

function rowActions(item) {
    const buttons = {
        Waiting: [
            actionButton("call", "📣 Call", item.id, "btn-primary"),
            actionButton("edit", "Edit", item.id, "btn-ghost"),
            actionButton("delete", "Delete", item.id, "btn-danger-ghost")
        ],
        Called: [
            actionButton("call", "🔁 Recall", item.id, "btn-ghost"),
            actionButton("complete", "✔ Complete", item.id, "btn-success"),
            actionButton("edit", "Edit", item.id, "btn-ghost")
        ],
        Completed: [
            actionButton("delete", "Delete", item.id, "btn-danger-ghost")
        ]
    };
    return { tagName: "div", classList: "row-actions", children: buttons[item.status] ?? [] };
}

function appointmentRow(item) {
    return {
        tagName: "tr",
        classList: `row-${String(item.status).toLowerCase()}`,
        children: [
            cell(item.appointmentNo, "num"),
            cell(item.patientName, "name"),
            cell(item.mobileNumber),
            cell(formatTime(item.registeredAt)),
            { tagName: "td", children: [statusBadge(item.status)] },
            { tagName: "td", children: [rowActions(item)] }
        ]
    };
}

export function tableSpec(appointments) {
    if (appointments.length === 0) {
        return { tagName: "p", classList: "empty", textContent: "No appointments yet. Register a patient to start." };
    }

    const headers = ["No.", "Patient", "Mobile", "Registered", "Status", "Actions"];
    return {
        tagName: "table",
        classList: "table",
        children: [
            { tagName: "thead", children: [{ tagName: "tr", children: headers.map((text) => ({ tagName: "th", textContent: text })) }] },
            { tagName: "tbody", children: appointments.map(appointmentRow) }
        ]
    };
}

export function nowServingSpec(current) {
    if (!current) {
        return {
            tagName: "div",
            classList: "now-serving idle",
            children: [{
                tagName: "div",
                classList: "ns-text",
                children: [
                    { tagName: "div", classList: "ns-label", textContent: "Now serving" },
                    { tagName: "div", classList: "muted", textContent: "No patient is called. Press “Call next” to call the next patient." }
                ]
            }]
        };
    }

    return {
        tagName: "div",
        classList: "now-serving",
        children: [
            { tagName: "div", classList: "ns-number", textContent: String(current.appointmentNo) },
            {
                tagName: "div",
                classList: "ns-text",
                children: [
                    { tagName: "div", classList: "ns-label", textContent: `Now serving · called at ${formatTime(current.calledAt)}` },
                    { tagName: "div", classList: "ns-name", textContent: current.patientName }
                ]
            },
            {
                tagName: "div",
                classList: "ns-actions",
                children: [
                    actionButton("call", "🔁 Recall", current.id, "btn-ghost"),
                    actionButton("complete", "✔ Complete", current.id, "btn-success")
                ]
            }
        ]
    };
}

export function summarySpec(appointments) {
    const count = (status) => appointments.filter((item) => item.status === status).length;
    return {
        tagName: "div",
        classList: "summary",
        children: ["Waiting", "Called", "Completed"].map((status) => ({
            tagName: "span",
            classList: `status ${STATUS_CLASS[status]}`,
            textContent: `${status}: ${count(status)}`
        }))
    };
}
