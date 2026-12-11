// Builds the message the screens receive over the WebSocket.
// Pure function: the same rows always give the same message.
//
// "current" = the most recently called appointment (status Called or
// Completed), so the display always shows the latest status.
// The mobile number is left out on purpose: the display is a public screen.

const UP_NEXT_COUNT = 3;

const publicView = (row) => ({
    id: row.id,
    appointmentNo: row.appointmentNo,
    patientName: row.patientName,
    status: row.status,
    calledAt: row.calledAt
});

export function buildDisplayState(rows, event = "snapshot", now = new Date()) {
    const called = rows
        .filter((row) => row.calledAt)
        .sort((a, b) => String(b.calledAt).localeCompare(String(a.calledAt)));

    const waiting = rows
        .filter((row) => row.status === "Waiting")
        .sort((a, b) => a.appointmentNo - b.appointmentNo);

    return {
        type: "state",
        event, // snapshot | registered | called | updated | deleted | presence
        current: called.length ? publicView(called[0]) : null,
        waitingCount: waiting.length,
        upNext: waiting.slice(0, UP_NEXT_COUNT).map((row) => row.appointmentNo),
        sentAt: now.toISOString()
    };
}

export default buildDisplayState;
