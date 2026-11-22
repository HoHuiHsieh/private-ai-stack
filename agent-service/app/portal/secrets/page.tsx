import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import { redirect } from "next/navigation";
import PortalHeader from "../../../components/portal/PortalHeader";
import SecretsManager from "../../../components/secrets/SecretsManager";
import { getSession } from "../../../lib/auth/oidc";
import { formatDateTime } from "../../../lib/i18n/format";
import { getI18n } from "../../../lib/i18n/server";
import { accountUrl, authHostUrl } from "../../../lib/portal/links";
import { currentCaller } from "../../../lib/secrets/api";
import { listSecrets } from "../../../lib/secrets/store";

/** Personal and public secrets. Values are write-only: this page never shows them. */
export const dynamic = "force-dynamic";

export default async function SecretsPage() {
  const session = await getSession();
  if (!session) redirect("/api/auth/login?next=/portal/secrets");
  if (session.exp <= Math.floor(Date.now() / 1000)) redirect("/api/auth/refresh?next=/portal/secrets");

  const caller = await currentCaller();
  if (!caller) redirect("/api/auth/login?next=/portal/secrets");

  const { locale, t } = await getI18n();
  const displayName = session.name ?? session.username ?? session.sub;
  const secrets = await listSecrets(caller.owner);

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
            {t.secrets.title}
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 1, maxWidth: 720 }}>
            {t.secrets.intro}
          </Typography>
        </Box>

        <SecretsManager
          t={t.secrets}
          locale={locale}
          initial={secrets}
          canWritePublic={caller.admin}
          currentOwner={caller.owner}
        />
      </Container>
    </Box>
  );
}
