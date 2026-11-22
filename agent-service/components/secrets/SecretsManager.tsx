"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { DataGrid, type GridColDef } from "@mui/x-data-grid";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { formatDateTime } from "../../lib/i18n/format";
import { isValidName, isValidValue, type SecretScope } from "../../lib/secrets/policy";
import type { SecretMeta } from "../../lib/secrets/store";
import type { Messages } from "../../lib/i18n/messages";

export type SecretsManagerProps = {
  t: Messages["secrets"];
  locale: string;
  initial: SecretMeta[];
  canWritePublic: boolean;
  currentOwner: string;
};

type Notice = { severity: "success" | "error"; text: string } | null;

type SecretRow = SecretMeta & { id: string; canDelete: boolean };

function SecretsTable({
  t,
  locale,
  items,
  canWritePublic,
  currentOwner,
  onDelete,
  busy,
}: {
  t: Messages["secrets"];
  locale: string;
  items: SecretMeta[];
  canWritePublic: boolean;
  currentOwner: string;
  onDelete: (item: SecretMeta) => void;
  busy: boolean;
}) {
  const rows: SecretRow[] = useMemo(
    () =>
      items.map((item) => ({
        ...item,
        id: `${item.scope}:${item.service}:${item.name}`,
        canDelete: item.scope === "private" || canWritePublic,
      })),
    [items, canWritePublic],
  );

  const columns: GridColDef<SecretRow>[] = [
    {
      field: "scope",
      headerName: t.scope,
      width: 140,
      renderCell: (params) => (
        <Chip size="small" variant="outlined" label={params.value === "public" ? t.public : t.personal} />
      ),
    },
    { field: "service", headerName: t.service, flex: 1, minWidth: 140 },
    { field: "name", headerName: t.name, flex: 1, minWidth: 140 },
    {
      field: "updatedAt",
      headerName: t.updated,
      width: 190,
      valueFormatter: (value: string) => formatDateTime(value, locale),
    },
    { field: "updatedBy", headerName: t.updatedBy, flex: 1, minWidth: 120 },
    {
      field: "createdBy",
      headerName: t.createdBy,
      flex: 1,
      minWidth: 120,
      // The creator is a Keycloak user ID. Show "You" for the signed-in user's own rows.
      renderCell: (params) => {
        const creator = params.value as string | null;
        if (!creator) return "—";
        return creator === currentOwner ? t.you : creator;
      },
    },
    {
      field: "actions",
      headerName: "",
      width: 110,
      sortable: false,
      filterable: false,
      disableColumnMenu: true,
      renderCell: (params) =>
        params.row.canDelete ? (
          <Button color="error" size="small" disabled={busy} onClick={() => onDelete(params.row)}>
            {t.delete}
          </Button>
        ) : null,
    },
  ];

  return (
    <Card>
      <CardContent>
        <Typography variant="h6" component="h2">
          {t.allTitle}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {t.listHint}
        </Typography>
        <DataGrid
          rows={rows}
          columns={columns}
          autoHeight
          disableRowSelectionOnClick
          initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
          pageSizeOptions={[10, 25, 50]}
          localeText={{ noRowsLabel: t.empty }}
        />
      </CardContent>
    </Card>
  );
}

export default function SecretsManager({ t, locale, initial, canWritePublic, currentOwner }: SecretsManagerProps) {
  const router = useRouter();
  const [scope, setScope] = useState<SecretScope>("private");
  const [service, setService] = useState("");
  const [name, setName] = useState("");
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  /** Maps an API error code to a message. Values are never part of the message. */
  function errorText(code: unknown): string {
    const key = typeof code === "string" && code in t.errors ? (code as keyof Messages["secrets"]["errors"]) : "failed";
    return t.errors[key];
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    // Check input here for quick feedback. The API checks it again.
    if (!isValidName(service) || !isValidName(name)) {
      setNotice({ severity: "error", text: t.errors.invalid_name });
      return;
    }
    if (!isValidValue(value)) {
      setNotice({ severity: "error", text: t.errors.invalid_value });
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/secrets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope, service, name, value }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setNotice({ severity: "error", text: errorText(body.error) });
        return;
      }
      setValue(""); // never keep the value in the form after saving
      setNotice({ severity: "success", text: t.saved });
      router.refresh();
    } catch {
      setNotice({ severity: "error", text: t.errors.failed });
    } finally {
      setBusy(false);
    }
  }

  async function remove(item: SecretMeta) {
    setNotice(null);
    setBusy(true);
    try {
      const params = new URLSearchParams({ scope: item.scope, service: item.service, name: item.name });
      const res = await fetch(`/api/secrets?${params.toString()}`, { method: "DELETE" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setNotice({ severity: "error", text: errorText(body.error) });
        return;
      }
      setNotice({ severity: "success", text: t.deleted });
      router.refresh();
    } catch {
      setNotice({ severity: "error", text: t.errors.failed });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Stack spacing={4}>
      <Card>
        <CardContent>
          <Typography variant="h6" component="h2" gutterBottom>
            {t.addTitle}
          </Typography>
          <Box component="form" onSubmit={save}>
            <Stack spacing={2}>
              {notice && <Alert severity={notice.severity}>{notice.text}</Alert>}
              <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                <TextField
                  select
                  label={t.scope}
                  value={scope}
                  onChange={(event) => setScope(event.target.value as SecretScope)}
                  sx={{ minWidth: 200 }}
                  disabled={busy}
                >
                  <MenuItem value="private">{t.scopePersonal}</MenuItem>
                  <MenuItem value="public" disabled={!canWritePublic}>
                    {t.scopePublic}
                  </MenuItem>
                </TextField>
                <TextField
                  label={t.service}
                  value={service}
                  onChange={(event) => setService(event.target.value)}
                  helperText={t.nameHint}
                  autoComplete="off"
                  fullWidth
                  disabled={busy}
                />
                <TextField
                  label={t.name}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="off"
                  fullWidth
                  disabled={busy}
                />
              </Stack>
              <TextField
                label={t.value}
                type="password"
                value={value}
                onChange={(event) => setValue(event.target.value)}
                autoComplete="new-password"
                fullWidth
                disabled={busy}
              />
              <Box>
                <Button type="submit" variant="contained" disabled={busy}>
                  {t.save}
                </Button>
              </Box>
            </Stack>
          </Box>
        </CardContent>
      </Card>

      <SecretsTable
        t={t}
        locale={locale}
        items={initial}
        canWritePublic={canWritePublic}
        currentOwner={currentOwner}
        onDelete={remove}
        busy={busy}
      />
    </Stack>
  );
}
