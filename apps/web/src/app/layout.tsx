import type { Metadata } from "next";
import "./globals.css";
import "katex/dist/katex.min.css";
import "@fontsource/noto-sans/400.css";
import "@fontsource/noto-sans/600.css";
import "@fontsource/noto-sans-devanagari/400.css";

export const metadata: Metadata = {
  title: "TeachMe | Classroom",
  description: "Reason, visualize, and verify your understanding with TeachMe.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
