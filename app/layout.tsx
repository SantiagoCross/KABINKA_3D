import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "KABINKA 3D — просмотр проектов БАЗИС",
  description: "Онлайн-просмотр проектов БАЗИС-Мебельщик"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
