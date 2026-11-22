/**
 * Host links shown on the portal. Built at request time from the public URL
 * env vars already in .env (shared by every service). Unset values are skipped.
 */

import type { Messages } from "../i18n/messages";

export type HostLink = { title: string; description: string; href: string };

function publicUrl(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value.replace(/\/$/, "") : undefined;
}

/** Public base URL of agent-service (APP_PUBLIC_URL), without a trailing slash. */
export function appUrl(): string | undefined {
  return publicUrl("APP_PUBLIC_URL");
}

/** Keycloak issuer, e.g. https://auth.<host>/realms/<realm>. */
export function issuerUrl(): string | undefined {
  return process.env.OIDC_ISSUER?.trim().replace(/\/$/, "") || undefined;
}

/** Keycloak account console for the signed-in user. */
export function accountUrl(): string | undefined {
  const issuer = issuerUrl();
  return issuer ? `${issuer}/account/` : undefined;
}

/** Keycloak origin (scheme + host), shown as the auth host link. */
export function authHostUrl(): string | undefined {
  const issuer = issuerUrl();
  return issuer ? new URL(issuer).origin : undefined;
}

export function hostLinks(t: Messages): HostLink[] {
  // Open WebUI keeps its own host. BookStack and Docling are served under the app host (nginx: /bookstack/, /docling/).
  const app = appUrl();
  const candidates = [
    { ...t.hosts.openWebUI, href: publicUrl("CHAT_PUBLIC_URL") },
    { ...t.hosts.bookstack, href: app ? `${app}/bookstack/` : undefined },
    { ...t.hosts.docling, href: app ? `${app}/docling/` : undefined },
  ];
  return candidates.flatMap(({ title, description, href }) =>
    href ? [{ title, description, href }] : [],
  );
}
