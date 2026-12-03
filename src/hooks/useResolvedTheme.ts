"use client";

import { useEffect, useState } from "react";
import { useSettingStore } from "@/store/useSettingStore";
import { resolveTheme, type ThemeValue } from "@/utils/theme";

/**
 * 返回当前实际生效的主题（把 "system" 解析成 light/dark）。
 * 首帧固定为 light，避免 SSR 与客户端不一致导致的 hydration 警告。
 */
export function useResolvedTheme(): { resolved: ThemeValue; isDark: boolean } {
  const theme = useSettingStore((state) => state.theme);
  const [resolved, setResolved] = useState<ThemeValue>("light");

  useEffect(() => {
    const update = () => setResolved(resolveTheme(theme));
    update();

    if (theme !== "system") return;

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [theme]);

  return { resolved, isDark: resolved === "dark" };
}
