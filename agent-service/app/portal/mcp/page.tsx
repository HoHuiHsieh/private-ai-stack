import Accordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import Divider from "@mui/material/Divider";
import Grid from "@mui/material/Grid";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { redirect } from "next/navigation";
import PortalHeader from "../../../components/portal/PortalHeader";
import { getSession } from "../../../lib/auth/oidc";
import { formatDateTime } from "../../../lib/i18n/format";
import { getI18n } from "../../../lib/i18n/server";
import type { Messages } from "../../../lib/i18n/messages";
import { MCP_SERVERS, mcpPath } from "../../../lib/mcp/registry";
import type { McpServerDef } from "../../../lib/mcp/server";
import { accountUrl, appUrl, authHostUrl } from "../../../lib/portal/links";

/** Documentation for every MCP endpoint in the registry. Requires a session. */
export const dynamic = "force-dynamic";

function ToolParameters({ tool, labels }: { tool: McpServerDef["tools"][number]; labels: Messages["docs"] }) {
  const props = Object.entries(tool.inputSchema.properties);
  if (props.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        {labels.noParams}
      </Typography>
    );
  }
  const required = new Set(tool.inputSchema.required ?? []);
  return (
    <TableContainer>
      <Table size="small" sx={{ minWidth: 420 }}>
        <TableHead>
          <TableRow>
            <TableCell>{labels.parameter}</TableCell>
            <TableCell>{labels.type}</TableCell>
            <TableCell>{labels.required}</TableCell>
            <TableCell>{labels.description}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {props.map(([name, schema]) => (
            <TableRow key={name}>
              <TableCell sx={{ fontFamily: "monospace", whiteSpace: "nowrap" }}>{name}</TableCell>
              <TableCell>{schema.type}</TableCell>
              <TableCell>
                <Chip
                  size="small"
                  variant={required.has(name) ? "filled" : "outlined"}
                  color={required.has(name) ? "primary" : "default"}
                  label={required.has(name) ? labels.yes : labels.no}
                />
              </TableCell>
              <TableCell>{schema.description ?? ""}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function ServerSection({ server, base, labels }: { server: McpServerDef; base?: string; labels: Messages["docs"] }) {
  const path = mcpPath(server);
  return (
    <Card variant="outlined" id={server.name} sx={{ scrollMarginTop: 88 }}>
      <CardContent>
        <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} spacing={1}>
          <Typography variant="h5" component="h2" sx={{ fontFamily: "monospace" }}>
            {server.name}
          </Typography>
          <Chip size="small" label={`${labels.version} ${server.version}`} />
        </Stack>
        <Box
          component="code"
          sx={{
            display: "block",
            mt: 1.5,
            p: 1.5,
            borderRadius: 1,
            bgcolor: "action.hover",
            wordBreak: "break-all",
            fontSize: 14,
          }}
        >
          {base ? `${base}${path}` : path}
        </Box>

        <Typography variant="h6" component="h3" sx={{ mt: 3, mb: 1 }}>
          {labels.tools}
        </Typography>
        {server.tools.map((tool) => (
          <Accordion key={tool.name} disableGutters variant="outlined" sx={{ "&:before": { display: "none" } }}>
            <AccordionSummary expandIcon={<Typography aria-hidden>▾</Typography>}>
              <Stack spacing={0.25}>
                <Typography sx={{ fontFamily: "monospace", fontWeight: 600 }}>{tool.name}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {tool.description}
                </Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails>
              <ToolParameters tool={tool} labels={labels} />
            </AccordionDetails>
          </Accordion>
        ))}
      </CardContent>
    </Card>
  );
}

export default async function McpDocsPage() {
  const session = await getSession();
  if (!session) redirect("/api/auth/login?next=/portal/mcp");
  if (session.exp <= Math.floor(Date.now() / 1000)) redirect("/api/auth/refresh?next=/portal/mcp");

  const { locale, t } = await getI18n();
  const base = appUrl();
  const displayName = session.name ?? session.username ?? session.sub;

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
        <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "flex-end" }} spacing={2} sx={{ mb: 3 }}>
          <Box>
            <Typography variant="h4" component="h1">
              {t.docs.title}
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 1, maxWidth: 720 }}>
              {t.docs.intro}
            </Typography>
          </Box>
          <Button href="/portal" variant="outlined" sx={{ flexShrink: 0 }}>
            {t.docs.back}
          </Button>
        </Stack>

        <Card variant="outlined" sx={{ mb: 4 }}>
          <CardContent>
            <Typography variant="h6" component="h2" gutterBottom>
              {t.docs.auth}
            </Typography>
            <Typography variant="body2">{t.docs.authBody}</Typography>
          </CardContent>
        </Card>

        <Grid container spacing={3}>
          <Grid xs={12} md={3}>
            <Box sx={{ position: { md: "sticky" }, top: { md: 88 } }}>
              <List dense disablePadding>
                {MCP_SERVERS.map((server) => (
                  <ListItemButton key={server.name} component="a" href={`#${server.name}`} sx={{ borderRadius: 1 }}>
                    <ListItemText
                      primary={server.name}
                      slotProps={{ primary: { sx: { fontFamily: "monospace" } } }}
                      secondary={`${server.tools.length} ${t.docs.tools.toLowerCase()}`}
                    />
                  </ListItemButton>
                ))}
              </List>
              <Divider sx={{ my: 2, display: { md: "none" } }} />
            </Box>
          </Grid>

          <Grid xs={12} md={9}>
            <Stack spacing={14}>
              {MCP_SERVERS.map((server) => (
                <ServerSection key={server.name} server={server} base={base} labels={t.docs} />
              ))}
            </Stack>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
}
