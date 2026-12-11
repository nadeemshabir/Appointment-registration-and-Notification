// What happens on each user action. bindings.json maps DOM events to these
// names; dom-primitive-bindings (v8) calls them as action(event, matchedElement).

import { api } from "./api.js";
import { form } from "./form.js";
import { state, findAppointment, nextWaiting } from "./state.js";
import { refreshAppointments, showListMessage } from "./render.js";

// Run one API call from a button: disable it while waiting, show any error.
async function runFromButton(button, task) {
    button.disabled = true;
    showListMessage("");
    try {
        await task();
        await refreshAppointments();
    } catch (error) {
        showListMessage(error.message);
        button.disabled = false;
    }
}

const setStatus = (button, id, status) => runFromButton(button, () => api.update(id, { status }));

export const actions = {
    // Register a new patient, or save the edit.
    async onSaveForm(event) {
        event.preventDefault();
        const values = form.values();
        const editingId = state.editingId;

        form.setBusy(true);
        try {
            if (editingId) {
                const saved = await api.update(editingId, values);
                form.reset();
                form.showMessage(`Appointment #${saved.appointmentNo} updated.`);
            } else {
                const created = await api.create(values);
                form.reset();
                form.showMessage(`Registered ${created.patientName} — appointment #${created.appointmentNo}.`);
            }
            await refreshAppointments();
        } catch (error) {
            const fieldErrors = form.showErrors(error.details);
            form.showMessage(fieldErrors ? "Please fix the fields above." : error.message, "error");
        } finally {
            form.setBusy(false);
        }
    },

    onCancelEdit() {
        form.reset();
        form.showMessage("");
    },

    onFieldInput(event) {
        form.clearError(event.target.id);
    },

    onCallNext(event, button) {
        const next = nextWaiting();
        if (next) setStatus(button, next.id, "Called");
    },

    onCall(event, button) {
        setStatus(button, button.dataset.id, "Called");
    },

    onComplete(event, button) {
        setStatus(button, button.dataset.id, "Completed");
    },

    onEdit(event, button) {
        const appointment = findAppointment(button.dataset.id);
        if (appointment) form.startEdit(appointment);
    },

    onDelete(event, button) {
        const appointment = findAppointment(button.dataset.id);
        if (!appointment) return;
        if (!confirm(`Delete appointment #${appointment.appointmentNo} (${appointment.patientName})?`)) return;

        runFromButton(button, async () => {
            await api.remove(appointment.id);
            if (String(state.editingId) === String(appointment.id)) form.reset();
        });
    }
};

export default actions;
