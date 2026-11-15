import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE, MESSAGES, resolveLocale, type Locale, type Messages } from "./messages";

/** Server components and route handlers: the request's locale and strings. */
export async function getI18n(): Promise<{ locale: Locale; t: Messages }> {
  const jar = await cookies();
  const hdrs = await headers();
  const locale = resolveLocale(jar.get(LOCALE_COOKIE)?.value, hdrs.get("accept-language"));
  return { locale, t: MESSAGES[locale] };
}
