"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useSealStore } from "@/store/useSealStore";
import { formatDateTime } from "@/utils/date";
import { useI18n } from "@/hooks/useI18n";
import {
  Search,
  Filter,
  Grid3X3,
  List,
  Plus,
  Edit3,
  Trash2,
  Circle
} from "lucide-react";
import { SealPreview } from "@/components/seal-preview/SealPreview";
import { getAllTemplates, sealTemplates } from "@/lib/seal-templates";

const QUICK_START_KEYS = [
  "companyWithCode",
  "contractWithCode",
  "invoiceTaxId",
  "nameSquare",
];

// 视图模式类型
type ViewMode = 'grid' | 'list';

// 排序选项类型
type SortOption = 'name' | 'date';

export default function SealListPage() {
  const router = useRouter();
  const { t, language } = useI18n();
  const [searchTerm, setSearchTerm] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [sortBy, setSortBy] = useState<SortOption>('date');

  // 从store获取状态和方法
  const {
    seals,
    isLoading,
    error,
    clearError,
    loadSeals,
    deleteSeal
  } = useSealStore();

  // 加载印章列表
  useEffect(() => {
    loadSeals().catch(console.error);
  }, [loadSeals]);

  // 处理删除
  const handleDelete = useCallback(async (id: number, name: string) => {
    if (confirm(`${t("seals.confirmDelete")} "${name}"`)) {
      try {
        await deleteSeal(id);
      } catch (error) {
        console.error("删除失败:", error);
      }
    }
  }, [deleteSeal, t]);

  // 处理编辑（悬停预取 + 稳定跳转）
  const handlePrefetchEditPage = useCallback((id?: number) => {
    if (!id) return;
    try {
      router.prefetch(`/seal-editor?id=${id}`);
    } catch {}
  }, [router]);

  // 过滤和排序印章列表
  const filteredAndSortedSeals = useMemo(() => {
    const filtered = seals.filter(seal =>
      seal.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    // 排序
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'name':
          return a.name.localeCompare(b.name);
        case 'date':
        default:
          return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      }
    });

    return filtered;
  }, [seals, searchTerm, sortBy]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800">
      <div className="container mx-auto px-6 py-8">
        {/* 页面头部 */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-2">
                {t("seals.title")}
              </h1>
              <p className="text-gray-600 dark:text-gray-400">
                {t("seals.description")}
              </p>
            </div>

            <Link
              href="/seal-editor?id=new"
              className="flex items-center gap-3 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white px-6 py-3 rounded-xl font-medium shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105"
            >
              <Plus className="h-5 w-5" />
              {t("seals.createNew")}
            </Link>
          </div>

          {/* 搜索和筛选栏 */}
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-200 dark:border-gray-700">
            <div className="flex items-center gap-4 flex-1">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  placeholder={t("seals.searchPlaceholder")}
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
                  <option value="date">{t("seals.sortByDate")}</option>
                  <option value="name">{t("seals.sortByName")}</option>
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

        {error && <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400">{error}<button className="ml-4 underline" onClick={clearError}>{t("common.close")}</button></div>}

        {/* 印章列表 */}
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <div className="flex items-center gap-3 text-gray-600 dark:text-gray-400">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-gray-300 border-t-red-600" />
              <span className="text-lg">{t("seals.loading")}</span>
            </div>
          </div>
        ) : filteredAndSortedSeals.length > 0 ? (
          <div className={
            viewMode === 'grid'
              ? "grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
              : "space-y-4"
          }>
            {filteredAndSortedSeals.map((seal) => (
              <div
                key={seal.id}
                className={`group bg-white dark:bg-gray-800 rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-200 dark:border-gray-700 hover:border-red-300 dark:hover:border-red-600 ${
                  viewMode === 'list' ? 'flex items-center gap-6 p-6' : 'p-6'
                }`}
              >
                {viewMode === 'grid' ? (
                  // 网格视图
                  <div className="flex flex-col h-full">
                    {/* 印章预览 */}
                    <div className="aspect-square overflow-hidden rounded-xl bg-gray-50 dark:bg-gray-700 flex items-center justify-center mb-4 [content-visibility:auto]">
                      {seal.previewUrl ? (
                        <img
                          src={seal.previewUrl}
                          alt={seal.name}
                          width={120}
                          height={120}
                          loading="lazy"
                          decoding="async"
                          className="h-[120px] w-[120px] object-contain rounded-lg pointer-events-none select-none"
                        />
                      ) : (
                        <SealPreview
                          seal={seal}
                          size={120}
                          className="rounded-lg"
                        />
                      )}
                    </div>

                    {/* 印章信息 */}
                    <div className="flex-1 flex flex-col">
                      <h3 className="font-semibold text-gray-900 dark:text-white mb-2 line-clamp-2" title={seal.name}>
                        {seal.name}
                      </h3>

                      <div className="space-y-1 mb-4 text-sm text-gray-600 dark:text-gray-400">
                        <div className="flex items-center justify-between">
                          <span>{seal.type}</span>
                          <span>{seal.config.width}×{seal.config.height}</span>
                        </div>
                        <div>{formatDateTime(seal.updatedAt, language)}</div>
                      </div>

                      {/* 操作按钮 */}
                      <div className="flex gap-2 mt-auto">
                        <Link
                          href={`/seal-editor?id=${seal.id}`}
                          onMouseEnter={() => handlePrefetchEditPage(seal.id)}
                          className="flex-1 inline-flex items-center justify-center gap-2 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white px-4 py-2 rounded-lg font-medium transition-all duration-200 transform hover:scale-105"
                        >
                          <Edit3 className="h-4 w-4" />
                          {t("seals.edit")}
                        </Link>
                        <button
                          onClick={() => handleDelete(seal.id!, seal.name)}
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
                    {/* 印章预览 */}
                    <div className="w-20 h-20 overflow-hidden rounded-lg bg-gray-50 dark:bg-gray-700 flex items-center justify-center flex-shrink-0">
                      {seal.previewUrl ? (
                        <img
                          src={seal.previewUrl}
                          alt={seal.name}
                          width={60}
                          height={60}
                          loading="lazy"
                          decoding="async"
                          className="h-[60px] w-[60px] object-contain rounded-lg pointer-events-none select-none"
                        />
                      ) : (
                        <SealPreview
                          seal={seal}
                          size={60}
                          className="rounded-lg"
                        />
                      )}
                    </div>

                    {/* 印章信息 */}
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-gray-900 dark:text-white mb-1 truncate" title={seal.name}>
                        {seal.name}
                      </h3>
                      <div className="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400 mb-2">
                        <span>{seal.type}</span>
                        <span>•</span>
                        <span>{seal.config.width}×{seal.config.height}</span>
                        <span>•</span>
                        <span>{formatDateTime(seal.updatedAt, language)}</span>
                      </div>
                    </div>

                    {/* 操作按钮 */}
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Link
                        href={`/seal-editor?id=${seal.id}`}
                        onMouseEnter={() => handlePrefetchEditPage(seal.id)}
                        className="inline-flex items-center gap-2 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white px-4 py-2 rounded-lg font-medium transition-all duration-200"
                      >
                        <Edit3 className="h-4 w-4" />
                        {t("seals.edit")}
                      </Link>
                      <button
                        onClick={() => handleDelete(seal.id!, seal.name)}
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
          <div className="text-center py-16">
            <div className="mx-auto max-w-3xl">
              <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                <Circle className="h-12 w-12 text-gray-400" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                {searchTerm ? t("seals.noMatch") : t("seals.noSeals")}
              </h3>
              <p className="text-gray-600 dark:text-gray-400 mb-6">
                {searchTerm
                  ? t("seals.noMatchDescription")
                  : t("seals.noSealsDescription")
                }
              </p>
              {!searchTerm && (
                <div className="space-y-8">
                  <Link
                    href="/seal-editor?id=new"
                    className="inline-flex items-center gap-2 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white px-6 py-3 rounded-xl font-medium shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105"
                  >
                    <Plus className="h-5 w-5" />
                    {t("seals.createFirstSeal")}
                  </Link>

                  <div className="mx-auto max-w-3xl pt-4 text-left">
                    <div className="mb-3 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                      <span className="font-medium">
                        {t("seals.quickStartTitle")}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {(language === "ja" || language === "ko"
                        ? getAllTemplates(language).slice(0, 4)
                        : QUICK_START_KEYS.map((key) =>
                            sealTemplates.find((item) => item.nameKey === key),
                          ).filter((item): item is (typeof sealTemplates)[number] =>
                            Boolean(item),
                          )
                      ).map((tpl) => {
                        const label = tpl.nameKey
                          ? t(`templates.${tpl.nameKey}`)
                          : tpl.name;
                        return (
                          <Link
                            key={tpl.id}
                            href={`/seal-editor?template=${tpl.id}`}
                            className="flex flex-col items-center rounded-xl border border-gray-200 bg-white p-3 text-center transition-all hover:border-red-400 hover:shadow-md dark:border-gray-700 dark:bg-gray-800"
                          >
                            <div className="mb-2 flex h-20 w-20 items-center justify-center">
                              <SealPreview seal={tpl} size={74} />
                            </div>
                            <span className="text-xs font-medium text-gray-800 dark:text-gray-200">
                              {label}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 使用提示 */}
        <div className="mt-12 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-2xl p-6 border border-blue-200 dark:border-blue-800">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2 text-blue-900 dark:text-blue-100">
            💡 {t("seals.tipsTitle")}
          </h3>
          <div className="grid md:grid-cols-2 gap-4 text-sm text-blue-800 dark:text-blue-200">
            <div className="space-y-2">
              <p>• {t("seals.tip1")}</p>
              <p>• {t("seals.tip2")}</p>
            </div>
            <div className="space-y-2">
              <p>• {t("seals.tip3")}</p>
              <p>• {t("seals.tip4")}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
