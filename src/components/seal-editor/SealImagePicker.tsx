"use client";

import { Upload } from "lucide-react";
import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import { useI18n } from "@/hooks/useI18n";
import type { SealExtractionOptions, SealImageRegion } from "@/lib/seal-image-import";

export interface SealImagePickerProps {
  onImportImage: (file: File, extraction: SealExtractionOptions | false) => void;
}

function selectionPoint(event: PointerEvent<HTMLDivElement>) {
  const rect = event.currentTarget.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
    y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
  };
}

export function SealImagePicker({ onImportImage }: SealImagePickerProps) {
  const { t } = useI18n();
  const [removeBackground, setRemoveBackground] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [faintInk, setFaintInk] = useState(40);
  const [region, setRegion] = useState<SealImageRegion>();
  const [dragRegion, setDragRegion] = useState<SealImageRegion>();
  const fileInput = useRef<HTMLInputElement>(null);
  const imageFormatsId = useId();
  const start = useRef<ReturnType<typeof selectionPoint> | null>(null);
  const selection = dragRegion ?? region;

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setSourceUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const moveSelection = (event: PointerEvent<HTMLDivElement>) => {
    if (!start.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const point = selectionPoint(event);
    const next = {
      left: Math.min(start.current.x, point.x),
      top: Math.min(start.current.y, point.y),
      right: Math.max(start.current.x, point.x),
      bottom: Math.max(start.current.y, point.y),
    };
    if (event.type === "pointermove") {
      setDragRegion(next);
    } else {
      start.current = null;
      setDragRegion(undefined);
      if (next.right - next.left >= 0.005 && next.bottom - next.top >= 0.005) setRegion(next);
    }
  };

  return (
    <div className="grid gap-3">
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={removeBackground} onChange={(event) => setRemoveBackground(event.target.checked)} />
        {t("editorExtra.removeImageBackground")}
      </label>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <button
          type="button"
          aria-describedby={imageFormatsId}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md bg-red-600 px-4 py-2 font-medium text-white transition-colors hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--ring))]"
          onClick={() => fileInput.current?.click()}
        >
          <Upload aria-hidden="true" className="size-4" />
          {t("editorExtra.chooseImage")}
        </button>
        <span id={imageFormatsId} className="text-xs text-muted-foreground">PNG / JPEG / WebP</span>
        <input
          ref={fileInput}
          type="file"
          hidden
          accept="image/png,image/jpeg,image/webp"
          onChange={(event) => {
            const next = event.target.files?.[0];
            event.target.value = "";
            if (!next) return;
            setFile(next);
            setRegion(undefined);
            onImportImage(next, removeBackground ? { faintInk } : false);
          }}
        />
      </div>
      {removeBackground && file && sourceUrl && (
        <div className="grid gap-3 rounded-lg border p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium">{t("editorExtra.cropSealImage")}</span>
            {region && (
              <button type="button" className="text-sm underline" onClick={() => setRegion(undefined)}>
                {t("editorExtra.resetSealCrop")}
              </button>
            )}
          </div>
          <div
            className="relative mx-auto w-fit max-w-full touch-none select-none overflow-hidden rounded bg-muted cursor-crosshair"
            onPointerDown={(event) => {
              if (!event.isPrimary || event.button !== 0) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              start.current = selectionPoint(event);
            }}
            onPointerMove={moveSelection}
            onPointerUp={moveSelection}
            onLostPointerCapture={() => {
              start.current = null;
              setDragRegion(undefined);
            }}
          >
            {/* The photo is a local blob and keeps its natural aspect ratio for pointer coordinates. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={sourceUrl} alt={t("editorExtra.cropSealImage")} draggable={false} className="block max-h-64 max-w-full" />
            {selection && (
              <div
                className="pointer-events-none absolute border-2 border-white shadow-[0_0_0_1000px_#0007]"
                style={{
                  left: `${selection.left * 100}%`,
                  top: `${selection.top * 100}%`,
                  width: `${(selection.right - selection.left) * 100}%`,
                  height: `${(selection.bottom - selection.top) * 100}%`,
                }}
              />
            )}
          </div>
          <label className="grid gap-1">
            <span className="flex justify-between gap-2">
              {t("editorExtra.keepFaintInk")}
              <output>{faintInk}%</output>
            </span>
            <input type="range" min={0} max={100} value={faintInk} className="w-full accent-red-600"
              onChange={(event) => setFaintInk(Number(event.target.value))} />
          </label>
          <button type="button" className="rounded-md border px-3 py-2 hover:bg-muted"
            onClick={() => onImportImage(file, { region, faintInk })}>
            {t("editorExtra.applySealExtraction")}
          </button>
        </div>
      )}
    </div>
  );
}
