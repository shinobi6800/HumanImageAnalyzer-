import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Human Image Analysis",
  description: "Private, uncertainty-aware person localization workspace",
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
