import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Butterflight — A quieter place to write",
  description:
    "A gentle, human-first writing space. Keep your words close, find your rhythm, and spend a little more time creating.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
