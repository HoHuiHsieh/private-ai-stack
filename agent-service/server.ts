/**
 * Development entry point for agent-service (docker-compose.dev.yml runs this with tsx).
 * It starts Next.js in dev mode with hot reload for app code.
 *
 * The production image still runs the standalone Next.js build (node server.js).
 */
import { createServer } from "node:http";
import { parse } from "node:url";
import next from "next";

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
}

main().catch((err) => {
  console.error("agent-service failed to start:", err);
  process.exit(1);
});
