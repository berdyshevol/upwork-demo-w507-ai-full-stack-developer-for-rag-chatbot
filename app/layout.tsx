import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nimbus Assistant — RAG Chatbot Demo",
  description:
    "A live RAG chatbot demo: streaming, grounded answers over a seeded Nimbus knowledge base with agent-style query routing. Bring your own API key.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
