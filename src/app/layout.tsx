import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Support Agent | Plaude Challenge",
  description: "AI-powered customer support with human-in-the-loop approval via Slack",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased bg-mesh min-h-screen">
        {children}
      </body>
    </html>
  );
}
