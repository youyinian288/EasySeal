"use client";

import { Suspense, useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSealStore } from "@/store/useSealStore";
import {
  SealCanvas,
  type SealCanvasHandle,
} from "@/components/seal-editor/SealCanvas";
import { SealControls } from "@/components/seal-editor/SealControls";
import type { SealTemplate } from "@/types";
import { getTemplateById } from "@/lib/seal-templates";
import { importSealImage, type SealExtractionOptions } from "@/lib/seal-image-import";
import { TemplateSelector } from "@/components/seal-editor/TemplateSelector";
import { useI18n } from "@/hooks/useI18n";
import { getTranslation } from "@/lib/translations";
import {
  isSupportedLanguage,
  useSettingStore,
  type LanguageCode,
} from "@/store/useSettingStore";

export function SealEditorClient() {
  const { language } = useI18n();
  return (
    <Suspense
      fallback={
        <div className="p-6">
          {getTranslation("sealEditor.loading", language)}
        </div>
      }
    >
      <SealEditorContent />
    </Suspense>
  );
}

function SealEditorContent() {
  const router = useRouter();
  const { language } = useI18n();
  const t = useCallback(
    (key: string, fallback?: string) =>
      getTranslation(key, language, fallback),
    [language],
  );
  const setLanguage = useSettingStore((state) => state.setLanguage);
  const searchParams = useSearchParams();
  const idParam = searchParams.get("id") ?? "new";
  const templateParam = searchParams.get("template");
  const langParam = searchParams.get("lang");
  const effectiveLang: LanguageCode = isSupportedLanguage(langParam)
    ? langParam
    : language;
  const editorPath = "/seal-editor";
  const [isPending, startTransition] = useTransition();
  const seal = useSealStore((state) => state.currentSeal);
  const setCurrentSealById = useSealStore((state) => state.setCurrentSealById);
  const setCurrentSeal = useSealStore((state) => state.setCurrentSeal);
  const addSeal = useSealStore((state) => state.addSeal);
  const updateSeal = useSealStore((state) => state.updateSeal);
  const canvasRef = useRef<SealCanvasHandle | null>(null);
  const [loadStatus, setLoadStatus] = useState<"loading" | "ready" | "error">("loading");
  const [saving, setSaving] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [imageImportStatus, setImageImportStatus] = useState<"idle" | "processing" | "noInk" | "error">("idle");

  useEffect(() => {
    let cancelled = false;
    setLoadStatus("loading");
    if (effectiveLang !== language) {
      setLanguage(effectiveLang);
    }

    startTransition(() => {
      if (templateParam !== null && templateParam !== "") {
        const templateId = Number(templateParam);
        const preset = Number.isFinite(templateId)
          ? getTemplateById(templateId, effectiveLang)
          : null;
        if (preset) {
          const templateName = preset.nameKey
            ? t(`templates.${preset.nameKey}`)
            : preset.name;
          setCurrentSeal({
            ...preset,
            id: undefined,
            name: `${templateName} - ${t("sealEditor.copySuffix")}`,
          });
          if (!cancelled) setLoadStatus("ready");
          return;
        }
      }

      setCurrentSealById(idParam === "new" ? "new" : Number(idParam))
        .then(() => { if (!cancelled) setLoadStatus(useSealStore.getState().currentSeal ? "ready" : "error"); })
        .catch(() => { if (!cancelled) setLoadStatus("error"); });
    });
    return () => { cancelled = true; };
  }, [idParam, templateParam, langParam, effectiveLang, language, setLanguage, setCurrentSeal, setCurrentSealById, t]);

  if (loadStatus === "loading") return <div className="p-6">{t("sealEditor.loading")}</div>;
  if (loadStatus === "error" || !seal) return <div className="p-6">{t("sealEditor.loadError")}<button className="ml-4 underline" onClick={() => router.push("/seals")}>{t("sealEditor.backToList")}</button></div>;

  const importingImage = imageImportStatus === "processing";
  const missingImage = seal.type === "imported" && !seal.config.importedImage;
  const canSave = !isPending && !saving && !importingImage && !missingImage;

  const handleImportImage = async (file: File, extraction: SealExtractionOptions | false) => {
    setImageImportStatus("processing");
    try {
      const image = await importSealImage(file, extraction);
      if (useSealStore.getState().currentSeal !== seal) {
        setImageImportStatus("idle");
        return;
      }
      if (!image) {
        setImageImportStatus("noInk");
        return;
      }
      setCurrentSeal({ ...seal, config: { ...seal.config, ...image } });
      setImageImportStatus("idle");
    } catch {
      setImageImportStatus("error");
    }
  };

  const saveCurrentSeal = async (): Promise<number | undefined> => {
    const previewUrl = canvasRef.current?.exportAsDataUrl()
      ?? (seal.type === "imported" ? seal.config.importedImage : undefined);
    const payload = { ...seal, previewUrl };
    if (seal.id) {
      await updateSeal(seal.id, payload);
      return seal.id;
    }
    const id = await addSeal({ name: seal.name, type: seal.type, config: seal.config, previewUrl });
    setCurrentSeal({ ...payload, id });
    router.replace(`${editorPath}?id=${id}`);
    return id;
  };

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      await saveCurrentSeal();
      alert(t("sealEditor.saved"));
    } catch (error) {
      console.error(error);
      alert(t("sealEditor.saveFailed"));
    } finally { setSaving(false); }
  };

  const handleSaveAndSignPdf = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      await saveCurrentSeal();
      router.push("/pdf");
    } catch (error) {
      console.error(error);
      alert(t("sealEditor.saveFailed"));
    } finally { setSaving(false); }
  };

  const handleExport = () => {
    const dataUrl = canvasRef.current?.exportAsDataUrl();
    if (!dataUrl) { alert(t("sealEditor.rendering")); return; }
    const anchor = document.createElement("a");
    anchor.href = dataUrl;
    anchor.download = `${seal.name}.png`;
    anchor.click();
  };

  const handleTemplateSelect = (template: SealTemplate | null) => {
    if (template) {
      const templateName = template.nameKey
        ? t(`templates.${template.nameKey}`)
        : template.name;
      setCurrentSeal({
        ...template,
        id: undefined, // 清除ID，让系统生成新的
        name: `${templateName} - ${t("sealEditor.copySuffix")}`,
      });
    }
    setShowTemplates(false);
  };

  return (
    <div className="flex min-h-screen flex-col md:grid md:h-screen md:grid-cols-[360px_minmax(0,1fr)]">
      <aside className="min-h-0 border-r bg-muted/40 flex flex-col">
        <div className="p-6 border-b">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">{t("sealEditor.title")}</h2>
            <button
              className="text-sm text-muted-foreground hover:text-foreground"
              type="button"
              onClick={() => router.push("/seals")}
            >
              {t("common.back")}
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-6">
          <div className="space-y-4">
          {showTemplates ? (
            <TemplateSelector onSelect={handleTemplateSelect} />
          ) : (
            <>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="flex-1 rounded-md border px-3 py-2 text-sm hover:bg-muted"
                  onClick={() => setShowTemplates(true)}
                  disabled={importingImage || saving}
                >
                  {t("sealEditor.selectTemplate")}
                </button>
                <button
                  type="button"
                  className="flex-1 rounded-md border px-3 py-2 text-sm hover:bg-muted"
                  onClick={() => {
                    setImageImportStatus("idle");
                    void setCurrentSealById("new");
                  }}
                  disabled={importingImage || saving}
                >
                  {t("sealEditor.newBlank")}
                </button>
              </div>
              <fieldset disabled={importingImage || saving} className="min-w-0">
                <SealControls seal={seal} onImportImage={handleImportImage} />
              </fieldset>
              {seal.type === "imported" && imageImportStatus !== "idle" && (
                <p role="status" className="text-sm text-muted-foreground">
                  {imageImportStatus === "processing" && t("editorExtra.processingImage")}
                  {imageImportStatus === "noInk" && t("editorExtra.noRedInk")}
                  {imageImportStatus === "error" && t("editorExtra.imageImportFailed")}
                </p>
              )}
            </>
          )}
          
          {!showTemplates && (
            <div className="space-y-2.5">
              <div className="flex gap-3">
                <button
                  type="button"
                  className="flex-1 rounded-md bg-red-600 px-4 py-2 text-white hover:bg-red-500"
                  onClick={handleSave}
                  disabled={!canSave}
                >
                  {saving ? t("sealEditor.saving") : t("sealEditor.save")}
                </button>
                <button
                  type="button"
                  className="flex-1 rounded-md border px-4 py-2 hover:bg-muted"
                  onClick={handleExport}
                  disabled={importingImage || missingImage}
                >
                  {t("sealEditor.exportPng")}
                </button>
              </div>
              <button
                type="button"
                className="w-full rounded-md border border-red-200 bg-red-50/70 px-4 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-100/80 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300 dark:hover:bg-red-950/60"
                onClick={handleSaveAndSignPdf}
                disabled={!canSave}
              >
                {t("sealEditor.saveAndSignPdf")}
              </button>
            </div>
          )}

          </div>
        </div>
      </aside>

      <section className="order-first sticky top-0 z-10 flex h-[32dvh] items-center justify-center border-b bg-white p-5 dark:bg-neutral-950 md:static md:order-last md:h-screen md:p-12">
        <SealCanvas ref={canvasRef} seal={seal} />
      </section>
    </div>
  );
}
