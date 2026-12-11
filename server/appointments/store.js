// Data access for appointments.
// It does not touch the JSON file itself: every call goes to the CRUD handlers
// that json-api-builder generated (generated/api/...). Hono's app.request()
// runs a handler in-process, without a real HTTP request.

import generatedApi from "../../generated/api/routes.js";

const BASE = "/v1/appointments";

async function call(path, init) {
    const response = await generatedApi.request(path, init);
    const body = await response.json();
    return { status: response.status, body };
}

function jsonInit(method, data) {
    return {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
    };
}

const itemPath = (id) => `${BASE}/${encodeURIComponent(id)}`;

export const appointmentStore = {
    async list() {
        const { body } = await call(BASE);
        return body;
    },

    async read(id) {
        const { status, body } = await call(itemPath(id));
        return status === 200 ? body : null;
    },

    async create(record) {
        const { body } = await call(BASE, jsonInit("POST", record));
        return body;
    },

    async update(id, changes) {
        const { status, body } = await call(itemPath(id), jsonInit("PUT", changes));
        return status === 200 ? body : null;
    },

    async remove(id) {
        const { status } = await call(itemPath(id), { method: "DELETE" });
        return status === 200;
    }
};

export default appointmentStore;
