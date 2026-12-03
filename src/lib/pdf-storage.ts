import { db } from "./db";
import type { PdfFileMeta, ThumbnailOptions, PdfOperationResult, PdfDocumentRecord } from "@/types/pdf";

/**
 * 单次解析PDF以同时提取缩略图和页数，并在完成后释放PDF.js文档资源
 */
async function extractPdfThumbnailAndPageCount(
  file: Blob,
  options: ThumbnailOptions = {}
): Promise<{ thumbnail: string; pageCount: number }> {
  const { width = 200, height = 200, quality = 0.8 } = options;

  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.js";

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  try {
    const pageCount = pdf.numPages;
    let thumbnail = '';
    try {
      const page = await pdf.getPage(1);
      const viewport = page.getViewport({ scale: 1 });
      const scale = Math.min(width / viewport.width, height / viewport.height);
      const scaledViewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      if (!context) {
        throw new Error('无法创建Canvas上下文');
      }

      canvas.width = scaledViewport.width;
      canvas.height = scaledViewport.height;

      await page.render({
        canvasContext: context,
        viewport: scaledViewport,
      }).promise;

      thumbnail = canvas.toDataURL('image/jpeg', quality);
    } catch (renderError) {
      console.error('生成PDF缩略图失败:', renderError);
      thumbnail = createDefaultThumbnail(width, height);
    }

    return { thumbnail, pageCount };
  } finally {
    await pdf.destroy();
  }
}

/**
 * 生成PDF缩略图
 */
export async function generatePdfThumbnail(
  file: File,
  options: ThumbnailOptions = {}
): Promise<string> {
  const { width = 200, height = 200 } = options;
  try {
    const { thumbnail } = await extractPdfThumbnailAndPageCount(file, options);
    return thumbnail;
  } catch (error) {
    console.error('生成PDF缩略图失败:', error);
    return createDefaultThumbnail(width, height);
  }
}

/**
 * 创建默认缩略图
 */
function createDefaultThumbnail(width: number, height: number): string {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return '';
  }
  
  canvas.width = width;
  canvas.height = height;
  
  // 绘制背景
  ctx.fillStyle = '#f3f4f6';
  ctx.fillRect(0, 0, width, height);
  
  // 绘制边框
  ctx.strokeStyle = '#d1d5db';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, width - 2, height - 2);
  
  // 绘制PDF图标
  ctx.fillStyle = '#6b7280';
  ctx.font = `${Math.min(width, height) * 0.2}px Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PDF', width / 2, height / 2);
  
  return canvas.toDataURL('image/png');
}

/**
 * 获取PDF页面数量
 */
export async function getPdfPageCount(file: File): Promise<number> {
  try {
    const pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.js";
    
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;
    try {
      return pdf.numPages;
    } finally {
      await pdf.destroy();
    }
  } catch (error) {
    console.error('获取PDF页面数量失败:', error);
    throw new Error('无法读取 PDF，请检查文件是否有效');
  }
}

/**
 * 处理文件名冲突
 */
export function resolveFileNameConflict(fileName: string, existingNames: string[]): string {
  if (!existingNames.includes(fileName)) {
    return fileName;
  }
  
  const nameWithoutExt = fileName.replace(/\.pdf$/i, '');
  let counter = 1;
  let newName = `${nameWithoutExt} (${counter}).pdf`;
  
  while (existingNames.includes(newName)) {
    counter++;
    newName = `${nameWithoutExt} (${counter}).pdf`;
  }
  
  return newName;
}

/**
 * 保存PDF文件
 */
export async function savePdfFile(record: PdfDocumentRecord): Promise<number> {
  const id = await db.pdfs.put(record);
  return id;
}

/**
 * 获取PDF文件
 */
export async function getPdfFile(id: number): Promise<PdfDocumentRecord | undefined> {
  return db.pdfs.get(id);
}

/**
 * 更新PDF文件
 */
export async function updatePdfFile(id: number, file: File): Promise<void> {
  const existingRecord = await db.pdfs.get(id);
  if (!existingRecord) {
    throw new Error('PDF文件不存在');
  }

  // 单次解析生成新的缩略图和页数
  const { thumbnail, pageCount } = await extractPdfThumbnailAndPageCount(file);

  // 更新记录（直接保存File/Blob引用，避免再次调用file.arrayBuffer()复制整个文件内存）
  const updatedRecord: PdfDocumentRecord = {
    ...existingRecord,
    file,
    thumbnail,
    pageCount,
    size: file.size,
    updatedAt: new Date().toISOString(),
  };

  await db.pdfs.put(updatedRecord);
}

/**
 * 删除PDF文件
 */
export async function deletePdfFile(id: number): Promise<void> {
  await db.pdfs.delete(id);
}

/**
 * 列出所有PDF文件
 */
export async function listPdfFiles(): Promise<PdfFileMeta[]> {
  const records = await db.pdfs.orderBy("createdAt").reverse().toArray();
  return records.map(({ file, ...meta }) => {
    void file;
    return meta;
  });
}

/**
 * 保存PDF文件并生成缩略图
 */
export async function savePdfWithThumbnail(
  file: File,
  existingNames: string[] = []
): Promise<PdfOperationResult> {
  try {
    // 检查文件类型
    if (file.type !== 'application/pdf') {
      return {
        success: false,
        error: '请选择PDF文件'
      };
    }
    
    // 检查文件大小（50MB限制）
    const maxSize = 50 * 1024 * 1024; // 50MB
    if (file.size > maxSize) {
      return {
        success: false,
        error: '文件大小不能超过50MB'
      };
    }
    
    // 处理文件名冲突
    const resolvedName = resolveFileNameConflict(file.name, existingNames);

    // 单次解析同时提取缩略图和页面数量
    let thumbnail: string;
    let pageCount: number;
    try {
      const extracted = await extractPdfThumbnailAndPageCount(file);
      thumbnail = extracted.thumbnail;
      pageCount = extracted.pageCount;
    } catch (error) {
      console.error('获取PDF页面数量失败:', error);
      throw new Error('无法读取 PDF，请检查文件是否有效');
    }

    // 创建记录（File本身即Blob子类，直接存储可避免将最大50MB的ArrayBuffer再次读入内存）
    const now = new Date().toISOString();
    const record: PdfDocumentRecord = {
      name: resolvedName,
      size: file.size,
      file,
      thumbnail,
      pageCount,
      createdAt: now,
      updatedAt: now,
    };
    
    const id = await savePdfFile(record);
    
    return {
      success: true,
      id,
      data: {
        id,
        name: record.name,
        size: record.size,
        thumbnail: record.thumbnail,
        pageCount: record.pageCount,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt
      }
    };
  } catch (error) {
    console.error('保存PDF文件失败:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : '保存PDF文件失败'
    };
  }
}

/**
 * 格式化文件大小
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
