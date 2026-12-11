// Write routes for /api/v1/appointments (POST, PUT, DELETE).
//
// They are mounted before the generated API, so they handle every write.
// Each one: checks the business rules -> calls the generated CRUD handler
// through the store -> tells the screens through the notifier.
// GET requests are not defined here, so they go straight to the generated
// list/read handlers.

import { Hono } from "hono";
import { planRegistration, planUpdate } from "./rules.js";
import { runExclusive } from "./write-queue.js";

async function readJsonBody(c) {
    try {
        const body = await c.req.json();
        return body && typeof body === "object" && !Array.isArray(body) ? body : null;
    } catch {
        return null;
    }
}

const badJson = (c) => c.json({ error: "Send a JSON object in the request body." }, 400);
const notFound = (c) => c.json({ error: "Appointment not found." }, 404);
const failed = (c, plan) => c.json({ error: "Request was not accepted.", details: plan.errors }, plan.httpStatus);

export function createAppointmentRoutes({ store, notifier }) {
    const routes = new Hono();

    // Register a patient.
    routes.post("/", async (c) => {
        const input = await readJsonBody(c);
        if (!input) return badJson(c);

        return runExclusive(async () => {
            const plan = planRegistration(input, await store.list());
            if (!plan.ok) return failed(c, plan);

            const created = await store.create(plan.record);
            await notifier.publish("registered");
            return c.json(created, 201);
        });
    });

    // Edit name / mobile, or change status (call, recall, complete).
    routes.put("/:id", async (c) => {
        const input = await readJsonBody(c);
        if (!input) return badJson(c);

        return runExclusive(async () => {
            const current = await store.read(c.req.param("id"));
            if (!current) return notFound(c);

            const plan = planUpdate(current, input);
            if (!plan.ok) return failed(c, plan);

            const updated = await store.update(current.id, plan.changes);
            await notifier.publish(plan.event);
            return c.json(updated);
        });
    });

    // Delete (cancel) an appointment.
    routes.delete("/:id", (c) => runExclusive(async () => {
        const deleted = await store.remove(c.req.param("id"));
        if (!deleted) return notFound(c);

        await notifier.publish("deleted");
        return c.json({ deleted: true });
    }));

    return routes;
}

export default createAppointmentRoutes;
