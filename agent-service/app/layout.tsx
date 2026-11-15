import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";
import ThemeModeProvider from "../components/theme/ThemeModeProvider";
import { getI18n } from "../lib/i18n/server";

export const metadata = { title: "Agent Service" };
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale } = await getI18n();
  return (
    <html lang={locale}>
      <body>
        <AppRouterCacheProvider>
          <ThemeModeProvider>{children}</ThemeModeProvider>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
