import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "QA Bot",
  description: "A trusted internal question and answer workspace.",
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
