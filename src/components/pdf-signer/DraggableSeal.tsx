"use client";

import { memo, useEffect, useState, useRef, useCallback } from "react";
import type { PdfStampPlacement, SealTemplate } from "@/types";
import { sealToDataUrl } from "@/lib/seal";
import { useI18n } from "@/hooks/useI18n";

interface DraggableSealProps {
  seal?: SealTemplate;
  placement: PdfStampPlacement;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onPositionChange: (id: string, position: { x: number; y: number }) => void;
  scale?: number;
  containerWidth?: number;
  containerHeight?: number;
}

export const DraggableSeal = memo(function DraggableSeal({
  seal,
  placement,
  isSelected,
  onSelect,
  onPositionChange,
  scale = 1.0,
}: DraggableSealProps) {
  const { t } = useI18n();
  const [renderedSeal, setRenderedSeal] = useState<string | null>(null);
  const sealImage = placement.imageUrl ?? renderedSeal;
  const [isDragging, setIsDragging] = useState(false);
  const [dragPosition, setDragPosition] = useState<{ x: number; y: number } | null>(null);
  const dragStart = useRef<{
    x: number;
    y: number;
    originalX: number;
    originalY: number;
    maxX: number;
    maxY: number;
  } | null>(null);
  const latestPositionRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (placement.imageUrl || !seal) return;
    let cancelled = false;
    sealToDataUrl(seal, { scale: 2 })
      .then((url) => {
        if (!cancelled) setRenderedSeal(url);
      })
      .catch(console.error);
    return () => {
      cancelled = true;
    };
  }, [placement.imageUrl, seal]);

  const activePosition = dragPosition ?? placement.position;

  // 计算实际显示尺寸（考虑缩放）
  const displayWidth = placement.size.width * scale;
  const displayHeight = placement.size.height * scale;

  // 计算位置（考虑缩放）
  const displayX = activePosition.x * scale;
  const displayY = activePosition.y * scale;

  // 处理鼠标按下事件
  const handleMouseDown = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (e.button !== 0) return; // 只处理左键

    // 在按下时测量一次容器尺寸，避免在 pointermove 中高频触发 getBoundingClientRect 导致同步回流
    const container = document.getElementById("pdf-drop-zone");
    const containerRect = container?.getBoundingClientRect();
    const maxX = containerRect
      ? Math.max(0, containerRect.width / scale - placement.size.width)
      : Infinity;
    const maxY = containerRect
      ? Math.max(0, containerRect.height / scale - placement.size.height)
      : Infinity;

    setIsDragging(true);
    setDragPosition(placement.position);
    latestPositionRef.current = placement.position;
    onSelect(placement.id);

    dragStart.current = {
      x: e.clientX,
      y: e.clientY,
      originalX: placement.position.x,
      originalY: placement.position.y,
      maxX,
      maxY,
    };
  }, [onSelect, placement.id, placement.position, placement.size.width, placement.size.height, scale]);

  // 处理鼠标移动事件
  const handleMouseMove = useCallback((e: PointerEvent) => {
    if (!isDragging || !dragStart.current) return;

    e.preventDefault();

    // 计算新位置（考虑拖拽偏移）
    const newX = dragStart.current.originalX + (e.clientX - dragStart.current.x) / scale;
    const newY = dragStart.current.originalY + (e.clientY - dragStart.current.y) / scale;

    // 限制在容器范围内
    const clampedX = Math.max(0, Math.min(newX, dragStart.current.maxX));
    const clampedY = Math.max(0, Math.min(newY, dragStart.current.maxY));

    const nextPos = { x: clampedX, y: clampedY };
    latestPositionRef.current = nextPos;
    setDragPosition(nextPos);
  }, [isDragging, scale]);

  // 处理鼠标松开事件
  const handleMouseUp = useCallback(() => {
    if (latestPositionRef.current) {
      onPositionChange(placement.id, latestPositionRef.current);
    }
    setIsDragging(false);
    setDragPosition(null);
    latestPositionRef.current = null;
    dragStart.current = null;
  }, [onPositionChange, placement.id]);

  // 添加全局鼠标事件监听
  useEffect(() => {
    if (isDragging) {
      document.addEventListener("pointermove", handleMouseMove);
      document.addEventListener("pointerup", handleMouseUp);
      document.addEventListener("pointercancel", handleMouseUp);

      return () => {
        document.removeEventListener("pointermove", handleMouseMove);
        document.removeEventListener("pointerup", handleMouseUp);
        document.removeEventListener("pointercancel", handleMouseUp);
      };
    }
  }, [isDragging, handleMouseMove, handleMouseUp]);

  const style = {
    left: displayX,
    top: displayY,
    width: displayWidth,
    height: displayHeight,
    rotate: `${placement.rotation}deg`,
    opacity: isDragging ? placement.opacity * 0.8 : placement.opacity,
    pointerEvents: "auto" as const,
    touchAction: "none",
  };

  const isCrossPageSeal = Boolean(placement.crossPageSealId);
  const Element = isCrossPageSeal ? "button" : "div";
  return (
    <Element
      type={isCrossPageSeal ? "button" : undefined}
      aria-label={isCrossPageSeal ? t("crossPageSeal.label") : undefined}
      aria-pressed={isCrossPageSeal ? isSelected : undefined}
      style={style}
      className={`absolute select-none ${placement.crossPageSealId ? "cursor-pointer" : "cursor-move"} ${
        isSelected ? "ring-2 ring-red-500 ring-offset-2 shadow-lg z-10" : "z-0"
      } ${
        isDragging
          ? "shadow-2xl scale-105 transition-none"
          : "transition-shadow duration-200"
      }`}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(placement.id);
      }}
      onPointerDown={placement.crossPageSealId ? undefined : handleMouseDown}
      onPointerCancel={placement.crossPageSealId ? undefined : handleMouseUp}
    >
      {sealImage ? (
        <img
          src={sealImage}
          alt={seal?.name ?? t("pdfSigner.sealPalette")}
          className="h-full w-full object-contain pointer-events-none"
          draggable={false}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center rounded-lg border-2 border-dashed border-red-300 bg-red-50/50 text-xs text-red-600">
          {t("common.loading")}
        </div>
      )}
    </Element>
  );
});
