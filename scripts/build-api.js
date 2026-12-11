// Generates the CRUD API (Hono routes + JSON-file handlers) with the KeshavSoft
// "JSON API Builder" stage packages.
//
//   input : api-spec/input/   (api.json, tree.json, ESTree templates, seed data)
//   output: generated/        (api/**/routes.js, handlers, data/appointments.json)
//
// The stages are called in the same order as json-api-builder-orchestrator
// (GitHub source, src/v3). We call them directly instead of the npm
// orchestrator because:
//   1. json-api-builder-orchestrator@1.2.3 (npm) still uses the old named
//      imports ({ createFolders } ...). The current stage packages only have
//      default exports, so the npm orchestrator fails to load.
//   2. json-api-builder-validation@1.0.0 verifyGeneratedApp() ignores the
//      `required` option and always checks the sample "clinics"/"players"
//      files, so it fails for every real project. We run our own check below.
//
// Usage: npm run build:api            (keeps existing appointment data)
//        npm run build:api -- --reset (also resets data to the seed file)

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import createFolders from "json-api-builder-create-folders";
import createFiles from "json-api-builder-create-files";
import insertContent from "json-api-builder-insert-content";
import hookRoutes from "json-api-builder-alter-content";
import buildApp from "json-api-builder-create-app";
import { createEndpoints, createFileSyncEndpoint } from "json-api-builder-create-endpoints";
import { validateConfiguration } from "json-api-builder-validation";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const clientRoot = path.join(projectRoot, "api-spec");
const outputRoot = path.join(projectRoot, "generated");
const sourceRoot = path.join(clientRoot, "input", "source-of-truth");
const templatePath = path.join(sourceRoot, "templates");
const apiConfig = readJson(path.join(clientRoot, "input", "api.json"));
const tree = readJson(path.join(sourceRoot, "tree.json"));

const resetData = process.argv.includes("--reset");

function readJson(filePath) {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

// Each resource in api.json lists its data file, e.g. "data/appointments.json".
function listDataFiles(routes) {
    const files = [];
    for (const value of Object.values(routes ?? {})) {
        if (!value || typeof value !== "object") continue;
        if (value.resource) files.push(value.dataFile ?? `data/${value.resource}.json`);
        else files.push(...listDataFiles(value));
    }
    return files;
}

// createEndpoints() copies the seed data over the output data file.
// Keep the real appointments unless --reset is given.
function backupData(dataFiles) {
    const saved = new Map();
    if (resetData) return saved;
    for (const relative of dataFiles) {
        const filePath = path.join(outputRoot, relative);
        if (fs.existsSync(filePath)) saved.set(filePath, fs.readFileSync(filePath, "utf8"));
    }
    return saved;
}

function restoreData(saved) {
    for (const [filePath, content] of saved) fs.writeFileSync(filePath, content, "utf8");
}

// Our replacement for verifyGeneratedApp(): the required files come from api.json.
function verifyOutput(dataFiles) {
    const required = ["app.js", "api/routes.js", "api/v1/routes.js", ...dataFiles];
    const missing = required.filter((relative) => !fs.existsSync(path.join(outputRoot, relative)));
    if (missing.length) throw new Error(`Generated API is incomplete. Missing: ${missing.join(", ")}`);

    const jsFiles = fs.readdirSync(outputRoot, { recursive: true })
        .filter((file) => file.endsWith(".js"))
        .map((file) => path.join(outputRoot, file));

    for (const file of jsFiles) {
        const check = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
        if (check.status !== 0) throw new Error(`Syntax error in ${file}\n${check.stderr}`);
    }
    return { checkedFiles: required.length, checkedJavaScript: jsFiles.length };
}

const dataFiles = listDataFiles(apiConfig.routes);
const savedData = backupData(dataFiles);

validateConfiguration({ clientRoot });                     // 0. api.json + tree.json + data are valid
createFolders({ tree, outputRoot });                       // 1. folders from tree.json
createFiles({ tree, outputRoot });                         // 2. empty route files
insertContent({ tree, outputRoot, templatePath });         // 3. ESTree template -> JavaScript
hookRoutes({ tree, outputRoot, sourceRoot });              // 4. parent routes import + mount children
buildApp({ clientRoot, outputRoot });                      // 5. app.js (standalone server) + package.json
createFileSyncEndpoint({ clientRoot, outputRoot });        // 6a. no-op: api.json has no "strategies"
createEndpoints({ clientRoot, outputRoot });               // 6b. CRUD handlers + copy data file

restoreData(savedData);
const result = verifyOutput(dataFiles);                    // 7. our own verification

console.log(`API generated in ${path.relative(projectRoot, outputRoot)}/`);
console.log(`Checked ${result.checkedFiles} required files and ${result.checkedJavaScript} JavaScript files.`);
console.log(resetData ? "Data was reset to the seed file." : "Existing appointment data was kept.");
