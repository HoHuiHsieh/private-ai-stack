/**
 * Date formatting shared by server and client. Every timestamp is shown in the
 * app timezone, so server-rendered HTML matches what the browser would produce.
 * Formatting in the viewer's local zone causes React hydration mismatches.
 */

export const APP_TIME_ZONE = "Asia/Taipei";

// Server (Node) and browser ICU can use different space characters in the same locale string,
// e.g. a plain space or a no-break space before the time. They look identical but break hydration.
const SPECIAL_SPACES = /[    ‎‏]/g;

export function formatDateTime(value: string | number | Date, locale: string): string {
  const date = value instanceof Date ? value : new Date(value);
  return date.toLocaleString(locale, { timeZone: APP_TIME_ZONE }).replace(SPECIAL_SPACES, " ");
}
