import type { Metadata } from "next";
import localFont from "next/font/local";
import { Toaster } from "@/components/ui/sonner";
import { AuthTokenProvider } from "@/lib/api/auth-token-provider";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

// Fonts ship with the site (from Google Fonts, latin set) instead of being
// downloaded at build time: a failed download on the build server broke a
// production deploy. Each file is a variable font covering the weights used.

// Display / headings: bold, slightly condensed grotesque (Bella Vita direction).
const archivo = localFont({
  src: "./fonts/archivo-latin.woff2",
  variable: "--font-archivo",
  display: "swap",
  weight: "600 800",
});

// Body / UI: clean neutral sans.
const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  variable: "--font-inter",
  display: "swap",
  weight: "400 700",
});

const title = {
  default: "Birchscents · Inhale and Feel the Difference",
  template: "%s · Birchscents",
};
const description =
  "Ghana's leading premium home fragrance brand. Shop FDA-approved, long-lasting reed diffusers, room and fabric sprays and fragrance oils, delivered across Ghana.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description,
  openGraph: {
    title: title.default,
    description,
    siteName: "Birchscents",
    locale: "en_GH",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: title.default,
    description,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${archivo.variable} ${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <AuthTokenProvider />
        {children}
        <Toaster />
      </body>
    </html>
  );
}
