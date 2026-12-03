"use client";

import { useEffect } from "react";
import {
  isSupportedLanguage,
  useSettingStore,
} from "@/store/useSettingStore";
import { applyThemeClass } from "@/utils/theme";

interface ThemeProviderProps {
  children: React.ReactNode;
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  const theme = useSettingStore((state) => state.theme);
  const language = useSettingStore((state) => state.language);
  const setLanguage = useSettingStore((state) => state.setLanguage);

  useEffect(() => {
    if (theme === "system") {
      const media = window.matchMedia("(prefers-color-scheme: dark)");
      const updateTheme = (event?: MediaQueryListEvent) => {
        const isDark = event ? event.matches : media.matches;
        applyThemeClass(isDark ? "dark" : "light");
      };

      updateTheme();
      media.addEventListener("change", updateTheme);
      return () => media.removeEventListener("change", updateTheme);
    }

    applyThemeClass(theme);
  }, [theme]);

  // Apply `?lang=...` query param when landing from localized entry pages.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const langParam = params.get("lang");
    if (isSupportedLanguage(langParam)) {
      setLanguage(langParam);
    }
  }, [setLanguage]);

  // Keep <html lang> aligned with the active UI language.
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  return <>{children}</>;
}
