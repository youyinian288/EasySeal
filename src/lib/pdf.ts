import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFRawStream,
  PDFRef,
  PDFStream,
  decodeFromBase64DataUri,
  degrees,
  drawImage,
  encodeToBase64,
  type PDFImage,
  type PDFObject,
} from "pdf-lib";
import type { PdfStampPlacement } from "@/types";

const stampPlacementKey = PDFName.of("EasySealPlacementV1");
const stampImageKey = PDFName.of("EasySealPng");
const pngPrefix = "data:image/png;base64,";
const noRotation = degrees(0);

function readStampPlacement(metadata: PDFHexString): PdfStampPlacement | undefined {
  try {
    const placement: PdfStampPlacement = JSON.parse(metadata.decodeText());
    if (
      typeof placement.id === "string" && placement.id.length > 0 &&
      Number.isSafeInteger(placement.sealId) &&
      Number.isFinite(placement.position.x) && Number.isFinite(placement.position.y) &&
      Number.isFinite(placement.size.width) && placement.size.width > 0 &&
      Number.isFinite(placement.size.height) && placement.size.height > 0 &&
      Number.isFinite(placement.rotation) &&
      Number.isFinite(placement.opacity) && placement.opacity >= 0 && placement.opacity <= 1
    ) {
      const { id, sealId, position: { x, y }, size: { width, height }, rotation, opacity } = placement;
      return {
        id, sealId, pageIndex: 0, position: { x, y }, size: { width, height }, rotation, opacity,
        ...(typeof placement.crossPageSealId === "string" && placement.crossPageSealId
          ? { crossPageSealId: placement.crossPageSealId }
          : {}),
      };
    }
  } catch {
    // Leave annotations with unreadable metadata in the PDF.
  }
}

export function createCrossPageSealPlacements(
  image: CanvasImageSource,
  source: { width: number; height: number },
  pages: readonly { width: number; height: number }[],
  sealId: number,
): PdfStampPlacement[] {
  if (pages.length < 2) throw new Error("A cross-page seal requires at least two pages");

  const groupId = crypto.randomUUID();
  const strips = pages.map((page, index) => {
    const start = index * source.width / pages.length;
    const end = (index + 1) * source.width / pages.length;
    const x = source.width >= pages.length ? Math.floor(start) : start;
    const width = (source.width >= pages.length ? Math.floor(end) : end) - x;
    return { page, x, width };
  });
  // Use the same physical scale and vertical offset even on mixed-size pages.
  const pageHeight = pages.reduce((height, page) => Math.min(height, page.height), Infinity);
  const scale = strips.reduce(
    (scale, { page, width }) => Math.min(scale, page.width / width),
    Math.min(120 / source.width, pageHeight / source.height),
  );
  const height = source.height * scale;
  const y = (pageHeight - height) / 2;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Cannot create a cross-page seal canvas");

  return strips.map(({ page, x, width }, pageIndex) => {
    canvas.width = Math.ceil(width);
    canvas.height = source.height;
    context.drawImage(image, x, 0, width, source.height, 0, 0, canvas.width, canvas.height);
    const displayWidth = width * scale;
    return {
      id: crypto.randomUUID(),
      crossPageSealId: groupId,
      sealId,
      pageIndex,
      position: { x: page.width - displayWidth, y },
      size: { width: displayWidth, height },
      rotation: 0,
      opacity: 1,
      imageUrl: canvas.toDataURL("image/png"),
    };
  });
}

// Collect indirect objects used by an annotation or by the rest of the PDF.
function collectReferences(doc: PDFDocument, roots: (PDFObject | undefined)[]): Set<PDFRef> {
  const refs = new Set<PDFRef>();
  const pending = [...roots];
  while (pending.length) {
    const object = pending.pop();
    if (object instanceof PDFRef) {
      if (refs.has(object)) continue;
      refs.add(object);
      pending.push(doc.context.lookup(object));
    } else if (object instanceof PDFDict) {
      for (const [, value] of object.entries()) pending.push(value);
    } else if (object instanceof PDFArray) {
      for (const value of object.asArray()) pending.push(value);
    } else if (object instanceof PDFStream) {
      pending.push(object.dict);
    }
  }
  return refs;
}

export async function openPdfForEditing(
  file: Blob
): Promise<{ baseFile: Blob; placements: PdfStampPlacement[] }> {
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
  } catch {
    // PDF.js can still preview some files that pdf-lib cannot rewrite.
    return { baseFile: file, placements: [] };
  }

  const placements: PdfStampPlacement[] = [];
  const removed: PDFRef[] = [];
  const imageCache = new Map<PDFRawStream, string>();
  const ids = new Set<string>();
  doc.getPages().forEach((page, pageIndex) => {
    const annotations = doc.context.lookup(page.node.get(PDFName.Annots));
    if (!(annotations instanceof PDFArray)) return;

    // Iterate over a snapshot so removing annotations preserves document order.
    annotations.asArray().forEach((ref) => {
      if (!(ref instanceof PDFRef)) return;
      const annotation = doc.context.lookup(ref);
      if (!(annotation instanceof PDFDict) || annotation.get(PDFName.of("Subtype")) !== PDFName.of("Stamp")) return;

      const metadata = annotation.get(stampPlacementKey);
      const image = doc.context.lookup(annotation.get(stampImageKey));
      if (!(metadata instanceof PDFHexString) || !(image instanceof PDFRawStream)) return;
      const placement = readStampPlacement(metadata);
      if (!placement) return;

      let imageUrl = imageCache.get(image);
      if (!imageUrl) {
        const bytes = image.getContents();
        if (bytes.length < 8 || ![137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)) return;
        imageUrl = pngPrefix + encodeToBase64(bytes);
        imageCache.set(image, imageUrl);
      }
      if (ids.has(placement.id)) placement.id = crypto.randomUUID();
      ids.add(placement.id);
      placements.push({ ...placement, pageIndex, imageUrl });
      const index = annotations.indexOf(ref);
      if (index !== undefined) annotations.remove(index);
      removed.push(ref);
    });
  });

  if (!removed.length) return { baseFile: file, placements };

  // Remove detached appearances and PNGs so repeated editing does not inflate the file.
  const retained = collectReferences(doc, Object.values(doc.context.trailerInfo));
  for (const ref of collectReferences(doc, removed)) {
    if (!retained.has(ref)) doc.context.delete(ref);
  }

  const bytes = await doc.save({ updateFieldAppearances: false });
  return { baseFile: new Blob([new Uint8Array(bytes)], { type: "application/pdf" }), placements };
}

/**
 * 导出带有可编辑印章批注的 PDF。
 */
export async function exportPdfWithSeals(
  pdfFile: Blob,
  placements: PdfStampPlacement[],
  sealDataMap: Map<number, string>
): Promise<Uint8Array> {
  try {
    const arrayBuffer = await pdfFile.arrayBuffer();
    if (placements.length === 0) return new Uint8Array(arrayBuffer);

    const pdfDoc = await PDFDocument.load(arrayBuffer, { updateMetadata: false });
    const pages = pdfDoc.getPages();
    const { context } = pdfDoc;
    const images = new Map<string, { image: PDFImage; pngRef: PDFRef }>();

    for (const { imageUrl, ...placement } of placements) {
      const page = pages[placement.pageIndex];
      if (!page) throw new Error("印章所在页面不存在");

      const sealDataUrl = imageUrl ?? sealDataMap.get(placement.sealId);
      if (!sealDataUrl) throw new Error(`找不到印章 ${placement.sealId}`);

      let embedded = images.get(sealDataUrl);
      if (!embedded) {
        const bytes = decodeFromBase64DataUri(sealDataUrl);
        embedded = {
          image: await pdfDoc.embedPng(bytes),
          pngRef: context.register(context.stream(bytes)),
        };
        images.set(sealDataUrl, embedded);
      }

      const crop = page.getCropBox();
      const pageRotation = ((page.getRotation().angle % 360) + 360) % 360;
      const { width, height } = placement.size;
      const visualX = placement.position.x + width / 2;
      const visualY = placement.position.y + height / 2;
      let centerX: number, centerY: number;
      switch (pageRotation) {
        case 90: centerX = crop.x + visualY; centerY = crop.y + visualX; break;
        case 180: centerX = crop.x + crop.width - visualX; centerY = crop.y + visualY; break;
        case 270: centerX = crop.x + crop.width - visualY; centerY = crop.y + crop.height - visualX; break;
        default: centerX = crop.x + visualX; centerY = crop.y + crop.height - visualY;
      }

      const rotation = pageRotation - placement.rotation;
      const angle = rotation * Math.PI / 180;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const halfWidth = (Math.abs(cos) * width + Math.abs(sin) * height) / 2;
      const halfHeight = (Math.abs(sin) * width + Math.abs(cos) * height) / 2;
      const appearance = context.formXObject(drawImage("Seal", {
        x: halfWidth - (cos * width - sin * height) / 2,
        y: halfHeight - (sin * width + cos * height) / 2,
        width,
        height,
        rotate: degrees(rotation),
        xSkew: noRotation,
        ySkew: noRotation,
        graphicsState: "SealOpacity",
      }), {
        BBox: [0, 0, 2 * halfWidth, 2 * halfHeight],
        Resources: {
          XObject: { Seal: embedded.image.ref },
          ExtGState: { SealOpacity: { Type: "ExtGState", ca: placement.opacity } },
        },
      });

      const annotation = context.obj({
        Type: "Annot",
        Subtype: "Stamp",
        F: 4, // Print the stamp along with the page.
        Rect: [centerX - halfWidth, centerY - halfHeight, centerX + halfWidth, centerY + halfHeight],
        AP: { N: context.register(appearance) },
        [stampPlacementKey.decodeText()]: PDFHexString.fromText(JSON.stringify(placement)),
        [stampImageKey.decodeText()]: embedded.pngRef,
      });
      const annotations = page.node.Annots() ?? context.obj([]);
      annotations.push(context.register(annotation));
      page.node.set(PDFName.Annots, annotations);
    }

    return await pdfDoc.save({ updateFieldAppearances: false });
  } catch (error) {
    console.error("PDF导出失败:", error);
    throw new Error("PDF导出失败");
  }
}

/**
 * 从PDF文件生成缩略图
 */
export async function generatePdfThumbnail(
  pdfFile: Blob,
  options: { width?: number; height?: number; quality?: number } = {}
): Promise<string> {
  const { width = 200, height = 200, quality = 0.8 } = options;

  try {
    // 动态导入PDF.js
    const pdfjsLib = await import("pdfjs-dist");
    
    // 设置worker
    pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.js";

    // 加载PDF文档
    const arrayBuffer = await pdfFile.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;

    try {
      // 获取第一页
      const page = await pdf.getPage(1);
      const viewport = page.getViewport({ scale: 1.0 });

      // 计算缩放比例以适应目标尺寸
      const scale = Math.min(width / viewport.width, height / viewport.height);
      const scaledViewport = page.getViewport({ scale });

      // 创建canvas
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d")!;
      canvas.width = scaledViewport.width;
      canvas.height = scaledViewport.height;

      // 渲染页面
      const renderContext = {
        canvasContext: context,
        viewport: scaledViewport,
      };

      await page.render(renderContext).promise;

      // 转换为DataURL
      return canvas.toDataURL("image/jpeg", quality);
    } finally {
      await pdf.destroy();
    }
  } catch (error) {
    console.error("缩略图生成失败:", error);
    throw new Error("缩略图生成失败");
  }
}

/**
 * 获取PDF页数
 */
export async function getPdfPageCount(pdfFile: Blob): Promise<number> {
  try {
    const pdfjsLib = await import("pdfjs-dist");
    pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.js";

    const arrayBuffer = await pdfFile.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;
    try {
      return pdf.numPages;
    } finally {
      await pdf.destroy();
    }
  } catch (error) {
    console.error("获取PDF页数失败:", error);
    return 1; // 默认返回1页
  }
}
