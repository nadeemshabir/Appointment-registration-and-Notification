// The registration form. It has two modes:
//   - register: empty form, "Register" button  -> POST
//   - edit:     filled with one appointment     -> PUT

import { state } from "./state.js";

const FIELDS = ["patientName", "mobileNumber"];
const byId = (id) => document.getElementById(id);

export const form = {
    values() {
        return {
            patientName: byId("patientName").value,
            mobileNumber: byId("mobileNumber").value
        };
    },

    // Shows the message under each field. Returns true if any field had an error.
    showErrors(details = {}) {
        for (const field of FIELDS) {
            const message = details[field] ?? "";
            byId(`${field}-error`).textContent = message;
            byId(field).setAttribute("aria-invalid", message ? "true" : "false");
        }
        const firstInvalid = FIELDS.find((field) => details[field]);
        if (firstInvalid) byId(firstInvalid).focus();
        return Boolean(firstInvalid);
    },

    clearError(field) {
        if (!FIELDS.includes(field)) return;
        byId(`${field}-error`).textContent = "";
        byId(field).setAttribute("aria-invalid", "false");
    },

    showMessage(text, kind = "ok") {
        const element = byId("form-message");
        element.textContent = text;
        element.className = `form-message ${kind}`;
    },

    setBusy(busy) {
        byId("submit-button").disabled = busy;
    },

    startEdit(appointment) {
        state.editingId = appointment.id;
        byId("patientName").value = appointment.patientName;
        byId("mobileNumber").value = appointment.mobileNumber;
        byId("form-title").textContent = `Edit appointment #${appointment.appointmentNo}`;
        byId("submit-button").textContent = "Save changes";
        byId("cancel-edit").hidden = false;
        byId("doctor-app").classList.add("editing");
        this.showErrors();
        this.showMessage("");
        byId("patientName").focus();
    },

    reset() {
        state.editingId = null;
        byId("register-form").reset();
        byId("form-title").textContent = "Register patient";
        byId("submit-button").textContent = "Register";
        byId("cancel-edit").hidden = true;
        byId("doctor-app").classList.remove("editing");
        this.showErrors();
        byId("patientName").focus();
    }
};

export default form;
