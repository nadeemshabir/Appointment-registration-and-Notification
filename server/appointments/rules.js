// Business rules for appointments.
// Pure functions only (no file or network access), so they are easy to test.

export const STATUS = Object.freeze({
    WAITING: "Waiting",
    CALLED: "Called",
    COMPLETED: "Completed"
});

// Which status changes are allowed. "Called" -> "Called" means "call again" (recall).
const ALLOWED_CHANGES = {
    [STATUS.WAITING]: [STATUS.CALLED],
    [STATUS.CALLED]: [STATUS.CALLED, STATUS.COMPLETED],
    [STATUS.COMPLETED]: []
};

const EDITABLE_FIELDS = ["patientName", "mobileNumber", "status"];
// 2-60 chars, starts with a letter. \p{M} = vowel signs in Indian scripts (e.g. Telugu "రమేష్").
const NAME_PATTERN = /^\p{L}[\p{L}\p{M} .'-]{1,59}$/u;
const MOBILE_PATTERN = /^\d{10}$/;

const hasErrors = (errors) => Object.keys(errors).length > 0;

export function cleanName(value) {
    return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

export function cleanMobile(value) {
    return String(value ?? "").replace(/[\s-]/g, "");
}

// Checks name and mobile. With partial: true, only the fields that are present.
export function validatePatient(input, { partial = false } = {}) {
    const errors = {};
    const values = {};

    if (!partial || input.patientName !== undefined) {
        const name = cleanName(input.patientName);
        if (NAME_PATTERN.test(name)) values.patientName = name;
        else errors.patientName = "Enter a name with 2 to 60 letters.";
    }

    if (!partial || input.mobileNumber !== undefined) {
        const mobile = cleanMobile(input.mobileNumber);
        if (MOBILE_PATTERN.test(mobile)) values.mobileNumber = mobile;
        else errors.mobileNumber = "Enter a 10-digit mobile number.";
    }

    return { errors, values };
}

// Appointment numbers run 1, 2, 3 ... (highest existing number + 1).
export function nextAppointmentNo(rows) {
    return rows.reduce((max, row) => Math.max(max, Number(row.appointmentNo) || 0), 0) + 1;
}

// The generated create handler uses Date.now() as id when none is given.
// We set the id ourselves so two registrations in the same millisecond
// still get different ids.
export function nextId(rows, nowMs) {
    const maxId = rows.reduce((max, row) => Math.max(max, Number(row.id) || 0), 0);
    return Math.max(nowMs, maxId + 1);
}

// Result: { ok: true, record } or { ok: false, httpStatus, errors }.
export function planRegistration(input, rows, now = new Date()) {
    const { errors, values } = validatePatient(input ?? {});
    if (hasErrors(errors)) return { ok: false, httpStatus: 400, errors };

    return {
        ok: true,
        record: {
            id: nextId(rows, now.getTime()),
            appointmentNo: nextAppointmentNo(rows),
            patientName: values.patientName,
            mobileNumber: values.mobileNumber,
            status: STATUS.WAITING,
            registeredAt: now.toISOString(),
            calledAt: null,
            completedAt: null
        }
    };
}

export function canChangeStatus(from, to) {
    return ALLOWED_CHANGES[from]?.includes(to) ?? false;
}

// Works out what to save for an edit or a status change.
// Result: { ok: true, changes, event } or { ok: false, httpStatus, errors }.
// event is "called" when the patient is called (the display plays a sound).
export function planUpdate(current, input, now = new Date()) {
    const unknown = Object.keys(input ?? {}).filter((key) => !EDITABLE_FIELDS.includes(key));
    if (unknown.length) {
        return { ok: false, httpStatus: 400, errors: { fields: `These fields cannot be changed: ${unknown.join(", ")}.` } };
    }

    const { errors, values } = validatePatient(input, { partial: true });
    if (hasErrors(errors)) return { ok: false, httpStatus: 400, errors };

    const changes = { ...values };
    let event = "updated";

    if (input.status !== undefined) {
        if (!Object.values(STATUS).includes(input.status)) {
            return { ok: false, httpStatus: 400, errors: { status: `Status must be one of: ${Object.values(STATUS).join(", ")}.` } };
        }
        if (!canChangeStatus(current.status, input.status)) {
            return { ok: false, httpStatus: 409, errors: { status: `Cannot change status from ${current.status} to ${input.status}.` } };
        }

        changes.status = input.status;
        if (input.status === STATUS.CALLED) {
            changes.calledAt = now.toISOString();
            event = "called";
        }
        if (input.status === STATUS.COMPLETED) {
            changes.completedAt = now.toISOString();
        }
    }

    if (Object.keys(changes).length === 0) {
        return { ok: false, httpStatus: 400, errors: { fields: "Nothing to update." } };
    }

    return { ok: true, changes, event };
}
