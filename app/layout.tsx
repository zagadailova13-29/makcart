import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Между образами — пространство для разговора",
  description: "Общее пространство с образами. Присоединяйтесь к встрече по персональной ссылке.",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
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
    <html lang="ru">
      <body className="antialiased">{children}</body>
    </html>
  );
}
