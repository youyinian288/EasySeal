"use client";

import Link from "next/link";
import { Globe, Moon, Sun } from "lucide-react";
import { useI18n } from "@/hooks/useI18n";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import {
  LANGUAGE_LABELS,
  SUPPORTED_LANGUAGES,
  useSettingStore,
  type LanguageCode,
} from "@/store/useSettingStore";

export function SiteHeader() {
  const { t, language } = useI18n();
  const { isDark } = useResolvedTheme();
  const setTheme = useSettingStore((state) => state.setTheme);
  const setLanguage = useSettingStore((state) => state.setLanguage);
  const toggleLabel = isDark ? t("settings.light") : t("settings.dark");

  return (
    <header className="sticky top-0 z-20 border-b bg-white/85 dark:bg-neutral-950/85 backdrop-blur-sm">
      <div className="container mx-auto flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 text-xl font-semibold hover:text-red-600 transition-colors"
        >
          {/* The header mark is a 56/112 px WebP, not the 248 KB 512 px app icon. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-56.c1df9863.webp"
            srcSet="/logo-56.c1df9863.webp 1x, /logo-112.0cbcae1d.webp 2x"
            alt=""
            width={28}
            height={28}
            decoding="async"
            className="shrink-0 rounded-md"
          />
          <span>Easy Seal</span>
        </Link>
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-5">
          <nav
            aria-label="Main navigation"
            className="flex items-center gap-3 text-xs sm:gap-5 sm:text-sm"
          >
            <Link
              className="text-muted-foreground hover:text-foreground transition-colors"
              href="/seals"
            >
              {t("nav.seals")}
            </Link>
            <Link
              className="text-muted-foreground hover:text-foreground transition-colors"
              href="/pdf"
            >
              {t("nav.pdfs")}
            </Link>
            <Link
              className="text-muted-foreground hover:text-foreground transition-colors"
              href="/settings"
            >
              {t("nav.settings")}
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <label className="relative inline-flex items-center">
              <Globe
                aria-hidden="true"
                className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground"
              />
              <select
                aria-label={t("common.languageLabel")}
                value={language}
                onChange={(event) =>
                  setLanguage(event.target.value as LanguageCode)
                }
                className="h-8 cursor-pointer appearance-none rounded-lg border bg-transparent pl-7 pr-2.5 text-xs font-medium text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus:border-ring"
              >
                {SUPPORTED_LANGUAGES.map((code) => (
                  <option key={code} value={code}>
                    {LANGUAGE_LABELS[code]}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              aria-label={toggleLabel}
              title={toggleLabel}
              className="rounded-lg border p-2 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
