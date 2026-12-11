import test from "node:test";
import assert from "node:assert/strict";
import {
    STATUS, validatePatient, nextAppointmentNo, nextId, planRegistration, planUpdate, canChangeStatus
} from "../server/appointments/rules.js";
import { buildDisplayState } from "../server/notifier/display-state.js";

const NOW = new Date("2026-12-12T10:00:00.000Z");

test("validatePatient cleans spaces and accepts a valid patient", () => {
    const { errors, values } = validatePatient({ patientName: "  Ramesh   Kumar ", mobileNumber: "98481 63021" });
    assert.deepEqual(errors, {});
    assert.deepEqual(values, { patientName: "Ramesh Kumar", mobileNumber: "9848163021" });
});

test("validatePatient rejects short names, digits in names and wrong mobile numbers", () => {
    assert.ok(validatePatient({ patientName: "A", mobileNumber: "9848163021" }).errors.patientName);
    assert.ok(validatePatient({ patientName: "R2D2", mobileNumber: "9848163021" }).errors.patientName);
    assert.ok(validatePatient({ patientName: "Ramesh", mobileNumber: "12345" }).errors.mobileNumber);
    assert.ok(validatePatient({ patientName: "Ramesh", mobileNumber: "98481630210" }).errors.mobileNumber);
    assert.ok(validatePatient({}).errors.patientName);
});

test("validatePatient accepts names in other scripts", () => {
    assert.deepEqual(validatePatient({ patientName: "రమేష్", mobileNumber: "9848163021" }).errors, {});
});

test("appointment numbers continue from the highest number", () => {
    assert.equal(nextAppointmentNo([]), 1);
    assert.equal(nextAppointmentNo([{ appointmentNo: 1 }, { appointmentNo: 7 }, { appointmentNo: 3 }]), 8);
});

test("nextId is unique even within the same millisecond", () => {
    assert.equal(nextId([], 1000), 1000);
    assert.equal(nextId([{ id: 1000 }], 1000), 1001);
});

test("planRegistration builds a Waiting appointment and ignores client fields", () => {
    const plan = planRegistration({ patientName: "Sunita", mobileNumber: "9848163022", status: "Completed", id: 5 }, [{ id: 1, appointmentNo: 4 }], NOW);
    assert.equal(plan.ok, true);
    assert.deepEqual(plan.record, {
        id: NOW.getTime(),
        appointmentNo: 5,
        patientName: "Sunita",
        mobileNumber: "9848163022",
        status: STATUS.WAITING,
        registeredAt: NOW.toISOString(),
        calledAt: null,
        completedAt: null
    });
});

test("status changes follow Waiting -> Called -> Completed", () => {
    assert.equal(canChangeStatus("Waiting", "Called"), true);
    assert.equal(canChangeStatus("Called", "Called"), true); // recall
    assert.equal(canChangeStatus("Called", "Completed"), true);
    assert.equal(canChangeStatus("Waiting", "Completed"), false);
    assert.equal(canChangeStatus("Completed", "Called"), false);
});

test("planUpdate sets calledAt / completedAt and the event", () => {
    const called = planUpdate({ status: "Waiting" }, { status: "Called" }, NOW);
    assert.deepEqual(called, { ok: true, changes: { status: "Called", calledAt: NOW.toISOString() }, event: "called" });

    const completed = planUpdate({ status: "Called" }, { status: "Completed" }, NOW);
    assert.deepEqual(completed, { ok: true, changes: { status: "Completed", completedAt: NOW.toISOString() }, event: "updated" });
});

test("planUpdate refuses bad changes with the right HTTP status", () => {
    assert.equal(planUpdate({ status: "Waiting" }, { status: "Completed" }).httpStatus, 409);
    assert.equal(planUpdate({ status: "Waiting" }, { status: "Done" }).httpStatus, 400);
    assert.equal(planUpdate({ status: "Waiting" }, { appointmentNo: 9 }).httpStatus, 400);
    assert.equal(planUpdate({ status: "Waiting" }, {}).httpStatus, 400);
    assert.equal(planUpdate({ status: "Waiting" }, { mobileNumber: "1" }).httpStatus, 400);
});

test("buildDisplayState picks the latest called appointment and hides the mobile number", () => {
    const rows = [
        { id: 1, appointmentNo: 1, patientName: "A One", mobileNumber: "9000000001", status: "Completed", calledAt: "2026-12-12T09:00:00.000Z" },
        { id: 2, appointmentNo: 2, patientName: "B Two", mobileNumber: "9000000002", status: "Called", calledAt: "2026-12-12T09:30:00.000Z" },
        { id: 4, appointmentNo: 4, patientName: "D Four", mobileNumber: "9000000004", status: "Waiting", calledAt: null },
        { id: 3, appointmentNo: 3, patientName: "C Three", mobileNumber: "9000000003", status: "Waiting", calledAt: null }
    ];
    const state = buildDisplayState(rows, "called", NOW);
    assert.equal(state.type, "state");
    assert.equal(state.event, "called");
    assert.deepEqual(state.current, { id: 2, appointmentNo: 2, patientName: "B Two", status: "Called", calledAt: "2026-12-12T09:30:00.000Z" });
    assert.equal("mobileNumber" in state.current, false);
    assert.equal(state.waitingCount, 2);
    assert.deepEqual(state.upNext, [3, 4]);
});

test("buildDisplayState with no calls has no current appointment", () => {
    assert.equal(buildDisplayState([], "snapshot", NOW).current, null);
});
