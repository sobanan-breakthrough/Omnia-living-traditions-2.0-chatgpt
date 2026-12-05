import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Omnia — Living traditions",
  description: "Discover spiritual gatherings, explore living traditions and build a thoughtful personal learning journey.",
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
    <html lang="en-GB">
      <body className="antialiased">{children}</body>
    </html>
  );
}
