// Integration tests: our routes + the real generated KeshavSoft handlers + the JSON file.
// The data file is saved before the tests and restored after them.

import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { createApp } from "../server/app.js";

const DATA_FILE = fileURLToPath(new URL("../generated/data/appointments.json", import.meta.url));
const API = "/api/v1/appointments";
const silentLogger = { error() {} };
const { app, notifier } = createApp({ logger: silentLogger });

let savedData;
before(() => { savedData = fs.readFileSync(DATA_FILE, "utf8"); });
after(() => { fs.writeFileSync(DATA_FILE, savedData); });
beforeEach(() => { fs.writeFileSync(DATA_FILE, "[]\n"); });

const send = (method, body) => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const readFile = () => JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));

async function register(patientName, mobileNumber) {
    const response = await app.request(API, send("POST", { patientName, mobileNumber }));
    return { status: response.status, body: await response.json() };
}

test("register saves to the JSON file and gets the next appointment number", async () => {
    const first = await register("Ramesh Kumar", "9848163021");
    const second = await register("Sunita Sharma", "9848163022");

    assert.equal(first.status, 201);
    assert.equal(first.body.appointmentNo, 1);
    assert.equal(first.body.status, "Waiting");
    assert.equal(second.body.appointmentNo, 2);

    const stored = readFile();
    assert.equal(stored.length, 2);
    assert.equal(stored[1].patientName, "Sunita Sharma");
});

test("GET list and GET one are served by the generated handlers", async () => {
    const { body: created } = await register("Ramesh Kumar", "9848163021");

    const list = await (await app.request(API)).json();
    assert.equal(list.length, 1);

    const one = await app.request(`${API}/${created.id}`);
    assert.equal(one.status, 200);
    assert.equal((await one.json()).patientName, "Ramesh Kumar");

    assert.equal((await app.request(`${API}/12345`)).status, 404);
});

test("invalid registration is refused and nothing is saved", async () => {
    const bad = await register("A", "123");
    assert.equal(bad.status, 400);
    assert.ok(bad.body.details.patientName);
    assert.ok(bad.body.details.mobileNumber);

    const notJson = await app.request(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{oops" });
    assert.equal(notJson.status, 400);
    assert.deepEqual(readFile(), []);
});

test("call -> complete updates status and timestamps; wrong order gets 409", async () => {
    const { body: created } = await register("Ramesh Kumar", "9848163021");
    const url = `${API}/${created.id}`;

    const early = await app.request(url, send("PUT", { status: "Completed" }));
    assert.equal(early.status, 409);

    const called = await (await app.request(url, send("PUT", { status: "Called" }))).json();
    assert.equal(called.status, "Called");
    assert.ok(called.calledAt);

    const done = await (await app.request(url, send("PUT", { status: "Completed" }))).json();
    assert.equal(done.status, "Completed");
    assert.ok(done.completedAt);

    assert.equal(readFile()[0].status, "Completed");
});

test("edit name and mobile; protected fields cannot be changed", async () => {
    const { body: created } = await register("Ramesh Kumar", "9848163021");
    const url = `${API}/${created.id}`;

    const edited = await (await app.request(url, send("PUT", { patientName: "Ramesh K", mobileNumber: "9000000001" }))).json();
    assert.equal(edited.patientName, "Ramesh K");
    assert.equal(edited.mobileNumber, "9000000001");

    const protectedField = await app.request(url, send("PUT", { appointmentNo: 99 }));
    assert.equal(protectedField.status, 400);
});

test("delete removes the appointment", async () => {
    const { body: created } = await register("Ramesh Kumar", "9848163021");
    const response = await app.request(`${API}/${created.id}`, { method: "DELETE" });
    assert.equal(response.status, 200);
    assert.deepEqual(readFile(), []);
    assert.equal((await app.request(`${API}/${created.id}`, { method: "DELETE" })).status, 404);
});

test("10 registrations at the same time get 10 different numbers (write queue)", async () => {
    const names = "ABCDEFGHIJ".split("").map((letter) => `Patient ${letter}`);
    const results = await Promise.all(names.map((name, i) => register(name, `90000000${String(i).padStart(2, "0")}`)));

    const numbers = results.map((result) => result.body.appointmentNo).sort((a, b) => a - b);
    assert.deepEqual(numbers, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    assert.equal(new Set(results.map((result) => result.body.id)).size, 10);
    assert.equal(readFile().length, 10);
});

test("only the allowed KeshavSoft browser files are served from node_modules", async () => {
    assert.equal((await app.request("/vendor/dom-primitive-bindings/src/v8/index.js")).status, 200);
    assert.equal((await app.request("/vendor/ws-primitive-bindings/src/index.js")).status, 200);
    assert.equal((await app.request("/vendor/hono/package.json")).status, 404);
    assert.equal((await app.request("/vendor/dom-primitive-bindings/package.json")).status, 404);
});

test("WebSocket: a display gets a snapshot, then a 'called' message", async () => {
    const server = await new Promise((resolve) => {
        const instance = serve({ fetch: app.fetch, port: 0, hostname: "127.0.0.1" }, () => resolve(instance));
    });
    notifier.attach(server);

    const messages = [];
    const waiters = [];
    const socket = new WebSocket(`ws://127.0.0.1:${server.address().port}/ws?role=display`);
    socket.addEventListener("message", (event) => {
        const message = JSON.parse(event.data);
        messages.push(message);
        waiters.forEach((waiter) => waiter());
    });
    const waitFor = (predicate) => new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("No matching WebSocket message")), 3000);
        const tryResolve = () => {
            const found = messages.find(predicate);
            if (found) { clearTimeout(timer); resolve(found); }
        };
        waiters.push(tryResolve);
        tryResolve();
    });

    try {
        const snapshot = await waitFor((m) => m.event === "snapshot");
        assert.equal(snapshot.current, null);
        assert.equal(snapshot.displays, 1);

        const { body: created } = await register("Ramesh Kumar", "9848163021");
        await app.request(`${API}/${created.id}`, send("PUT", { status: "Called" }));

        const called = await waitFor((m) => m.event === "called");
        assert.equal(called.current.appointmentNo, 1);
        assert.equal(called.current.patientName, "Ramesh Kumar");
        assert.equal(called.current.status, "Called");
        assert.equal("mobileNumber" in called.current, false);
    } finally {
        socket.close();
        notifier.close();
        await new Promise((resolve) => server.close(resolve));
    }
});
