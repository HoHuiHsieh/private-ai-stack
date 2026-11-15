"use client";

import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { DataGrid, type GridColDef } from "@mui/x-data-grid";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { formatDateTime } from "../../lib/i18n/format";
import type { Messages } from "../../lib/i18n/messages";
import type { Reminder, ReminderStatus } from "../../lib/scheduler/store";

export type ReminderTableProps = {
  t: Messages["scheduler"];
  locale: string;
  items: Reminder[];
};

type Notice = { severity: "success" | "error"; text: string } | null;
type Row = Reminder & { id: string };

const STATUS_COLOR: Record<ReminderStatus, "default" | "primary" | "success" | "error" | "warning"> = {
  pending: "primary",
  firing: "warning",
  done: "success",
  failed: "error",
  cancelled: "default",
};

/** Statuses shown by default. "done" and "cancelled" are hidden until the user clears the filter. */
const ACTIVE_STATUSES: ReminderStatus[] = ["pending", "firing", "failed"];

export default function ReminderTable({ t, locale, items }: ReminderTableProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const rows: Row[] = useMemo(() => items.map((item) => ({ ...item })), [items]);

  /** Cancels one pending reminder. The server checks ownership and status again. */
  async function cancel(id: string) {
    setNotice(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/scheduler/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const code = typeof body.error === "string" && body.error in t.errors ? body.error : "failed";
        setNotice({ severity: "error", text: t.errors[code as keyof Messages["scheduler"]["errors"]] });
        return;
      }
      setNotice({ severity: "success", text: t.cancelled });
      router.refresh();
    } catch {
      setNotice({ severity: "error", text: t.errors.failed });
    } finally {
      setBusy(false);
    }
  }

  const columns: GridColDef<Row>[] = [
    {
      field: "runAt",
      headerName: t.runAt,
      width: 190,
      valueFormatter: (value: string) => formatDateTime(value, locale),
    },
    { field: "message", headerName: t.message, flex: 1, minWidth: 200 },
    {
      field: "status",
      headerName: t.status,
      width: 140,
      renderCell: (params) => (
        <Chip
          size="small"
          variant="outlined"
          color={STATUS_COLOR[params.value as ReminderStatus] ?? "default"}
          label={t.statuses[params.value as keyof Messages["scheduler"]["statuses"]] ?? params.value}
        />
      ),
    },
    {
      field: "createdAt",
      headerName: t.createdAt,
      width: 190,
      valueFormatter: (value: string) => formatDateTime(value, locale),
    },
    {
      field: "actions",
      headerName: t.actions,
      width: 120,
      sortable: false,
      filterable: false,
      disableColumnMenu: true,
      renderCell: (params) =>
        params.row.status === "pending" ? (
          <Button color="error" size="small" disabled={busy} onClick={() => cancel(params.row.id)}>
            {t.cancel}
          </Button>
        ) : null,
    },
  ];

  return (
    <Card>
      <CardContent>
        <Typography variant="h6" component="h2">
          {t.tableTitle}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {t.tableHint}
        </Typography>
        <Stack spacing={2}>
          {notice && <Alert severity={notice.severity}>{notice.text}</Alert>}
          <DataGrid
            rows={rows}
            columns={columns}
            autoHeight
            disableRowSelectionOnClick
            initialState={{
              pagination: { paginationModel: { pageSize: 10 } },
              filter: {
                filterModel: {
                  items: [{ field: "status", operator: "isAnyOf", value: ACTIVE_STATUSES }],
                },
              },
            }}
            pageSizeOptions={[10, 25, 50]}
            localeText={{ noRowsLabel: t.empty }}
          />
        </Stack>
      </CardContent>
    </Card>
  );
}
