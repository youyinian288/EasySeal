import type { Metadata } from "next";
import { OfflineRegistration } from "@/app/_components/offline-registration";
import { ThemeProvider } from "@/app/_components/providers/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Easy Seal",
    template: "%s | Easy Seal",
  },
  description:
    "本地运行的电子印章制作与 PDF 盖章工具 / Browser-local electronic seal maker and PDF stamping tool.",
  applicationName: "Easy Seal",
};

// 在首帧渲染前恢复主题，避免白天/黑夜模式闪烁。
const themeInitScript = `
(function () {
  try {
    var stored = localStorage.getItem("easy-seal-settings");
    var mode = stored ? JSON.parse(stored).state.theme : "system";
    var prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    var resolved = mode === "dark" || (mode !== "light" && prefersDark) ? "dark" : "light";
    var root = document.documentElement;
    root.classList.toggle("dark", resolved === "dark");
    root.dataset.theme = resolved;
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        {/* 简化字体方案 - 只使用宋体 */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body
        className="min-h-screen bg-[rgb(var(--background))] text-[rgb(var(--foreground))] antialiased"
      >
        <ThemeProvider>{children}</ThemeProvider>
        <OfflineRegistration />
      </body>
    </html>
  );
}
