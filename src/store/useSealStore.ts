import { create } from "zustand";
import { useSettingStore } from "./useSettingStore";
import { getAllTemplates } from "@/lib/seal-templates";
import { db } from "@/lib/db";
import type { SealTemplate } from "@/types";

interface SealState {
  seals: SealTemplate[];
  currentSeal: SealTemplate | null;
  isLoading: boolean;
  error: string | null;
  clearError: () => void;
  loadSeals: () => Promise<void>;
  addSeal: (
    seal: Omit<SealTemplate, "id" | "createdAt" | "updatedAt">,
  ) => Promise<number>;
  updateSeal: (id: number, changes: Partial<SealTemplate>) => Promise<void>;
  deleteSeal: (id: number) => Promise<void>;
  setCurrentSealById: (id: number | "new") => Promise<void>;
  setCurrentSeal: (seal: SealTemplate) => void;
  resetCurrentSeal: () => void;
}

const defaultTemplate = (): SealTemplate => ({
  name: "新印章",
  type: "circle",
  config: {
    width: 400,
    height: 400,
    color: "#d32f2f",
    borderColor: "#b71c1c",
    borderWidth: 10,
    mainText: "某某科技有限公司",
    mainTextConfig: {
      fontFamily: "SimHei",
      fontSize: 48,
      spacing: 2,
      offsetY: 0,
      wordSpacing: 0,
      lineSpacing: 0,
    },
    subText: "合同专用章",
    subTextConfig: {
      layout: "line",
      fontFamily: "SimHei",
      fontSize: 36,
      offsetY: 0,
      wordSpacing: 0,
      lineSpacing: 0,
    },
    code: "123456789",
    codeConfig: {
      layout: "lowerArc",
      fontFamily: "Arial",
      fontSize: 20,
      offsetY: 0,
      wordSpacing: 0,
      lineSpacing: 0,
    },
    date: "2025年1月1日",
    dateConfig: {
      fontFamily: "SimSun",
      fontSize: 18,
      offsetY: 0,
      wordSpacing: 0,
      lineSpacing: 0,
    },
    centerIcon: "star",
    centerIconSize: 64,
    texture: "none",
    widthAspectHeight: 1.0,
  },
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
});

export const useSealStore = create<SealState>((set, get) => ({
  seals: [],
  currentSeal: null,
  isLoading: false,
  error: null,
  clearError: () => set({ error: null }),
  loadSeals: async () => {
    set({ isLoading: true });
    try {
      const seals = await db.seals.orderBy("updatedAt").reverse().toArray();
      set({ seals, error: null });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : "加载印章失败" });
      throw error;
    } finally { set({ isLoading: false }); }
  },
  addSeal: async (seal) => {
    const now = new Date().toISOString();
    const id = await db.seals.add({
      ...seal,
      createdAt: now,
      updatedAt: now,
    });
    await get().loadSeals();
    return id;
  },
  updateSeal: async (id, changes) => {
    const existing = await db.seals.get(id);
    if (!existing) throw new Error("印章不存在，无法保存");
    await db.seals.update(id, {
      ...existing,
      ...changes,
      updatedAt: new Date().toISOString(),
    });
    await get().loadSeals();
    const refreshed = await db.seals.get(id);
    if (refreshed) {
      set({ currentSeal: refreshed });
    }
  },
  deleteSeal: async (id) => {
    await db.seals.delete(id);
    await get().loadSeals();
    if (get().currentSeal?.id === id) {
      set({ currentSeal: null });
    }
  },
  setCurrentSealById: async (id) => {
    if (id === "new") {
      const language = useSettingStore.getState().language;
      if (language === "ja" || language === "ko") {
        const [first] = getAllTemplates(language);
        set({ currentSeal: { ...first, id: undefined, name: language === "ja" ? "新しい印鑑" : "새 도장" } });
      } else if (language === "en") {
        const base = defaultTemplate();
        set({
          currentSeal: {
            ...base,
            name: "New Seal",
            config: {
              ...base.config,
              mainText: "ACME GLOBAL TECHNOLOGIES INC.",
              mainTextConfig: {
                ...base.config.mainTextConfig,
                fontFamily: "Arial",
                fontSize: 30,
                wordSpacing: 2,
              },
              subText: "APPROVED",
              subTextConfig: {
                ...base.config.subTextConfig,
                fontFamily: "Arial",
                fontSize: 28,
              },
              code: "EST. 2026",
              date: "2026-01-01",
            },
          },
        });
      } else {
        set({ currentSeal: defaultTemplate() });
      }
      return;
    }
    const seal = await db.seals.get(id);
    set({ currentSeal: seal ?? null });
  },
  setCurrentSeal: (seal) => set({ currentSeal: seal }),
  resetCurrentSeal: () => set({ currentSeal: null }),
}));
