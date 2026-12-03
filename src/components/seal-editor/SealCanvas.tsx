"use client";
import { forwardRef, memo, useEffect, useImperativeHandle, useRef } from "react";
import type { SealTemplate } from "@/types";
import { renderSealToCanvas } from "@/lib/seal";

export interface SealCanvasHandle { exportAsDataUrl: () => string | null }
export const SealCanvas = memo(forwardRef<SealCanvasHandle, { seal: SealTemplate; highResolution?: number }>(function SealCanvas({ seal, highResolution = 2 }, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderedSeal = useRef<SealTemplate | null>(null);
  useImperativeHandle(ref, () => ({
    exportAsDataUrl: () => renderedSeal.current === seal ? canvasRef.current?.toDataURL("image/png") ?? null : null,
  }), [seal]);
  useEffect(() => {
    let cancelled = false;
    renderedSeal.current = null;
    const rafId = requestAnimationFrame(() => {
      renderSealToCanvas(seal, highResolution).then(rendered => {
        if (cancelled || !canvasRef.current) return;
        const canvas = canvasRef.current;
        if (canvas.width !== rendered.width) canvas.width = rendered.width;
        if (canvas.height !== rendered.height) canvas.height = rendered.height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(rendered, 0, 0);
        }
        renderedSeal.current = seal;
      }).catch(console.error);
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [seal, highResolution]);
  return <canvas
    ref={canvasRef}
    className="mx-auto max-h-full max-w-full object-contain"
    style={{
      aspectRatio: `${seal.config.width} / ${seal.config.height}`,
      background: seal.type === "imported" && seal.config.importedImage
        ? "repeating-conic-gradient(rgb(var(--foreground) / 0.09) 0% 25%, transparent 0% 50%) 0 0 / 16px 16px"
        : undefined,
    }}
  />;
}));
