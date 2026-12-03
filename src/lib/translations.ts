import type { LanguageCode } from "@/store/useSettingStore";

// 导入所有语言文件
import zhCN from "@/locales/zh-CN/common.json";
import zhTW from "@/locales/zh-TW/common.json";
import ja from "@/locales/ja/common.json";
import ko from "@/locales/ko/common.json";
import en from "@/locales/en/common.json";

const translations = {
  "zh-CN": zhCN,
  "zh-TW": zhTW,
  ja,
  ko,
  en,
} as const;

type NestedKeyOf<T> = T extends object
  ? {
      [K in keyof T & string]: T[K] extends object
        ? `${K}.${NestedKeyOf<T[K]>}`
        : K;
    }[keyof T & string]
  : never;

export type TranslationKey = NestedKeyOf<typeof zhCN> | (string & {});

function lookupTranslation(obj: unknown, keys: string[]): string | undefined {
  let current: unknown = obj;
  for (const k of keys) {
    if (current && typeof current === "object" && k in current) {
      current = (current as Record<string, unknown>)[k];
    } else {
      return undefined;
    }
  }
  return typeof current === "string" ? current : undefined;
}

// 工具函数：获取翻译文本
export function getTranslation(
  key: TranslationKey,
  language: LanguageCode = "zh-CN",
  fallback?: string
): string {
  const keys = key.split(".");
  return (
    lookupTranslation(translations[language], keys) ??
    lookupTranslation(translations["zh-CN"], keys) ??
    fallback ??
    key
  );
}
