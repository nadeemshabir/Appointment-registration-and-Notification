// In-memory state of the doctor page. The server (JSON file) is the source of truth;
// this is only the last list we loaded.

export const state = {
    appointments: [],
    editingId: null
};

export function findAppointment(id) {
    return state.appointments.find((item) => String(item.id) === String(id)) ?? null;
}

export function sortedAppointments() {
    return [...state.appointments].sort((a, b) => a.appointmentNo - b.appointmentNo);
}

// The patient with the doctor now: the latest one with status "Called".
export function currentAppointment() {
    return state.appointments
        .filter((item) => item.status === "Called")
        .sort((a, b) => String(b.calledAt).localeCompare(String(a.calledAt)))[0] ?? null;
}

// "Call next" picks the lowest number that is still waiting.
export function nextWaiting() {
    return sortedAppointments().find((item) => item.status === "Waiting") ?? null;
}
