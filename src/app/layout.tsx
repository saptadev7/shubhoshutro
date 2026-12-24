import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Bengali, Noto_Serif_Bengali } from "next/font/google";
import { Toaster } from "sonner";
import { I18nProvider } from "@/lib/i18n/client";
import { getI18n } from "@/lib/i18n";
import { PwaRegistrar } from "@/components/pwa-registrar";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const notoSansBengali = Noto_Sans_Bengali({
  variable: "--font-noto-sans-bengali",
  subsets: ["bengali"],
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const notoSerifBengali = Noto_Serif_Bengali({
  variable: "--font-noto-serif-bengali",
  subsets: ["bengali"],
  display: "swap",
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: {
    default: "শুভসূত্র — Kolkata's Hindu Bengali matrimonial platform",
    template: "%s · শুভসূত্র",
  },
  description:
    "Shubhoshutro is a Kolkata-first matrimonial platform for Hindu Bengalis who want a compatible life partner and a shared future in Kolkata or Greater Kolkata. Free during launch.",
  applicationName: "Shubhoshutro",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "শুভসূত্র",
  },
  openGraph: {
    type: "website",
    locale: "bn_IN",
    alternateLocale: ["en_IN"],
    siteName: "শুভসূত্র",
    title: "শুভসূত্র — Two lives. One city. A shared future.",
    description:
      "A Kolkata-first matrimonial platform for Hindu Bengalis. Settlement plans, verified phone numbers and human-reviewed photos.",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "শুভসূত্র" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "শুভসূত্র — Two lives. One city. A shared future.",
    images: ["/og-image.png"],
  },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#FFFDF5",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { locale, t } = await getI18n();
  return (
    <html
      lang={locale}
      className={`${inter.variable} ${notoSansBengali.variable} ${notoSerifBengali.variable} h-full`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col bg-shankha text-ink">
        <I18nProvider locale={locale} t={t}>
          {children}
          <Toaster
            position="top-center"
            toastOptions={{
              style: {
                background: "#080808",
                color: "#FFFDF5",
                border: "1px solid #080808",
                borderRadius: "16px",
                fontSize: "14px",
              },
            }}
          />
          <PwaRegistrar />
        </I18nProvider>
      </body>
    </html>
  );
}
