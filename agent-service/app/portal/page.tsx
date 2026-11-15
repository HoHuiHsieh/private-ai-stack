import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardActions from "@mui/material/CardActions";
import CardContent from "@mui/material/CardContent";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { redirect } from "next/navigation";
import PortalHeader from "../../components/portal/PortalHeader";
import { getSession } from "../../lib/auth/oidc";
import { formatDateTime } from "../../lib/i18n/format";
import { getI18n } from "../../lib/i18n/server";
import { accountUrl, authHostUrl, hostLinks } from "../../lib/portal/links";

/** Signed-in portal. Requires a Keycloak session (see /api/auth/login). */
export const dynamic = "force-dynamic";

export default async function PortalPage() {
  const session = await getSession();
  if (!session) redirect("/api/auth/login?next=/portal");
  if (session.exp <= Math.floor(Date.now() / 1000)) redirect("/api/auth/refresh?next=/portal");

  const { locale, t } = await getI18n();
  const displayName = session.name ?? session.username ?? session.sub;
  const links = hostLinks(t);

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
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", md: "repeat(3, 1fr)" },
            gap: 6,
          }}
        >
          {links.map((link) => (
            <Box key={link.href}>
              <Card variant="outlined" sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
                <CardContent sx={{ flexGrow: 1 }}>
                  <Typography variant="h6" component="h3" gutterBottom>
                    {link.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {link.description}
                  </Typography>
                </CardContent>
                <CardActions sx={{ px: 2, pb: 2 }}>
                  <Button href={link.href} target="_blank" rel="noopener noreferrer" variant="contained" size="small" fullWidth>
                    {t.portal.open}
                  </Button>
                </CardActions>
              </Card>
            </Box>
          ))}
        </Box>
      </Container>
    </Box>
  );
}
