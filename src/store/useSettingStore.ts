import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export type ThemeMode = "light" | "dark" | "system";
export type LanguageCode = "zh-CN" | "zh-TW" | "ja" | "ko" | "en";

export const SUPPORTED_LANGUAGES: readonly LanguageCode[] = [
  "zh-CN",
  "zh-TW",
  "ja",
  "ko",
  "en",
] as const;

export const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
  ja: "日本語",
  ko: "한국어",
  en: "English",
};

export function isSupportedLanguage(value: unknown): value is LanguageCode {
  return (
    value === "zh-CN" ||
    value === "zh-TW" ||
    value === "ja" ||
    value === "ko" ||
    value === "en"
  );
}

interface SettingState {
  theme: ThemeMode;
  language: LanguageCode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setLanguage: (language: LanguageCode) => void;
}

export const useSettingStore = create<SettingState>()(
  persist(
    (set, get) => ({
      theme: "system",
      language: "zh-CN",
      setTheme: (theme) => set({ theme }),
      toggleTheme: () => {
        const current = get().theme;
        // "system" 时按系统当前实际主题取反，避免点了没反应。
        const resolved = current === "system"
          ? (typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
          : current;
        set({ theme: resolved === "dark" ? "light" : "dark" });
      },
      setLanguage: (language) => set({ language }),
    }),
    {
      name: "easy-seal-settings",
      storage: createJSONStorage(() => localStorage),
      merge: (persisted, current) => {
        const saved = persisted as Partial<SettingState> | undefined;
        const language = saved?.language;
        return {
          ...current,
          ...saved,
          language: isSupportedLanguage(language) ? language : "zh-CN",
        };
      },
    },
  ),
);
