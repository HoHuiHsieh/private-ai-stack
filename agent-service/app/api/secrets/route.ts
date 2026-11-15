import { currentCaller, type Caller } from "../../../lib/secrets/api";
import { isValidName, isValidScope, isValidValue, type SecretScope } from "../../../lib/secrets/policy";
import { deleteSecret, listSecrets, PUBLIC_OWNER, setPublicSecret, setSecret } from "../../../lib/secrets/store";

/**
 * Secrets for the portal page. Values go in on write and never come back out:
 * responses carry names, scopes and timestamps only.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type ErrorCode =
  | "unauthorized"
  | "forbidden"
  | "forbidden_origin"
  | "invalid_scope"
  | "invalid_name"
  | "invalid_value"
  | "invalid_body"
  | "failed";

function fail(code: ErrorCode, status: number): Response {
  return Response.json({ error: code }, { status });
}

/** Writes must come from this app's own origin. Session cookies are SameSite=Lax, so this is a second check. */
function sameOrigin(req: Request): boolean {
  const base = process.env.APP_PUBLIC_URL;
  if (!base) return false;
  return req.headers.get("origin") === new URL(base).origin;
}

/** Checks scope, names and value. Returns an error code, or null when the input is valid. */
function validate(scope: unknown, service: unknown, name: unknown, caller: Caller, value?: unknown): ErrorCode | null {
  if (!isValidScope(scope)) return "invalid_scope";
  if (!isValidName(service) || !isValidName(name)) return "invalid_name";
  if (value !== undefined && !isValidValue(value)) return "invalid_value";
  if (scope === "public" && !caller.admin) return "forbidden";
  return null;
}

export async function GET(): Promise<Response> {
  const caller = await currentCaller();
  if (!caller) return fail("unauthorized", 401);
  const secrets = await listSecrets(caller.owner);
  return Response.json({ secrets, canWritePublic: caller.admin });
}

export async function POST(req: Request): Promise<Response> {
  if (!sameOrigin(req)) return fail("forbidden_origin", 403);
  const caller = await currentCaller();
  if (!caller) return fail("unauthorized", 401);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail("invalid_body", 400);
  }
  const { scope, service, name, value } = (body ?? {}) as Record<string, unknown>;

  const problem = validate(scope, service, name, caller, value);
  if (problem) return fail(problem, problem === "forbidden" ? 403 : 400);
  if (!isValidValue(value) || !isValidName(service) || !isValidName(name)) return fail("invalid_body", 400);

  try {
    if (scope === "public") {
      await setPublicSecret(service, name, value, caller.owner);
    } else {
      await setSecret(caller.owner, service, name, value);
    }
  } catch {
    // Never echo the error: it can mention the value or the query.
    return fail("failed", 500);
  }
  return Response.json({ ok: true });
}

export async function DELETE(req: Request): Promise<Response> {
  if (!sameOrigin(req)) return fail("forbidden_origin", 403);
  const caller = await currentCaller();
  if (!caller) return fail("unauthorized", 401);

  const params = new URL(req.url).searchParams;
  const scope = params.get("scope");
  const service = params.get("service");
  const name = params.get("name");

  const problem = validate(scope, service, name, caller);
  if (problem) return fail(problem, problem === "forbidden" ? 403 : 400);
  if (!isValidName(service) || !isValidName(name)) return fail("invalid_name", 400);

  const owner = (scope as SecretScope) === "public" ? PUBLIC_OWNER : caller.owner;
  try {
    const deleted = await deleteSecret(owner, service, name);
    return Response.json({ deleted });
  } catch {
    return fail("failed", 500);
  }
}
