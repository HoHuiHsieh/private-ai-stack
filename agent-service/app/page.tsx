import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { getSession } from "../lib/auth/oidc";

/** Landing page. Signed-in users go to the portal; everyone else signs in first. */
export const dynamic = "force-dynamic";

export default async function Home() {
  const session = await getSession();

  return (
    <Container maxWidth="sm" sx={{ py: 10 }}>
      <Stack spacing={3} alignItems="flex-start">
        <Typography variant="h4">Agent Service</Typography>
        <Typography color="text.secondary">Sign in to open the portal and its MCP endpoints.</Typography>
        {session ? (
          <Button href="/portal" variant="contained">
            Open portal
          </Button>
        ) : (
          <Button href="/api/auth/login?next=/portal" variant="contained">
            Sign in
          </Button>
        )}
      </Stack>
    </Container>
  );
}
