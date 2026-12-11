import type { Metadata, Viewport } from "next";
import "./globals.css";
import { DM_Sans, Noto_Sans_Ethiopic } from "next/font/google";
import { cn } from "@/lib/utils";
import { ThemeProvider } from "../components/theme-provider";
import { Toaster } from "@/components/ui/sonner";

const appUrl = process.env.APP_URL?.trim() || "https://Eyetaye.com";

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#0A0A0C" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  applicationName: "Eyetaye",
  title: {
    default: "Eyetaye — Your Perspective. Your Influence.",
    template: "%s | Eyetaye",
  },
  description:
    "Eyetaye connects creators and businesses through content, influence, and creator-powered marketing campaigns.",
  openGraph: {
    type: "website",
    siteName: "Eyetaye",
    title: "Eyetaye — Your Perspective. Your Influence.",
    description:
      "Eyetaye connects creators and businesses through content, influence, and creator-powered marketing campaigns.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Eyetaye — Your Perspective. Your Influence.",
    description:
      "Eyetaye connects creators and businesses through content, influence, and creator-powered marketing campaigns.",
  },
  icons: {
    icon: [
      { url: "/brand/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/brand/icon.svg", type: "image/svg+xml" }],
  },
};

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
});

const notoSansEthiopic = Noto_Sans_Ethiopic({
  subsets: ["ethiopic"],
  variable: "--font-noto-ethiopic",
});

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        dmSans.variable,
        notoSansEthiopic.variable,
      )}
    >
      <body className="font-sans">
        <ThemeProvider>
          {children}
          <Toaster richColors position="top-right" />
        </ThemeProvider>
      </body>
    </html>
  );
}
