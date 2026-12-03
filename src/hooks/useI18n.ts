"use client";

import { useSettingStore } from "@/store/useSettingStore";
import { useMemo } from "react";
import { getTranslation, type TranslationKey } from "@/lib/translations";

export function useI18n() {
  const language = useSettingStore((state) => state.language);

  const t = useMemo(
    () => (key: TranslationKey, fallback?: string): string =>
      getTranslation(key, language, fallback),
    [language]
  );

  return { t, language };
}
