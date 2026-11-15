"use client";

import AppBar from "@mui/material/AppBar";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import { useState, type MouseEvent } from "react";
import { useThemeMode, type ThemeChoice } from "../theme/ThemeModeProvider";
import { LOCALE_LABELS, LOCALES, type Locale, type Messages } from "../../lib/i18n/messages";

export type PortalHeaderProps = {
  t: Messages;
  locale: Locale;
  displayName: string;
  email?: string;
  authHost?: string;
  accountUrl?: string;
  /** Pre-formatted in the active locale on the server. */
  tokenExpires: string;
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : name.slice(0, 2);
  return letters.toUpperCase();
}

export default function PortalHeader({
  t,
  locale,
  displayName,
  email,
  authHost,
  accountUrl,
  tokenExpires,
}: PortalHeaderProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const open = Boolean(anchor);
  const handleOpen = (event: MouseEvent<HTMLElement>) => setAnchor(event.currentTarget);
  const handleClose = () => setAnchor(null);
  const { choice, setChoice } = useThemeMode();

  return (
    <AppBar position="sticky" color="inherit">
      <Toolbar sx={{ gap: 2, flexWrap: "wrap" }}>
        <Typography
          variant="h6"
          component="a"
          href="/portal"
          sx={{ flexGrow: 1, color: "inherit", textDecoration: "none" }}
        >
          {t.portal.title}
        </Typography>

        <Typography variant="body2" color="text.secondary" sx={{ display: { xs: "none", md: "block" } }}>
          {t.portal.signedInAs} <strong>{displayName}</strong>
        </Typography>

        <Select
          size="small"
          value={choice}
          aria-label={t.portal.theme}
          onChange={(event) => setChoice(event.target.value as ThemeChoice)}
          sx={{ minWidth: 110 }}
        >
          <MenuItem value="light">{t.portal.themeLight}</MenuItem>
          <MenuItem value="dark">{t.portal.themeDark}</MenuItem>
          <MenuItem value="system">{t.portal.themeSystem}</MenuItem>
        </Select>

        <Select
          size="small"
          value={locale}
          aria-label={t.portal.language}
          onChange={(event) => {
            window.location.assign(`/api/locale?locale=${event.target.value}&next=/portal`);
          }}
          sx={{ minWidth: 130 }}
        >
          {LOCALES.map((code) => (
            <MenuItem key={code} value={code}>
              {LOCALE_LABELS[code]}
            </MenuItem>
          ))}
        </Select>

        <Box>
          <IconButton
            onClick={handleOpen}
            aria-label={t.portal.userMenu}
            aria-controls={open ? "user-menu" : undefined}
            aria-haspopup="true"
            aria-expanded={open ? "true" : undefined}
          >
            <Avatar sx={{ width: 32, height: 32, fontSize: 14 }}>{initials(displayName)}</Avatar>
          </IconButton>
          <Menu
            id="user-menu"
            anchorEl={anchor}
            open={open}
            onClose={handleClose}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
            transformOrigin={{ vertical: "top", horizontal: "right" }}
          >
            <Box sx={{ px: 2, py: 1 }}>
              <Typography variant="subtitle2">{displayName}</Typography>
              {email && (
                <Typography variant="body2" color="text.secondary">
                  {email}
                </Typography>
              )}
              <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.5 }}>
                {t.portal.tokenExpires} {tokenExpires}
              </Typography>
            </Box>
            <Divider />
            {authHost && (
              <MenuItem component="a" href={authHost} target="_blank" rel="noopener noreferrer" onClick={handleClose}>
                {t.portal.authHost}
              </MenuItem>
            )}
            <MenuItem component="a" href="/portal/secrets" onClick={handleClose}>
              {t.portal.secrets}
            </MenuItem>
            <MenuItem component="a" href="/portal/scheduler" onClick={handleClose}>
              {t.portal.scheduler}
            </MenuItem>
            <MenuItem component="a" href="/portal/mcp" onClick={handleClose}>
              {t.portal.mcpDocs}
            </MenuItem>
            <Divider />
            {accountUrl && (
              <MenuItem component="a" href={accountUrl} target="_blank" rel="noopener noreferrer" onClick={handleClose}>
                {t.portal.accountSettings}
              </MenuItem>
            )}
            <MenuItem component="a" href="/api/auth/logout" onClick={handleClose}>
              {t.portal.signOut}
            </MenuItem>
          </Menu>
        </Box>
      </Toolbar>
    </AppBar>
  );
}
