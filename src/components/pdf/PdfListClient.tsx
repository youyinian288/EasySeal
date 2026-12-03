"use client";

import { useI18n } from "@/hooks/useI18n";
import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { usePdfStore } from "@/store/usePdfStore";
import { formatFileSize } from "@/lib/pdf-storage";
import { formatDateTime } from "@/utils/date";
import {
  Upload,
  FileText,
  Trash2,
  Edit3,
  AlertCircle,
  CheckCircle,
  X,
  Search,
  Filter,
  Grid3X3,
  List,
  Plus
} from "lucide-react";

// 视图模式类型
type ViewMode = 'grid' | 'list';

// 排序选项类型
type SortOption = 'name' | 'date' | 'size';

export function PdfListClient() {
  const { t, language } = useI18n();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [sortBy, setSortBy] = useState<SortOption>('date');
  const [showUploadArea, setShowUploadArea] = useState(false);

  // 从store获取状态和方法
  const {
    pdfs,
    isLoading,
    error,
    uploadProgress,
    loadPdfs,
    addPdf,
    deletePdf,
    clearError,
    removeUploadProgress
  } = usePdfStore();

  // 加载PDF列表
  useEffect(() => {
    loadPdfs().catch(console.error);
  }, [loadPdfs]);

  // 处理文件选择
  const handleFileSelect = useCallback(async (
    files: FileList | null,
    enterWorkspace = false,
  ) => {
    if (!files || files.length === 0) return;

    const file = files[0];

    // 验证文件类型
    if (file.type !== "application/pdf") {
      alert(t("pdfExtra.choosePdf"));
      return;
    }

    // 验证文件大小（50MB限制）
    if (file.size > 50 * 1024 * 1024) {
      alert(t("pdfExtra.sizeLimit"));
      return;
    }

    try {
      const id = await addPdf(file);
      setShowUploadArea(false);

      // 主按钮的路径：选好文件就直接进入盖章工作台。
      if (enterWorkspace) {
        router.push(`/pdf-signer?id=${id}`);
      }
    } catch (error) {
      console.error("上传 PDF 失败:", error);
    }

    // 清空文件输入
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, [addPdf, router, t]);

  // 处理拖拽上传
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setShowUploadArea(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setShowUploadArea(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setShowUploadArea(false);

    const files = e.dataTransfer.files;
    handleFileSelect(files);
  }, [handleFileSelect]);

  // 处理删除
  const handleDelete = useCallback(async (id: number, name: string) => {
    if (confirm(`${t("pdfExtra.deleteConfirm")} ${name}`)) {
      try {
        await deletePdf(id);
      } catch (error) {
        console.error("删除失败:", error);
      }
    }
  }, [deletePdf, t]);

  // 处理签名（悬停预取 + 稳定跳转）
  const handlePrefetchSignPage = useCallback((id?: number) => {
    if (!id) return;
    try {
      router.prefetch(`/pdf-signer?id=${id}`);
    } catch {}
  }, [router]);

  // 过滤和排序PDF列表
  const filteredAndSortedPdfs = useMemo(() => {
    const filtered = pdfs.filter(pdf =>
      pdf.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    // 排序
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'name':
          return a.name.localeCompare(b.name);
        case 'size':
          return b.size - a.size;
        case 'date':
        default:
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    });

    return filtered;
  }, [pdfs, searchTerm, sortBy]);

  return (
    <div
      className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800"
      onDragOver={handleDragOver}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* 拖拽上传覆盖层 */}
      {showUploadArea && (
        <div className="fixed inset-0 z-50 bg-blue-500/20 backdrop-blur-sm flex items-center justify-center">
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-8 shadow-2xl border-2 border-dashed border-blue-500">
            <div className="text-center">
              <Upload className="h-16 w-16 text-blue-500 mx-auto mb-4" />
              <h3 className="text-xl font-semibold mb-2">{t("pdfExtra.drop")}</h3>
              <p className="text-gray-600 dark:text-gray-400">{t("pdfExtra.release")}</p>
            </div>
          </div>
        </div>
      )}

      <div className="container mx-auto px-6 py-8">
        {/* 页面头部 */}
        <div className="mb-8">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-2">
                {t("pdfs.title")}
              </h1>
              <p className="text-gray-600 dark:text-gray-400">
                {t("pdfExtra.listDescription")}
              </p>
            </div>

            <div className="flex flex-col items-end gap-2">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-3 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white px-6 py-3 rounded-xl font-medium shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105"
              >
                <Plus className="h-5 w-5" />
                {t("pdfs.uploadPdf")}
              </button>
              <a
                href="/examples/stamped-pdf.pdf"
                className="inline-flex items-center gap-2 text-sm font-medium text-red-700 underline underline-offset-4 dark:text-red-300"
              >
                {/* The static export serves the prepared thumbnail directly. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/examples/stamped-pdf.png" alt="" width={735} height={467}
                  className="h-auto w-14 rounded border" />
                {t("crossPageSeal.sample")}
              </a>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => handleFileSelect(e.target.files, true)}
            />
          </div>

          {/* 搜索和筛选栏 */}
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-200 dark:border-gray-700">
            <div className="flex items-center gap-4 flex-1">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  placeholder={t("pdfs.searchPlaceholder")}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-red-500 focus:border-transparent"
                />
              </div>

              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-gray-400" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-red-500 focus:border-transparent"
                >
                  <option value="date">{t("pdfs.sortByDate")}</option>
                  <option value="name">{t("pdfs.sortByName")}</option>
                  <option value="size">{t("pdfs.sortBySize")}</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 rounded-lg transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400'
                    : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
                }`}
              >
                <Grid3X3 className="h-4 w-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-2 rounded-lg transition-colors ${
                  viewMode === 'list'
                    ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400'
                    : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
                }`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* 错误提示 */}
        {error && (
          <div className="mb-6 flex items-center gap-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-4 text-red-700 dark:text-red-400">
            <AlertCircle className="h-5 w-5 flex-shrink-0" />
            <span className="flex-1">{error}</span>
            <button
              onClick={clearError}
              className="text-red-500 hover:text-red-700 dark:hover:text-red-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* 上传进度 */}
        {uploadProgress.length > 0 && (
          <div className="mb-6 space-y-3">
            {uploadProgress.map((progress, index) => (
              <div key={index} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 shadow-sm">
                <div className="flex items-center gap-3 mb-3">
                  <div className="flex items-center gap-2 flex-1">
                    <FileText className="h-5 w-5 text-blue-600" />
                    <span className="font-medium text-gray-900 dark:text-white">
                      {progress.file.name}
                    </span>
                    {progress.status === 'completed' && (
                      <CheckCircle className="h-4 w-4 text-green-600" />
                    )}
                    {progress.status === 'error' && (
                      <AlertCircle className="h-4 w-4 text-red-600" />
                    )}
                  </div>
                  {(progress.status === 'completed' || progress.status === 'error') && (
                    <button
                      onClick={() => removeUploadProgress(progress.file)}
                      className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                    <div
                      className="bg-gradient-to-r from-blue-500 to-blue-600 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${progress.progress}%` }}
                    />
                  </div>
                  <span className="text-sm text-gray-600 dark:text-gray-400 min-w-fit">
                    {progress.status === 'uploading' && t("pdfExtra.uploading")}
                    {progress.status === 'processing' && t("pdfExtra.processing")}
                    {progress.status === 'completed' && t("pdfExtra.done")}
                    {progress.status === 'error' && t("pdfExtra.failed")}
                  </span>
                </div>

                {progress.error && (
                  <p className="text-sm text-red-600 dark:text-red-400 mt-2">{progress.error}</p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* PDF 列表 */}
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <div className="flex items-center gap-3 text-gray-600 dark:text-gray-400">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-gray-300 border-t-red-600" />
              <span className="text-lg">{t("common.loading")}</span>
            </div>
          </div>
        ) : filteredAndSortedPdfs.length > 0 ? (
          <div className={
            viewMode === 'grid'
              ? "grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
              : "space-y-4"
          }>
            {filteredAndSortedPdfs.map((pdf) => (
              <div
                key={pdf.id}
                className={`group bg-white dark:bg-gray-800 rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-200 dark:border-gray-700 hover:border-red-300 dark:hover:border-red-600 ${
                  viewMode === 'list' ? 'flex items-center gap-6 p-6' : 'p-6'
                }`}
              >
                {viewMode === 'grid' ? (
                  // 网格视图
                  <div className="flex flex-col h-full">
                    {/* 缩略图 */}
                    <div className="aspect-[3/4] overflow-hidden rounded-xl bg-gray-50 dark:bg-gray-700 flex items-center justify-center mb-4 [content-visibility:auto]">
                      {pdf.thumbnail ? (
                        <img
                          src={pdf.thumbnail}
                          alt={pdf.name}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-contain pointer-events-none select-none"
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            target.style.display = 'none';
                            const parent = target.parentElement;
                            if (parent) {
                              parent.innerHTML = `
                                <div class="flex flex-col items-center justify-center h-full text-gray-400">
                                  <FileText class="h-12 w-12 mb-3" />
                                  <span class="text-sm font-medium">PDF</span>
                                </div>
                              `;
                            }
                          }}
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center h-full text-gray-400">
                          <FileText className="h-12 w-12 mb-3" />
                          <span className="text-sm font-medium">PDF</span>
                        </div>
                      )}
                    </div>

                    {/* 文件信息 */}
                    <div className="flex-1 flex flex-col">
                      <h3 className="font-semibold text-gray-900 dark:text-white mb-2 line-clamp-2" title={pdf.name}>
                        {pdf.name}
                      </h3>

                      <div className="space-y-1 mb-4 text-sm text-gray-600 dark:text-gray-400">
                        <div className="flex items-center justify-between">
                          <span>{formatFileSize(pdf.size)}</span>
                          <span>{pdf.pageCount} {t("pdfs.pages")}</span>
                        </div>
                        <div>{formatDateTime(pdf.createdAt, language)}</div>
                      </div>

                      {/* 操作按钮 */}
                      <div className="flex gap-2 mt-auto">
                        <Link
                          href={`/pdf-signer?id=${pdf.id}`}
                          onMouseEnter={() => handlePrefetchSignPage(pdf.id)}
                          className="flex-1 inline-flex items-center justify-center gap-2 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white px-4 py-2 rounded-lg font-medium transition-all duration-200 transform hover:scale-105"
                        >
                          <Edit3 className="h-4 w-4" />
                          {t("pdfs.sign")}
                        </Link>
                        <button
                          onClick={() => handleDelete(pdf.id!, pdf.name)}
                          className="flex items-center justify-center px-3 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  // 列表视图
                  <>
                    {/* 缩略图 */}
                    <div className="w-20 h-24 overflow-hidden rounded-lg bg-gray-50 dark:bg-gray-700 flex items-center justify-center flex-shrink-0">
                      {pdf.thumbnail ? (
                        <img
                          src={pdf.thumbnail}
                          alt={pdf.name}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-contain pointer-events-none select-none"
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            target.style.display = 'none';
                            const parent = target.parentElement;
                            if (parent) {
                              parent.innerHTML = `
                                <div class="flex flex-col items-center justify-center h-full text-gray-400">
                                  <FileText class="h-6 w-6 mb-1" />
                                  <span class="text-xs">PDF</span>
                                </div>
                              `;
                            }
                          }}
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center h-full text-gray-400">
                          <FileText className="h-6 w-6 mb-1" />
                          <span className="text-xs">PDF</span>
                        </div>
                      )}
                    </div>

                    {/* 文件信息 */}
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-gray-900 dark:text-white mb-1 truncate" title={pdf.name}>
                        {pdf.name}
                      </h3>
                      <div className="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400 mb-2">
                        <span>{formatFileSize(pdf.size)}</span>
                        <span>•</span>
                        <span>{pdf.pageCount} {t("pdfs.pages")}</span>
                        <span>•</span>
                        <span>{formatDateTime(pdf.createdAt, language)}</span>
                      </div>
                    </div>

                    {/* 操作按钮 */}
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Link
                        href={`/pdf-signer?id=${pdf.id}`}
                        onMouseEnter={() => handlePrefetchSignPage(pdf.id)}
                        className="inline-flex items-center gap-2 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white px-4 py-2 rounded-lg font-medium transition-all duration-200"
                      >
                        <Edit3 className="h-4 w-4" />
                        {t("pdfs.sign")}
                      </Link>
                      <button
                        onClick={() => handleDelete(pdf.id!, pdf.name)}
                        className="flex items-center justify-center p-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-20">
            <div className="mx-auto max-w-md">
              <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                <FileText className="h-12 w-12 text-gray-400" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                {searchTerm ? t("pdfExtra.noMatch") : t("pdfs.noPdfs")}
              </h3>
              <p className="text-gray-600 dark:text-gray-400 mb-6">
                {searchTerm
                  ? t("pdfExtra.changeSearch")
                  : t("pdfs.noPdfsDescription")
                }
              </p>
              {!searchTerm && (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white px-6 py-3 rounded-xl font-medium shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105"
                >
                  <Plus className="h-5 w-5" />
                  {t("pdfExtra.firstUpload")}
                </button>
              )}
            </div>
          </div>
        )}

        {/* 使用提示 */}
        <div className="mt-12 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-2xl p-6 border border-blue-200 dark:border-blue-800">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2 text-blue-900 dark:text-blue-100">
            💡 {t("pdfExtra.help")}
          </h3>
          <div className="grid md:grid-cols-2 gap-4 text-sm text-blue-800 dark:text-blue-200">
            <div className="space-y-2">
              <p>• {t("pdfExtra.dropTip")}</p>
              <p>• {t("pdfExtra.localTip")}</p>
            </div>
            <div className="space-y-2">
              <p>• {t("pdfExtra.limitTip")}</p>
              <p>• {t("pdfExtra.clearTip")}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
