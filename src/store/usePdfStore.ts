import { create } from "zustand";
import type { PdfFileMeta, PdfDocumentRecord, PdfUploadProgress } from "@/types/pdf";
import {
  listPdfFiles,
  savePdfWithThumbnail,
  getPdfFile,
  deletePdfFile,
} from "@/lib/pdf-storage";

interface PdfState {
  // 数据状态
  pdfs: PdfFileMeta[];
  activePdf: (PdfDocumentRecord & { file: File }) | null;
  isLoading: boolean;
  error: string | null;
  
  // 上传状态
  uploadProgress: PdfUploadProgress[];
  
  // 操作方法
  loadPdfs: () => Promise<void>;
  addPdf: (file: File) => Promise<number>;
  deletePdf: (id: number) => Promise<void>;
  setActivePdfById: (id: number) => Promise<void>;
  refreshActivePdf: () => Promise<void>;
  clearActivePdf: () => void;
  clearError: () => void;
  
  // 上传管理
  addUploadProgress: (file: File) => void;
  updateUploadProgress: (file: File, progress: Partial<PdfUploadProgress>) => void;
  removeUploadProgress: (file: File) => void;
  clearUploadProgress: () => void;
}

export const usePdfStore = create<PdfState>((set, get) => ({
  // 初始状态
  pdfs: [],
  activePdf: null,
  isLoading: false,
  error: null,
  uploadProgress: [],

  // 加载PDF列表
  loadPdfs: async () => {
    set({ isLoading: true, error: null });
    try {
      const pdfs = await listPdfFiles();
      set({ pdfs, isLoading: false });
    } catch (error) {
      console.error('加载PDF列表失败:', error);
      set({ 
        error: error instanceof Error ? error.message : '加载PDF列表失败',
        isLoading: false 
      });
    }
  },

  // 添加PDF文件
  addPdf: async (file: File) => {
    const existingNames = get().pdfs.map(pdf => pdf.name);
    
    // 添加上传进度
    get().addUploadProgress(file);
    
    try {
      const result = await savePdfWithThumbnail(file, existingNames);
      
      if (!result.success) {
        throw new Error(result.error || '保存PDF文件失败');
      }
      
      // 更新上传进度为完成
      get().updateUploadProgress(file, {
        progress: 100,
        status: 'completed'
      });
      
      // 从数据库获取完整的记录并更新状态
      const record = await getPdfFile(result.id!);
      if (!record) {
        throw new Error('保存PDF文件失败');
      }
      
      // 更新PDF列表
      set((state) => ({
        pdfs: [record, ...state.pdfs],
      }));
      
      // 延迟移除上传进度
      setTimeout(() => {
        get().removeUploadProgress(file);
      }, 1000);
      
      return result.id!;
    } catch (error) {
      console.error('添加PDF失败:', error);
      
      // 更新上传进度为错误
      get().updateUploadProgress(file, {
        status: 'error',
        error: error instanceof Error ? error.message : '添加PDF失败'
      });
      
      set({ 
        error: error instanceof Error ? error.message : '添加PDF失败'
      });
      
      // 延迟移除上传进度
      setTimeout(() => {
        get().removeUploadProgress(file);
      }, 3000);
      
      throw error;
    }
  },

  // 删除PDF文件
  deletePdf: async (id: number) => {
    try {
      await deletePdfFile(id);
      set((state) => ({
        pdfs: state.pdfs.filter((item) => item.id !== id),
        activePdf: state.activePdf?.id === id ? null : state.activePdf,
      }));
    } catch (error) {
      console.error('删除PDF失败:', error);
      set({ 
        error: error instanceof Error ? error.message : '删除PDF失败'
      });
      throw error;
    }
  },

  // 设置当前活动的PDF
  setActivePdfById: async (id: number) => {
    try {
      console.log("开始加载PDF记录，ID:", id);
      const record = await getPdfFile(id);
      if (!record) {
        console.log("未找到PDF记录");
        set({ activePdf: null });
        return;
      }
      
      console.log("找到PDF记录:", record.name);
      
      // 确保我们有一个有效的File对象
      let file: File;
      if (record.file instanceof File) {
        file = record.file;
      } else {
        // 如果record.file是Blob，直接用Blob构造File，避免await record.file.arrayBuffer()产生整块内存拷贝
        file = new File([record.file], record.name, {
          type: "application/pdf",
          lastModified: Date.now(),
        });
      }
      
      console.log("设置活动PDF");
      set({
        activePdf: {
          ...record,
          file,
        },
      });
      console.log("活动PDF设置完成");
    } catch (error) {
      console.error('设置活动PDF失败:', error);
      set({ 
        error: error instanceof Error ? error.message : '设置活动PDF失败',
        activePdf: null
      });
      throw error;
    }
  },

  // 刷新当前活动的PDF
  refreshActivePdf: async () => {
    const activePdf = get().activePdf;
    if (activePdf?.id !== undefined) {
      await get().setActivePdfById(activePdf.id);
    }
  },

  // 清除当前活动的PDF
  clearActivePdf: () => set({ activePdf: null }),

  // 清除错误信息
  clearError: () => set({ error: null }),

  // 添加上传进度
  addUploadProgress: (file: File) => {
    set((state) => ({
      uploadProgress: [
        ...state.uploadProgress,
        {
          file,
          progress: 0,
          status: 'uploading'
        }
      ]
    }));
  },

  // 更新上传进度
  updateUploadProgress: (file: File, progress: Partial<PdfUploadProgress>) => {
    set((state) => ({
      uploadProgress: state.uploadProgress.map(item =>
        item.file === file ? { ...item, ...progress } : item
      )
    }));
  },

  // 移除上传进度
  removeUploadProgress: (file: File) => {
    set((state) => ({
      uploadProgress: state.uploadProgress.filter(item => item.file !== file)
    }));
  },

  // 清除所有上传进度
  clearUploadProgress: () => set({ uploadProgress: [] }),
}));
