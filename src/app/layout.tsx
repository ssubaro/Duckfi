import type { Metadata, Viewport } from "next";
import { DotGothic16, Space_Grotesk, Space_Mono } from "next/font/google";
import { EnvBadge } from "@/components/ui/EnvBadge";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin", "latin-ext"],
});

const spaceMono = Space_Mono({
  variable: "--font-space-mono",
  weight: ["400", "700"],
  subsets: ["latin", "latin-ext"],
});

const dotGothic = DotGothic16({
  variable: "--font-dotgothic16",
  weight: "400",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Duckfi",
  description: "Finanzas personales y hábitos en un solo lugar.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#EFEEE9" },
    { media: "(prefers-color-scheme: dark)", color: "#0E1D57" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es-MX"
      className={`${spaceGrotesk.variable} ${spaceMono.variable} ${dotGothic.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <EnvBadge />
        {children}
      </body>
    </html>
  );
}
