"use client";

import { useI18n } from "@/hooks/useI18n";
import { Suspense, useEffect, useState, useCallback, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { usePdfStore } from "@/store/usePdfStore";
import { useSealStore } from "@/store/useSealStore";
import { DraggableSeal } from "@/components/pdf-signer/DraggableSeal";
import type { PdfStampPlacement, SealTemplate } from "@/types";
import { createCrossPageSealPlacements, exportPdfWithSeals, openPdfForEditing } from "@/lib/pdf";
import { sealToDataUrl } from "@/lib/seal";
import { updatePdfFile } from "@/lib/pdf-storage";

export default function PdfSignerPage() {
  const { t } = useI18n();
  return (
    <Suspense fallback={<div className="p-6">{t("signerExtra.loadingPdf")}</div>}>
      <PdfSignerContent />
    </Suspense>
  );
}

function PdfSignerContent() {
  const idParam = useSearchParams().get("id");
  return <PdfSignerEditor key={idParam} idParam={idParam} />;
}

function PdfSignerEditor({ idParam }: { idParam: string | null }) {
  const { t } = useI18n();
  const router = useRouter();
  const pdfId = idParam ? Number(idParam) : NaN;

  // PDF状态
  const activePdf = usePdfStore((state) => state.activePdf?.id === pdfId ? state.activePdf : null);
  const setActivePdfById = usePdfStore((state) => state.setActivePdfById);
  const clearActivePdf = usePdfStore((state) => state.clearActivePdf);

  // 印章状态
  const seals = useSealStore((state) => state.seals);
  const loadSeals = useSealStore((state) => state.loadSeals);

  // 页面状态
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [placements, setPlacements] = useState<PdfStampPlacement[]>([]);
  const [selectedPlacement, setSelectedPlacement] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [scale, setScale] = useState(1.0);
  const [pageSize, setPageSize] = useState({ width: 800, height: 1000 });

  // PDF相关状态
  const [baseFile, setBaseFile] = useState<Blob | null>(null);
  const [hasSavedStamps, setHasSavedStamps] = useState(false);
  const [pdfDoc, setPdfDoc] = useState<import("pdfjs-dist").PDFDocumentProxy | null>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isAddingCrossPageSeal, setIsAddingCrossPageSeal] = useState(false);
  const [crossPageSealError, setCrossPageSealError] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const renderTaskRef = useRef<import("pdfjs-dist").RenderTask | null>(null);

  // 初始化页面
  useEffect(() => {
    const initializePage = async () => {
      try {
        setIsLoading(true);
        setError(null);

        if (!Number.isFinite(pdfId)) {
          return;
        }

        console.log("初始化PDF签名页面，ID:", pdfId);
        
        // 加载PDF
        await setActivePdfById(pdfId);
        
        // 加载印章
        await loadSeals();
        
        console.log("页面初始化完成");
      } catch (err) {
        console.error("页面初始化失败:", err);
        setError(err instanceof Error ? err.message : "signerExtra.loadFailed");
      } finally {
        setIsLoading(false);
      }
    };

    initializePage();

    return () => {
      console.log("清理PDF签名页面");
      clearActivePdf();
    };
  }, [pdfId, setActivePdfById, clearActivePdf, loadSeals]);

  // 加载新文档时释放旧文档，避免较早的异步结果覆盖当前文档。
  const sourceFile = activePdf?.file;
  useEffect(() => {
    if (!sourceFile) return;
    let cancelled = false;
    let loadingTask: import("pdfjs-dist").PDFDocumentLoadingTask | undefined;
    const loadPdfDocument = async () => {
      try {
        const [pdfjs, editable] = await Promise.all([
          import("pdfjs-dist"),
          openPdfForEditing(sourceFile),
        ]);
        if (cancelled) return;
        const data = await editable.baseFile.arrayBuffer();
        if (cancelled) return;
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.js";
        loadingTask = pdfjs.getDocument({ data });
        const document = await loadingTask.promise;
        if (cancelled) return;
        setPdfDoc(document);
        setTotalPages(document.numPages);
        setBaseFile(editable.baseFile);
        setPlacements(editable.placements);
        setHasSavedStamps(editable.placements.length > 0);
      } catch (err) {
        if (!cancelled) {
          console.error("PDF文档加载失败:", err);
          setError("signerExtra.loadFailed");
        }
      }
    };
    void loadPdfDocument();
    return () => { cancelled = true; void loadingTask?.destroy(); };
  }, [sourceFile]);

  // 翻页或缩放时取消上一次渲染，避免多个任务同时写入同一画布。
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    let task: import("pdfjs-dist").RenderTask | undefined;
    const renderPage = async () => {
      try {
        const previous = renderTaskRef.current;
        if (previous) {
          previous.cancel();
          await previous.promise.catch(() => {});
        }
        const page = await pdfDoc.getPage(currentPage);
        if (cancelled || !canvasRef.current) return;
        const canvas = canvasRef.current;
        const context = canvas.getContext("2d");
        if (!context) throw new Error(t("signerExtra.renderFailed"));
        const viewport = page.getViewport({ scale });
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const original = page.getViewport({ scale: 1 });
        setPageSize({ width: original.width, height: original.height });
        task = page.render({ canvasContext: context, viewport });
        renderTaskRef.current = task;
        await task.promise;
      } catch (err) {
        if (!cancelled) {
          console.error("页面渲染失败:", err);
          setError(t("signerExtra.renderFailed"));
        }
      } finally {
        if (renderTaskRef.current === task) renderTaskRef.current = null;
      }
    };
    void renderPage();
    return () => { cancelled = true; task?.cancel(); };
  }, [pdfDoc, currentPage, scale, isLoading, t]);

  // 印章操作
  const handleRotate = useCallback((id: string, degrees: number) => {
    setPlacements(prev =>
      prev.map(p =>
        p.id === id ? { ...p, rotation: (p.rotation + degrees) % 360 } : p
      )
    );
  }, []);

  const handleScale = useCallback((id: string, factor: number) => {
    setPlacements(prev => prev.map(p => {
      if (p.id !== id) return p;
      const minFactor = Math.min(1, 20 / Math.min(p.size.width, p.size.height));
      const maxFactor = Math.min(pageSize.width / p.size.width, pageSize.height / p.size.height);
      const applied = Math.min(maxFactor, Math.max(minFactor, factor));
      const width = p.size.width * applied;
      const height = p.size.height * applied;
      return { ...p, size: { width, height }, position: {
        x: Math.max(0, Math.min(p.position.x, pageSize.width - width)),
        y: Math.max(0, Math.min(p.position.y, pageSize.height - height)),
      } };
    }));
  }, [pageSize]);

  const handleDelete = useCallback((id: string) => {
    setPlacements(prev => {
      const groupId = prev.find(p => p.id === id)?.crossPageSealId;
      return prev.filter(p => p.id !== id && (!groupId || p.crossPageSealId !== groupId));
    });
    setSelectedPlacement(null);
  }, []);

  // 处理印章位置更新
  const handlePositionChange = useCallback((id: string, position: { x: number; y: number }) => {
    setPlacements(prev =>
      prev.map(p => {
        if (p.id !== id) return p;
        return { ...p, position };
      })
    );
  }, []);

  // 点击添加印章
  const handleSealClick = useCallback((seal: SealTemplate) => {
    if (!baseFile) return;
    const ratio = seal.config.height / seal.config.width;
    const width = Math.min(120, pageSize.width, pageSize.height / ratio);
    const height = width * ratio;
    const newPlacement: PdfStampPlacement = {
      id: crypto.randomUUID(),
      sealId: seal.id!,
      pageIndex: currentPage - 1,
      position: { x: Math.max(0, (pageSize.width - width) / 2), y: Math.max(0, (pageSize.height - height) / 2) },
      size: { width, height },
      rotation: 0,
      opacity: 1,
    };

    setPlacements(prev => [...prev, newPlacement]);
    setSelectedPlacement(newPlacement.id);
  }, [baseFile, currentPage, pageSize]);

  const handleCrossPageSeal = async (seal: SealTemplate) => {
    if (!pdfDoc || pdfDoc.numPages < 2 || seal.id === undefined || isAddingCrossPageSeal) return;
    setIsAddingCrossPageSeal(true);
    setCrossPageSealError(false);
    try {
      const image = new Image();
      image.src = await sealToDataUrl(seal, { scale: 2 });
      await image.decode();
      const pages = [];
      for (let number = 1; number <= pdfDoc.numPages; number++) {
        const page = await pdfDoc.getPage(number);
        const { width, height } = page.getViewport({ scale: 1 });
        pages.push({ width, height });
      }
      const group = createCrossPageSealPlacements(
        image, { width: image.naturalWidth, height: image.naturalHeight }, pages, seal.id,
      );
      setPlacements(prev => [...prev, ...group]);
      setCurrentPage(1);
      setSelectedPlacement(group[0].id);
    } catch (error) {
      console.error(error);
      setCrossPageSealError(true);
    } finally {
      setIsAddingCrossPageSeal(false);
    }
  };

  const buildSealedPdfBytes = useCallback(async () => {
    if (!baseFile) throw new Error(t("signerExtra.noPdfSave"));
    const sealDataMap = new Map<number, string>();
    for (const placement of placements) {
      if (placement.imageUrl || sealDataMap.has(placement.sealId)) continue;
      const seal = seals.find((s) => s.id === placement.sealId);
      if (seal) sealDataMap.set(placement.sealId, await sealToDataUrl(seal, { scale: 2 }));
    }
    return exportPdfWithSeals(baseFile, placements, sealDataMap);
  }, [baseFile, placements, seals, t]);

  const canWritePdf = baseFile !== null && (placements.length > 0 || hasSavedStamps);

  const downloadPdfBytes = (pdfBytes: Uint8Array, filename: string) => {
    const blob = new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // 保存PDF
  const handleSavePdf = useCallback(async () => {
    if (!activePdf?.file) {
      alert(t("signerExtra.noPdfSave"));
      return;
    }

    setIsSaving(true);
    try {
      const pdfBytes = await buildSealedPdfBytes();
      const originalName = activePdf.file.name.replace(/\.pdf$/i, "");
      const fileName = `${originalName}.pdf`;
      const newFile = new File([new Uint8Array(pdfBytes)], fileName, { type: "application/pdf" });

      // 更新数据库中的PDF文件
      await updatePdfFile(pdfId, newFile);

      setHasSavedStamps(placements.length > 0);

      downloadPdfBytes(pdfBytes, `saved-${fileName}`);
      alert(t("signerExtra.saved"));
    } catch (error) {
      console.error("保存PDF失败:", error);
      alert(t("signerExtra.saveFailed"));
    } finally {
      setIsSaving(false);
    }
  }, [activePdf, buildSealedPdfBytes, pdfId, placements.length, t]);

  // 导出PDF
  const handleExportPdf = useCallback(async () => {
    if (!activePdf || !canWritePdf) {
      alert(t("signerExtra.noExport"));
      return;
    }

    setIsExporting(true);
    try {
      const pdfBytes = await buildSealedPdfBytes();
      downloadPdfBytes(
        pdfBytes,
        `signed-${(activePdf.name || "document").replace(/\.pdf$/i, "")}.pdf`
      );
      alert(t("signerExtra.exportSuccess"));
    } catch (error) {
      console.error("PDF导出失败:", error);
      alert(t("signerExtra.exportFailed"));
    } finally {
      setIsExporting(false);
    }
  }, [activePdf, buildSealedPdfBytes, canWritePdf, t]);

  // 页面导航
  const handlePreviousPage = () => {
    setSelectedPlacement(null);
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const handleNextPage = () => {
    setSelectedPlacement(null);
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  const handleZoomIn = () => {
    setScale(prev => Math.min(prev * 1.2, 3.0));
  };

  const handleZoomOut = () => {
    setScale(prev => Math.max(prev / 1.2, 0.5));
  };

  const handleResetZoom = () => {
    setScale(1.0);
  };

  // 初始化未结束时不显示“文件不存在”。
  if (isLoading) {
    return <div className="p-6">{t("signerExtra.loadingPdf")}</div>;
  }

  if (!activePdf) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="text-red-600 mb-4">⚠️</div>
          <h2 className="text-xl font-semibold mb-2">{t("signerExtra.notFound")}</h2>
          <p className="text-muted-foreground mb-4">
            {t("signerExtra.notFoundId")} (ID: {idParam ?? "-"})
          </p>
          <button
            onClick={() => router.push("/pdf")}
            className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700"
          >
            {t("signerExtra.backList")}
          </button>
        </div>
      </div>
    );
  }

  // 渲染加载状态
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600 mx-auto mb-2"></div>
          <p className="text-muted-foreground">{t("common.loading")}</p>
        </div>
      </div>
    );
  }

  // 渲染错误状态
  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="text-red-600 mb-4">⚠️</div>
          <h2 className="text-xl font-semibold mb-2">{t("signerExtra.loadFailed")}</h2>
          <p className="text-muted-foreground mb-4">{t(error, error)}</p>
          <button
            onClick={() => router.push("/pdf")}
            className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700"
          >
            {t("signerExtra.backList")}
          </button>
        </div>
      </div>
    );
  }

  // 获取当前页面的印章
  const currentPagePlacements = placements.filter(p => p.pageIndex === currentPage - 1);
  const selectedCrossPageSeal = currentPagePlacements.find(p => p.id === selectedPlacement)?.crossPageSealId;

  return (
    <>
      <div className="flex h-screen overflow-hidden" inert={isSaving || isExporting}>
        {/* 左侧印章库 */}
        <aside className="w-80 border-r bg-muted/40 p-4 overflow-y-auto">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">{t("pdfSigner.sealPalette")}</h2>
            <button
              onClick={() => router.push("/pdf")}
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              {t("common.back")}
            </button>
          </div>

          <div className="space-y-3">
            {seals.map((seal) => (
              <div
                key={seal.id}
                id={`seal-${seal.id}`}
                className="space-y-2 rounded-lg border p-3"
              >
                <div className="text-sm font-medium">{seal.name}</div>
                <div className="text-xs text-muted-foreground">
                  {seal.config.width} × {seal.config.height}
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-2">
                  <button type="button" className="text-xs text-red-600 hover:underline disabled:opacity-50"
                    disabled={!baseFile || isAddingCrossPageSeal} onClick={() => handleSealClick(seal)}>
                    {t("signerExtra.addPage")}
                  </button>
                  {totalPages > 1 && (
                    <button type="button" className="text-xs text-red-600 hover:underline disabled:opacity-50"
                      disabled={isAddingCrossPageSeal} onClick={() => void handleCrossPageSeal(seal)}>
                      {t("crossPageSeal.add")}
                    </button>
                  )}
                </div>
              </div>
            ))}
            {isAddingCrossPageSeal && <p role="status" className="text-sm">{t("crossPageSeal.processing")}</p>}
            {crossPageSealError && <p role="alert" className="text-sm text-red-600">{t("crossPageSeal.failed")}</p>}

            {seals.length === 0 && (
              <div className="text-center text-sm text-muted-foreground py-8">
                <p>{t("seals.noSeals")}</p>
                <button
                  onClick={() => router.push("/seal-editor?id=new")}
                  className="mt-2 text-red-600 hover:text-red-500"
                >
                  {t("signerExtra.create")}
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* 中间PDF预览区域 */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {/* 工具栏 */}
          <div className="border-b px-4 py-3 flex items-center justify-between bg-white dark:bg-neutral-950">
            <div className="text-sm font-medium">{activePdf.name}</div>
            
            <div className="flex items-center gap-4">
              {/* 页面导航 */}
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePreviousPage}
                  disabled={currentPage <= 1}
                  className="px-3 py-1 text-sm border rounded hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {t("pdfSigner.previousPage")}
                </button>
                <span className="text-sm text-muted-foreground">
                  {currentPage} / {totalPages}
                </span>
                <button
                  onClick={handleNextPage}
                  disabled={currentPage >= totalPages}
                  className="px-3 py-1 text-sm border rounded hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {t("pdfSigner.nextPage")}
                </button>
              </div>

              {/* 缩放控制 */}
              <div className="flex items-center gap-2">
                <button
                  onClick={handleZoomOut}
                  className="px-3 py-1 text-sm border rounded hover:bg-muted"
                >
                  -
                </button>
                <span className="text-sm text-muted-foreground min-w-[60px] text-center">
                  {Math.round(scale * 100)}%
                </span>
                <button
                  onClick={handleZoomIn}
                  className="px-3 py-1 text-sm border rounded hover:bg-muted"
                >
                  +
                </button>
                <button
                  onClick={handleResetZoom}
                  className="px-3 py-1 text-sm border rounded hover:bg-muted"
                >
                  {t("signerExtra.reset")}
                </button>
              </div>

              {/* 保存和导出按钮 */}
              <div className="flex items-center gap-2">
                <button
                  onClick={handleSavePdf}
                  disabled={isSaving || isExporting || isAddingCrossPageSeal || !canWritePdf}
                  className="px-4 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSaving ? t("signerExtra.saving") : t("signerExtra.savePdf")}
                </button>
                <button
                  onClick={handleExportPdf}
                  disabled={isSaving || isExporting || isAddingCrossPageSeal || !canWritePdf}
                  className="px-4 py-2 bg-red-600 text-white text-sm rounded-md hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isExporting ? t("signerExtra.exporting") : t("pdfSigner.exportPdf")}
                </button>
              </div>
            </div>
          </div>

          {/* PDF画布区域 */}
          <div
            ref={containerRef}
            className="flex-1 relative overflow-auto bg-neutral-100 dark:bg-neutral-900 p-4"
          >
            <div className="flex justify-center">
              <div className="relative">
                <canvas
                  ref={canvasRef}
                  className="shadow-lg border border-neutral-200 dark:border-neutral-700"
                />
                
                {/* 印章放置层 */}
                <div
                  id="pdf-drop-zone"
                  className="absolute inset-0"
                  style={{
                    width: pageSize.width * scale,
                    height: pageSize.height * scale,
                  }}
                >
                  {currentPagePlacements.map((placement) => {
                    const seal = seals.find(s => s.id === placement.sealId);
                    if (!placement.imageUrl && !seal) return null;

                    return (
                      <DraggableSeal
                        key={placement.id}
                        seal={seal}
                        placement={placement}
                        isSelected={selectedPlacement === placement.id}
                        onSelect={setSelectedPlacement}
                        onPositionChange={handlePositionChange}
                        scale={scale}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </main>

        {/* 右侧控制面板 */}
        {selectedPlacement && (
          <aside className="w-64 border-l bg-muted/40 p-4 overflow-y-auto">
            <h3 className="text-sm font-semibold mb-4">{t("signerExtra.controls")}</h3>

            <div className="space-y-4">
              {selectedCrossPageSeal ? (
                <p className="text-xs text-muted-foreground">{t("crossPageSeal.description")}</p>
              ) : (
              <>
              <div>
                <label className="text-xs font-medium block mb-2">{t("signerExtra.rotate")}</label>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleRotate(selectedPlacement, -15)}
                    className="flex-1 rounded border px-3 py-2 text-xs hover:bg-muted"
                  >
                    ↶ -15°
                  </button>
                  <button
                    onClick={() => handleRotate(selectedPlacement, 15)}
                    className="flex-1 rounded border px-3 py-2 text-xs hover:bg-muted"
                  >
                    ↷ +15°
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium block mb-2">{t("signerExtra.scale")}</label>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleScale(selectedPlacement, 0.9)}
                    className="flex-1 rounded border px-3 py-2 text-xs hover:bg-muted"
                  >
                    {t("pdfSigner.zoomOut")}
                  </button>
                  <button
                    onClick={() => handleScale(selectedPlacement, 1.1)}
                    className="flex-1 rounded border px-3 py-2 text-xs hover:bg-muted"
                  >
                    {t("pdfSigner.zoomIn")}
                  </button>
                </div>
              </div>
              </>
              )}

              <button
                onClick={() => handleDelete(selectedPlacement)}
                className="w-full rounded-md bg-red-600 px-4 py-2 text-sm text-white hover:bg-red-500"
              >
                {t(selectedCrossPageSeal ? "crossPageSeal.remove" : "signerExtra.remove")}
              </button>
            </div>
          </aside>
        )}
      </div>
    </>
  );
}
