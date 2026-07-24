import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Signal2Ship | Evidence to engineering action",
  description:
    "Turn one customer complaint into live-source evidence, a structured diagnosis, and an approved engineering handoff.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
