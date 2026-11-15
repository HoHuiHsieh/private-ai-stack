"use client";

import CssBaseline from "@mui/material/CssBaseline";
import { createTheme, ThemeProvider, type PaletteMode } from "@mui/material/styles";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

/** Light, dark, or follow the OS setting. Saved in localStorage per browser. */
export type ThemeChoice = "light" | "dark" | "system";

const STORAGE_KEY = "portal_theme";

type ThemeModeContextValue = {
  choice: ThemeChoice;
  setChoice: (choice: ThemeChoice) => void;
};

const ThemeModeContext = createContext<ThemeModeContextValue>({ choice: "system", setChoice: () => {} });

export function useThemeMode(): ThemeModeContextValue {
  return useContext(ThemeModeContext);
}

/**
 * Shared look for every page. Chinese fallbacks come first in the font stack so
 * zh-TW text renders with a proper CJK face on every OS.
 */
function buildTheme(mode: PaletteMode) {
  const light = mode === "light";
  return createTheme({
    palette: {
      mode,
      // Warm neutrals and a clay accent, modelled on claude.ai's look.
      primary: { main: light ? "#C15F3C" : "#DA7756", contrastText: "#FFFFFF" },
      secondary: { main: light ? "#5E5D59" : "#B0AEA5" },
      text: light
        ? { primary: "#1F1E1D", secondary: "#6B6A65" }
        : { primary: "#F0EEE6", secondary: "#A8A49A" },
      background: {
        default: light ? "#FAF9F5" : "#262624",
        paper: light ? "#FFFFFF" : "#30302E",
      },
      divider: light ? "#E8E6DC" : "#3D3D3A",
    },
    shape: { borderRadius: 14 },
    typography: {
      fontFamily:
        'ui-sans-serif, system-ui, -apple-system, "Segoe UI", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif',
      h4: { fontWeight: 500, letterSpacing: "-0.01em" },
      h5: { fontWeight: 500 },
      h6: { fontWeight: 500 },
      subtitle1: { fontWeight: 500 },
      button: { textTransform: "none", fontWeight: 500 },
    },
    components: {
      MuiCard: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: {
            border: `1px solid ${light ? "#E8E6DC" : "#3D3D3A"}`,
            transition: "border-color 150ms ease",
            "&:hover": { borderColor: light ? "#D6D3C4" : "#4E4E4A" },
          },
        },
      },
      MuiAppBar: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: {
            borderBottom: `1px solid ${light ? "#E8E6DC" : "#3D3D3A"}`,
            backgroundImage: "none",
            backgroundColor: light ? "#FAF9F5" : "#262624",
            color: light ? "#1F1E1D" : "#F0EEE6",
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: { borderRadius: 10, paddingInline: 16 },
          containedPrimary: { boxShadow: "none", "&:hover": { boxShadow: "none" } },
          outlined: { borderColor: light ? "#D6D3C4" : "#4E4E4A", color: "inherit" },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: { fontWeight: 500, borderRadius: 8 },
        },
      },
      MuiMenu: {
        styleOverrides: {
          paper: { borderRadius: 12, border: `1px solid ${light ? "#E8E6DC" : "#3D3D3A"}` },
        },
      },
      MuiAccordion: {
        styleOverrides: {
          root: { borderRadius: 10, "&.Mui-expanded": { margin: 0 } },
        },
      },
    },
  });
}

function systemPrefersDark(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export default function ThemeModeProvider({ children }: { children: ReactNode }) {
  const [choice, setChoiceState] = useState<ThemeChoice>("system");
  const [systemDark, setSystemDark] = useState(false);

  // Load the saved choice and track the OS setting after mount (avoids SSR mismatch).
  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark" || saved === "system") setChoiceState(saved);
    setSystemDark(systemPrefersDark());
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  const mode: PaletteMode = choice === "system" ? (systemDark ? "dark" : "light") : choice;
  const theme = useMemo(() => buildTheme(mode), [mode]);

  const value = useMemo(
    () => ({
      choice,
      setChoice: (next: ThemeChoice) => {
        window.localStorage.setItem(STORAGE_KEY, next);
        setChoiceState(next);
      },
    }),
    [choice],
  );

  return (
    <ThemeModeContext.Provider value={value}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ThemeModeContext.Provider>
  );
}
