// Small fetch wrapper for the appointments API.
// GET goes to the generated KeshavSoft CRUD handlers; POST/PUT/DELETE go
// through the server's rules layer first (validation, numbering, notifications).

const BASE = "/api/v1/appointments";

export class ApiError extends Error {
    constructor(message, details = {}) {
        super(message);
        this.details = details;
    }
}

async function request(path = "", { method = "GET", data } = {}) {
    const options = { method };
    if (data !== undefined) {
        options.headers = { "Content-Type": "application/json" };
        options.body = JSON.stringify(data);
    }

    let response;
    try {
        response = await fetch(`${BASE}${path}`, options);
    } catch {
        throw new ApiError("Cannot reach the server. Is it running?");
    }

    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
        const details = body.details ?? {};
        const firstDetail = Object.values(details)[0];
        throw new ApiError(firstDetail ?? body.error ?? `Request failed (${response.status}).`, details);
    }
    return body;
}

export const api = {
    list: () => request(),
    create: (data) => request("", { method: "POST", data }),
    update: (id, data) => request(`/${encodeURIComponent(id)}`, { method: "PUT", data }),
    remove: (id) => request(`/${encodeURIComponent(id)}`, { method: "DELETE" })
};

export default api;
