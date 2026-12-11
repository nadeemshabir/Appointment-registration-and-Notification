import apiRoutes from "./api/routes.js";
import {Hono} from "hono";
import {serveStatic} from '@hono/node-server/serve-static';
const app = new Hono();
app.use('/*', serveStatic({
  root: './public'
}));
app.route("/api", apiRoutes);
export default app;
export function startServer(port = Number(process.env.PORT ?? 3000)) {
  return serve({
    fetch: app.fetch,
    port: port,
    hostname: "0.0.0.0"
  });
}
startServer(Number(process.env.PORT ?? 3000));
