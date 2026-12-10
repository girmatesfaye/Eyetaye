import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Inter, JetBrains_Mono, Noto_Sans_Ethiopic, Space_Grotesk } from "next/font/google";
import { cn } from "@/lib/utils";
import { ThemeProvider } from "../components/theme-provider";
import { Toaster } from "@/components/ui/sonner";

const appUrl = process.env.APP_URL?.trim() || "https://eyetaye.com";

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#0A0A0C" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  applicationName: "EYETAYE",
  title: {
    default: "EYETAYE — Your Perspective. Your Influence.",
    template: "%s | EYETAYE",
  },
  description:
    "EYETAYE connects creators and businesses through content, influence, and creator-powered marketing campaigns.",
  openGraph: {
    type: "website",
    siteName: "EYETAYE",
    title: "EYETAYE — Your Perspective. Your Influence.",
    description:
      "EYETAYE connects creators and businesses through content, influence, and creator-powered marketing campaigns.",
  },
  twitter: {
    card: "summary_large_image",
    title: "EYETAYE — Your Perspective. Your Influence.",
    description:
      "EYETAYE connects creators and businesses through content, influence, and creator-powered marketing campaigns.",
  },
  icons: {
    icon: [
      { url: "/brand/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/brand/icon.svg", type: "image/svg+xml" }],
  },
};

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const notoSansEthiopic = Noto_Sans_Ethiopic({
  subsets: ["ethiopic"],
  variable: "--font-noto-ethiopic",
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
});

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        spaceGrotesk.variable,
        inter.variable,
        notoSansEthiopic.variable,
        jetBrainsMono.variable,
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
