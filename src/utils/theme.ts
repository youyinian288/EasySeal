import type { ThemeMode } from "@/store/useSettingStore";

export const THEMES = ["light", "dark"] as const;

export type ThemeValue = (typeof THEMES)[number];

export function getSystemTheme(): ThemeValue {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function resolveTheme(theme: ThemeMode): ThemeValue {
  return theme === "system" ? getSystemTheme() : theme;
}

export function applyThemeClass(theme: ThemeMode | ThemeValue) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const resolved =
    typeof theme === "string" && theme !== "system"
      ? theme
      : resolveTheme(theme as ThemeMode);

  root.classList.toggle("dark", resolved === "dark");
  root.dataset.theme = resolved;
}
