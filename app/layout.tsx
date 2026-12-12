import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Suhba · صُحبة",
  metadataBase: new URL(process.env.AUTH_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")),
  alternates: { canonical: "/" },
  description: "Move, settle and build your future in Abu Dhabi with grounded evidence and private goal workspaces.",
  other: {
    "codex-preview": "development",
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
