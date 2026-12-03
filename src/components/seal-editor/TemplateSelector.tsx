"use client";

import { useMemo, useState } from "react";
import type { SealTemplate } from "@/types";
import { getAllTemplates } from "@/lib/seal-templates";
import { useI18n } from "@/hooks/useI18n";
import { SealPreview } from "@/components/seal-preview/SealPreview";

interface TemplateSelectorProps {
  onSelect: (template: SealTemplate | null) => void;
}

export function TemplateSelector({ onSelect }: TemplateSelectorProps) {
  const { t, language } = useI18n();
  const sealTemplates = useMemo(() => getAllTemplates(language), [language]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selectedTemplate = sealTemplates.find(template => template.id === selectedId);
  const templateLabel = (template: SealTemplate) =>
    template.nameKey ? t(`templates.${template.nameKey}`) : template.name;

  const [category, setCategory] = useState("all");
  const categories = [
    { key: "all", label: t("editorExtra.all") },
    { key: "circle", label: t("editorExtra.circle") },
    { key: "oval", label: t("editorExtra.oval") },
    { key: "triangle", label: t("editorExtra.triangle") },
    { key: "square", label: t("editorExtra.square") },
    { key: "rectangle", label: t("editorExtra.rectangle") },
  ];
  return (
    <div className="fixed inset-0 z-50 bg-white dark:bg-neutral-950 flex flex-col">
      {/* 顶部标题栏 */}
      <div className="flex items-center justify-between p-4 border-b">
        <h2 className="text-xl font-semibold">{t("sealEditor.selectTemplate")}</h2>
        <button
          className="text-sm text-muted-foreground hover:text-foreground"
          onClick={() => onSelect(null)}
        >
          {t("common.back")}
        </button>
      </div>

      <div className="flex flex-wrap justify-center gap-2 border-b p-3">
        {categories.map(({ key, label }) =>
          <button key={key} aria-pressed={key === category} className="rounded-full border px-3 py-1 text-sm aria-pressed:bg-red-700 aria-pressed:text-white"
            onClick={() => { setCategory(key); setSelectedId(null); }}>{label}</button>)}
      </div>
      {/* 模板网格 - 全屏显示，一行四个 */}
      <div className="flex-1 overflow-auto p-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-6 max-w-5xl mx-auto">
          {sealTemplates.filter(template => category === "all" || template.type === category).map((template) => (
            <button aria-pressed={selectedTemplate?.id === template.id}
              key={template.id ?? template.name}
              className={`group cursor-pointer rounded-xl border-2 p-4 transition-all duration-200 ${
                selectedTemplate?.id === template.id
                  ? "border-red-500 bg-red-50 dark:bg-red-950/20 shadow-lg scale-105"
                  : "border-gray-200 hover:border-gray-300 dark:border-gray-700 hover:scale-102 hover:shadow-md"
              }`}
              onClick={() => setSelectedId(template.id ?? null)}
            >
              {/* 印章预览 - 确保印章完全显示在卡片内 */}
              <div className="aspect-square w-full mb-3 flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-800 dark:to-gray-900 rounded-lg shadow-inner overflow-hidden">
                <div className="w-full h-full p-2 flex items-center justify-center">
                  <SealPreview seal={template} size={112} className="max-h-full max-w-full object-contain" />
                </div>
              </div>
              <h4 className="text-xs font-medium text-center text-gray-700 dark:text-gray-300 leading-tight group-hover:text-gray-900 dark:group-hover:text-gray-100">
                {templateLabel(template)}
              </h4>
            </button>
          ))}
        </div>
      </div>
      
      {/* 底部操作栏 */}
      {selectedTemplate && (
        <div className="border-t p-4 bg-gray-50 dark:bg-gray-900">
          <div className="max-w-5xl mx-auto flex gap-4">
            <button
              className="flex-1 rounded-lg bg-red-600 px-6 py-3 text-white font-medium hover:bg-red-500 transition-colors shadow-sm"
              onClick={() => onSelect(selectedTemplate)}
            >
              {t("sealEditor.useTemplate")}
            </button>
            <button
              className="flex-1 rounded-lg border border-gray-300 dark:border-gray-600 px-6 py-3 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              onClick={() => setSelectedId(null)}
            >
              {t("common.cancel")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
