import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppStateProvider } from "@/providers/app-state-provider";
import { RegisterServiceWorker } from "@/components/pwa/register-service-worker";

export const metadata: Metadata = {
  title: "Typica Cafe POS",
  applicationName: "Typica Cafe POS",
  description: "POS moderno para cafeteria enfocado en notas de venta e impresion termica Bluetooth.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://127.0.0.1:3000"),
  manifest: "/manifest.webmanifest",
  formatDetection: {
    email: false,
    address: false,
    telephone: false
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Typica Cafe POS"
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0b1a33"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <AppStateProvider>
          <RegisterServiceWorker />
          {children}
        </AppStateProvider>
      </body>
    </html>
  );
}
