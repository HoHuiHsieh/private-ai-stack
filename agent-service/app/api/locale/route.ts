import { redirectWith } from "../../../lib/auth/oidc";
import { safeNext, setCookie } from "../../../lib/auth/session";
import { LOCALE_COOKIE, LOCALES, type Locale } from "../../../lib/i18n/messages";

/** Saves the chosen UI language in a cookie, then redirects back. */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ONE_YEAR_S = 365 * 24 * 60 * 60;

export function GET(req: Request): Response {
  const params = new URL(req.url).searchParams;
  const requested = params.get("locale");
  const locale: Locale = (LOCALES as readonly string[]).includes(requested ?? "")
    ? (requested as Locale)
    : "en";
  return redirectWith(safeNext(params.get("next")), [setCookie(LOCALE_COOKIE, locale, ONE_YEAR_S)]);
}
