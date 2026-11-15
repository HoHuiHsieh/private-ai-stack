/**
 * Development entry point for agent-service (docker-compose.dev.yml runs this with tsx).
 *
 * It starts Next.js in dev mode and the scheduler worker in the same process, so the worker runs as
 * soon as the container starts, without waiting for a page load. Hot reload still works for app code.
 * Code under lib/scheduler/ is loaded by this process, so changes there need a restart of agent-service.
 *
 * The production image still runs the standalone Next.js build (node server.js) and does not start the worker.
 */
import { createServer } from "node:http";
import { parse } from "node:url";
import next from "next";
import { startSchedulerWorker } from "./lib/scheduler/worker";

const port = Number(process.env.PORT) || 3000;
const app = next({ dev: true, hostname: "0.0.0.0", port });
const handle = app.getRequestHandler();

async function main(): Promise<void> {
  await app.prepare();
  createServer((req, res) => {
    void handle(req, res, parse(req.url ?? "/", true));
  }).listen(port, "0.0.0.0", () => {
    console.log(`agent-service ready on http://0.0.0.0:${port}`);
  });
  startSchedulerWorker();
}

main().catch((err) => {
  console.error("agent-service failed to start:", err);
  process.exit(1);
});
