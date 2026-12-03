/**
 * PDF文件元数据接口
 */
export interface PdfFileMeta {
  id?: number;
  name: string;
  size: number;
  thumbnail: string;
  pageCount: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * PDF文档记录接口（包含文件数据）
 */
export interface PdfDocumentRecord extends PdfFileMeta {
  file: Blob;
}

/**
 * PDF上传进度接口
 */
export interface PdfUploadProgress {
  file: File;
  progress: number;
  status: 'uploading' | 'processing' | 'completed' | 'error';
  error?: string;
}

/**
 * PDF缩略图生成选项
 */
export interface ThumbnailOptions {
  width?: number;
  height?: number;
  quality?: number;
}

/**
 * PDF文件操作结果
 */
export interface PdfOperationResult {
  success: boolean;
  id?: number;
  error?: string;
  data?: unknown;
}

/**
 * PDF印章放置位置
 */
export interface PdfStampPlacement {
  id: string;
  sealId: number;
  pageIndex: number;
  position: { x: number; y: number };
  size: { width: number; height: number };
  rotation: number;
  opacity: number;
  imageUrl?: string;
  crossPageSealId?: string;
}
