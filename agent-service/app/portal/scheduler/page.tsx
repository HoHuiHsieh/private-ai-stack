import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import { redirect } from "next/navigation";
import PortalHeader from "../../../components/portal/PortalHeader";
import ReminderTable from "../../../components/scheduler/ReminderTable";
import { getSession } from "../../../lib/auth/oidc";
import { formatDateTime } from "../../../lib/i18n/format";
import { getI18n } from "../../../lib/i18n/server";
import { accountUrl, authHostUrl } from "../../../lib/portal/links";
import { currentCaller } from "../../../lib/secrets/api";
import { listReminders } from "../../../lib/scheduler/store";

/** The signed-in user's own scheduled reminders. Other users' reminders are never queried. */
export const dynamic = "force-dynamic";

const PAGE_LIMIT = 200;

export default async function SchedulerPage() {
  const session = await getSession();
  if (!session) redirect("/api/auth/login?next=/portal/scheduler");
  if (session.exp <= Math.floor(Date.now() / 1000)) redirect("/api/auth/refresh?next=/portal/scheduler");

  const caller = await currentCaller();
  if (!caller) redirect("/api/auth/login?next=/portal/scheduler");

  const { locale, t } = await getI18n();
  const displayName = session.name ?? session.username ?? session.sub;
  // null: every status except "firing" (a reminder being delivered right now).
  const reminders = await listReminders(caller.owner, null, PAGE_LIMIT);

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <PortalHeader
        t={t}
        locale={locale}
        displayName={displayName}
        email={session.email}
        authHost={authHostUrl()}
        accountUrl={accountUrl()}
        tokenExpires={formatDateTime(session.exp * 1000, locale)}
      />

      <Container maxWidth="lg" sx={{ py: { xs: 4, md: 6 } }}>
        <Box sx={{ mb: 5 }}>
          <Typography variant="h4" component="h1">
            {t.scheduler.title}
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 1, maxWidth: 720 }}>
            {t.scheduler.intro}
          </Typography>
        </Box>

        <ReminderTable t={t.scheduler} locale={locale} items={reminders} />
      </Container>
    </Box>
  );
}
