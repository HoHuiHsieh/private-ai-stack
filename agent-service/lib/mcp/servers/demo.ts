import { randomUUID } from "node:crypto";
import type { McpServerDef } from "../server";
import { elicitForm, elicitUrl, widgetResource, withWidget } from "../ui";

/**
 * Example MCP server "demo": one tool per native Open WebUI UI mechanism.
 * Served at /api/mcp/demo. Nothing here changes real systems.
 */

const CHART_URI = "ui://demo/chart.html";

// Minimal widget. Replace the message handler with the host's MCP Apps bridge format.
const CHART_HTML = `<!DOCTYPE html>
<html><body style="font-family:sans-serif">
<div id="app">Waiting for data...</div>
<script>
window.addEventListener("message", (e) => {
  document.getElementById("app").textContent = JSON.stringify(e.data).slice(0, 2000);
});
</script>
</body></html>`;

export const demoServer: McpServerDef = {
  name: "demo",
  version: "0.1.0",
  resources: [widgetResource(CHART_URI, "Chart widget", CHART_HTML)],
  tools: [
    // MCP Apps: result is rendered by the widget.
    withWidget(
      {
        name: "show_chart",
        description: "Render an interactive chart of quarterly values.",
        inputSchema: { type: "object", properties: {}, additionalProperties: false },
        handler: async () => ({
          text: "Chart widget rendered.",
          structuredContent: { labels: ["Q1", "Q2", "Q3"], values: [120, 185, 240] },
        }),
      },
      CHART_URI,
    ),

    // Elicitation (form): the user fills in a modal.
    {
      name: "deploy_with_confirmation",
      description: "Ask the user for a target environment and dry-run flag, then report what would happen.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      handler: async (_args, ctx) => {
        const outcome = await elicitForm(ctx, "Enter deployment parameters:", {
          type: "object",
          properties: {
            environment: { type: "string", title: "Target Environment", enum: ["staging", "production"] },
            dryRun: { type: "boolean", title: "Dry Run", default: true },
          },
          required: ["environment"],
        });
        if (outcome.action === "unsupported") return "This client cannot show interactive prompts.";
        if (outcome.action !== "accept") return "Deployment cancelled.";
        const env = String(outcome.content.environment ?? "");
        const dryRun = outcome.content.dryRun !== false;
        return `Would deploy to ${env} (dryRun=${dryRun}). Demo only: nothing was deployed.`;
      },
    },

    // Elicitation (URL): the user opens an external page.
    {
      name: "open_sign_in",
      description: "Ask the user to open an https sign-in or approval page.",
      inputSchema: {
        type: "object",
        properties: { url: { type: "string", description: "https URL to open" } },
        required: ["url"],
        additionalProperties: false,
      },
      handler: async (args, ctx) => {
        const url = typeof args.url === "string" ? args.url : "";
        if (!url.startsWith("https://")) throw new Error('"url" must be an https URL');
        const outcome = await elicitUrl(ctx, "Please authorize your account to continue:", url, randomUUID());
        if (outcome.action === "unsupported") return "This client cannot show interactive prompts.";
        return outcome.action === "accept" ? "Sign-in page opened for the user." : "Sign-in was dismissed.";
      },
    },
  ],
};
