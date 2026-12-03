"use client";

import { useMemo } from "react";
import {
  LANGUAGE_LABELS,
  SUPPORTED_LANGUAGES,
  useSettingStore,
  type ThemeMode,
} from "@/store/useSettingStore";
import { useI18n } from "@/hooks/useI18n";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";

const languageOptions = SUPPORTED_LANGUAGES.map((value) => ({
  value,
  label: LANGUAGE_LABELS[value],
}));

export default function SettingsPage() {
  const { t } = useI18n();
  
  const themeOptions: { value: ThemeMode; label: string }[] = useMemo(() => [
    { value: "light", label: t("settings.light") },
    { value: "dark", label: t("settings.dark") },
    { value: "system", label: t("settings.system") },
  ], [t]);

  const theme = useSettingStore((state) => state.theme);
  const language = useSettingStore((state) => state.language);
  const setTheme = useSettingStore((state) => state.setTheme);
  const toggleTheme = useSettingStore((state) => state.toggleTheme);
  const setLanguage = useSettingStore((state) => state.setLanguage);
  const { isDark } = useResolvedTheme();

  const themeLabel = useMemo(
    () => themeOptions.find((item) => item.value === theme)?.label ?? "",
    [theme, themeOptions],
  );

  const languageLabel = useMemo(
    () => languageOptions.find((item) => item.value === language)?.label ?? "",
    [language],
  );

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-6 py-12">
      <h1 className="text-2xl font-semibold">{t("settings.title")}</h1>

      <section className="rounded-xl border bg-card p-6 shadow-sm">
        <header className="mb-4">
          <h2 className="text-lg font-medium">{t("settings.theme")}</h2>
          <p className="text-sm text-muted-foreground">
            {t("settings.themeDescription")}
          </p>
        </header>

        <div className="grid gap-4 sm:grid-cols-3">
          {themeOptions.map((option) => {
            const isActive = option.value === theme;
            return (
              <button
                key={option.value}
                className={`rounded-lg border px-4 py-3 text-left text-sm transition hover:border-ring ${
                  isActive
                    ? "border-ring bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400"
                    : ""
                }`}
                onClick={() => setTheme(option.value)}
              >
                <div className="font-medium">{option.label}</div>
              </button>
            );
          })}
        </div>

        <button
          className="mt-4 text-sm text-muted-foreground underline-offset-4 hover:underline"
          onClick={toggleTheme}
        >
          {isDark ? t("settings.light") : t("settings.dark")}
        </button>

        <p className="mt-4 text-xs text-muted-foreground">
          {t("settings.currentTheme")}: {themeLabel}
        </p>
      </section>

      <section className="rounded-xl border bg-card p-6 shadow-sm">
        <header className="mb-4">
          <h2 className="text-lg font-medium">{t("settings.language")}</h2>
          <p className="text-sm text-muted-foreground">
            {t("settings.languageDescription")}
          </p>
        </header>

        <div className="grid gap-4 sm:grid-cols-3">
          {languageOptions.map((option) => {
            const isActive = option.value === language;
            return (
              <button
                key={option.value}
                className={`rounded-lg border px-4 py-3 text-left text-sm transition hover:border-ring ${
                  isActive
                    ? "border-ring bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400"
                    : ""
                }`}
                onClick={() => setLanguage(option.value)}
              >
                <div className="font-medium">{option.label}</div>
                <div className="text-xs text-muted-foreground">
                  {t("settings.instantEffect")}
                </div>
              </button>
            );
          })}
        </div>

        <p className="mt-4 text-xs text-muted-foreground">
          {t("settings.currentLanguage")}: {languageLabel}
        </p>
      </section>
    </div>
  );
}