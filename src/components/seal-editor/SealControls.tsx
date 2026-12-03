"use client";

import { useCallback } from "react";
import { useI18n } from "@/hooks/useI18n";
import { useSealStore } from "@/store/useSealStore";
import type { SealTemplate } from "@/types";
import { getTextLayers } from "@/lib/seal";
import type { TextConfig } from "@/types/seal";
import { FONT_OPTIONS } from "@/utils/fontUtils";
import { SealImagePicker, type SealImagePickerProps } from "./SealImagePicker";

interface SealControlsProps extends SealImagePickerProps {
  seal: SealTemplate;
}

export function SealControls({ seal, onImportImage }: SealControlsProps) {
  const { t } = useI18n();
  const updateSeal = useSealStore((state) => state.setCurrentSeal);

  const handleChange = useCallback(
    <K extends keyof SealTemplate["config"]>(
      key: K,
      value: SealTemplate["config"][K],
    ) => {
      updateSeal({
        ...seal,
        config: {
          ...seal.config,
          [key]: value,
        },
      });
    },
    [seal, updateSeal],
  );

  const curved = seal.type === "circle" || seal.type === "oval";
  const range = (label: string, value: number, min: number, max: number, change: (value: number) => void) => (
    <label className="block text-xs text-muted-foreground">
      <span className="flex justify-between">{label}<output>{value} px</output></span>
      <input type="range" className="w-full accent-red-600" min={min} max={max} value={value}
        onChange={event => change(Number(event.target.value))} />
    </label>
  );

  return (
    <div className="grid gap-4 text-sm">
      <div>
        <label className="block font-medium">{t("sealEditor.name")}</label>
        <input
          className="mt-1 w-full rounded-md border px-3 py-2"
          value={seal.name}
          onChange={(event) =>
            updateSeal({ ...seal, name: event.target.value })
          }
        />
      </div>

      <div>
        <label className="block font-medium">{t("editorExtra.shape")}</label>
        <select
          className="mt-1 w-full rounded-md border px-3 py-2"
          value={seal.type}
          onChange={(event) => {
            const type = event.target.value as SealTemplate["type"];
            const ratio = type === "oval" ? 5 / 3 : type === "rectangle" ? 2.5 : type === "triangle" ? 2 / Math.sqrt(3) : 1;
            const height = type === "imported" ? seal.config.height : Math.max(seal.config.borderWidth * 2 + 1, Math.round(seal.config.width / ratio));
            updateSeal({ ...seal, type, config: { ...seal.config, height } });
          }}
        >
          <option value="imported">{t("editorExtra.imported")}</option>
          <option value="circle">{t("editorExtra.circle")}</option>
          <option value="oval">{t("editorExtra.oval")}</option>
          <option value="square">{t("editorExtra.square")}</option>
          <option value="rectangle">{t("editorExtra.rectangle")}</option>
          <option value="triangle">{t("editorExtra.triangle")}</option>
        </select>
      </div>

      {seal.type === "imported" && (
        <SealImagePicker key={seal.id ?? "new"} onImportImage={onImportImage} />
      )}

      <div className="grid grid-cols-2 gap-4">
        <label className="space-y-1">
          <span className="block font-medium">{t("sealEditor.size")} (px)</span>
          <input
            type="number"
            min={Math.max(2, seal.config.borderWidth * 2 + 1)}
            max={2000}
            className="w-full rounded-md border px-3 py-2"
            value={seal.config.width}
            onChange={(event) =>
              handleChange(
                "width",
                Math.max(seal.config.borderWidth * 2 + 1, Math.min(2000, Number.parseInt(event.target.value, 10) || seal.config.width)),
              )
            }
          />
        </label>
        <label className="space-y-1">
          <span className="block font-medium">{t("sealEditor.height")} (px)</span>
          <input
            type="number"
            min={Math.max(2, seal.config.borderWidth * 2 + 1)}
            max={2000}
            className="w-full rounded-md border px-3 py-2"
            value={seal.config.height}
            onChange={(event) =>
              handleChange(
                "height",
                Math.max(seal.config.borderWidth * 2 + 1, Math.min(2000, Number.parseInt(event.target.value, 10) || seal.config.height)),
              )
            }
          />
        </label>
      </div>

      {seal.type !== "imported" && <>
      <div className="grid grid-cols-2 gap-4">
        <label className="space-y-1">
          <span className="block font-medium">{t("sealEditor.borderColor")}</span>
          <input
            type="color"
            className="w-full h-10 rounded-md border"
            value={seal.config.borderColor}
            onChange={(event) => handleChange("borderColor", event.target.value)}
          />
        </label>
        <label className="space-y-1">
          <span className="block font-medium">{t("editorExtra.textColor")}</span>
          <input
            type="color"
            className="w-full h-10 rounded-md border"
            value={seal.config.color}
            onChange={(event) => handleChange("color", event.target.value)}
          />
        </label>
      </div>

      <label className="space-y-1">
        <span className="block font-medium">{t("sealEditor.borderWidth")}</span>
        <input
          type="range"
          min="1"
          max={Math.max(1, Math.min(50, Math.floor((Math.min(seal.config.width, seal.config.height) - 1) / 2)))}
          className="w-full"
          value={seal.config.borderWidth}
          onChange={(event) =>
            handleChange("borderWidth", Number.parseInt(event.target.value, 10))
          }
        />
        <span className="text-xs text-muted-foreground">
          {seal.config.borderWidth}px
        </span>
      </label>

      <div className="space-y-4">
        {getTextLayers(seal.config, curved).map(({ key, content, style }) => {
          const configKey = `${key}Config` as const;
          const change = (patch: Partial<TextConfig>) => handleChange(configKey, { ...style, ...patch });
          const label = key === "date" ? t("editorExtra.date") + " / " + t("editorExtra.detail") : t(`sealEditor.${key}`);
          return (
            <section key={key} className="space-y-2 border-b pb-4">
              <label className="block space-y-1 font-medium">
                {label}
                <input className="w-full rounded-md border px-3 py-2 font-normal" value={content}
                  onChange={event => handleChange(key, event.target.value)} />
              </label>
              <details>
                <summary className="cursor-pointer text-xs text-muted-foreground">{t("editorExtra.layout")}</summary>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <label>{t("editorExtra.layout")}
                    <select className="w-full rounded-md border p-1" value={style.layout}
                      onChange={event => change({ layout: event.target.value as TextConfig["layout"] })}>
                      {(curved ? ["line", "grid", "vertical", "column", "upperArc", "lowerArc"] : ["line", "grid", "vertical", "column"]).map(mode =>
                        <option key={mode} value={mode}>{t(`editorExtra.${mode}`)}</option>)}
                    </select>
                  </label>
                  <label>{t("sealEditor.font")}
                    <select className="w-full rounded-md border p-1" value={style.fontFamily}
                      onChange={event => change({ fontFamily: event.target.value })}>
                      {FONT_OPTIONS.map(font => <option key={font.value} value={font.value}>{font.label}</option>)}
                    </select>
                  </label>
                  {range(t("sealEditor.fontSize"), style.fontSize, 8, 150, fontSize => change({ fontSize }))}
                  {range(t("sealEditor.textSpacing"), (style.wordSpacing ?? 0) + (style.layout.endsWith("Arc") ? style.spacing ?? 2 : 0), 0, 36, wordSpacing => change({ spacing: 0, wordSpacing }))}
                  {range(t("editorExtra.horizontal"), style.offsetX ?? 0, -seal.config.width / 2, seal.config.width / 2, offsetX => change({ offsetX }))}
                  {range(t("editorExtra.offset"), style.offsetY, -seal.config.height / 2, seal.config.height / 2, offsetY => change({ offsetY }))}
                  {(style.layout === "grid" || style.layout === "vertical") && range(t("editorExtra.rowGap"), style.lineSpacing ?? 0, 0, 40, lineSpacing => change({ lineSpacing }))}
                  {style.layout.endsWith("Arc") && range(t("editorExtra.inset"), style.inset ?? 8, 0, 80, inset => change({ inset }))}
                </div>
              </details>
            </section>
          );
        })}
        {seal.type === "circle" && <label className="flex gap-2">
          <input type="checkbox" checked={seal.config.innerRing ?? false} onChange={e => handleChange("innerRing", e.target.checked)} />
          {t("editorExtra.innerRing")}
        </label>}
        {seal.type === "circle" && seal.config.dateBand && <label className="flex gap-2">
          <input type="checkbox" checked={seal.config.dividers ?? false} onChange={e => handleChange("dividers", e.target.checked)} />
          {t("editorExtra.dividers")}
        </label>}
        {seal.type === "triangle" && <><label className="flex gap-2">
          <input type="checkbox" checked={seal.config.inverted ?? false} onChange={e => handleChange("inverted", e.target.checked)} />
          {t("editorExtra.inverted")}
        </label><label className="flex gap-2"><input type="checkbox" checked={seal.config.dividers ?? false} onChange={e => handleChange("dividers", e.target.checked)} />{t("editorExtra.dividers")}</label></>}

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="block font-medium">{t("editorExtra.carvingStyle")}</span>
            <select
              className="w-full rounded-md border px-2 py-1.5"
              value={seal.config.carvingStyle ?? "yang"}
              onChange={(e) => handleChange("carvingStyle", e.target.value as "yang" | "yin")}
            >
              <option value="yang">{t("editorExtra.carvingYang")}</option>
              <option value="yin">{t("editorExtra.carvingYin")}</option>
            </select>
          </label>
          {(seal.type === "square" || seal.type === "rectangle" || seal.type === "circle" || seal.type === "oval") && (
            <label className="space-y-1">
              <span className="block font-medium">{t("editorExtra.frameStyle")}</span>
              <select
                className="w-full rounded-md border px-2 py-1.5"
                value={seal.config.frameStyle ?? "single"}
                onChange={(e) => handleChange("frameStyle", e.target.value as "single" | "outerBorder" | "grid")}
              >
                <option value="single">{t("editorExtra.frameSingle")}</option>
                <option value="outerBorder">{t("editorExtra.frameOuterBorder")}</option>
                {(seal.type === "square" || seal.type === "rectangle") && (
                  <option value="grid">{t("editorExtra.frameGrid")}</option>
                )}
              </select>
            </label>
          )}
        </div>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={seal.config.distressed ?? false}
            onChange={(e) => handleChange("distressed", e.target.checked)}
          />
          <span>{t("editorExtra.distressed")}</span>
        </label>
        <div>
          <label className="space-y-1">
            <span className="block font-medium">{t("editorExtra.icon")}</span>
            <select
              className="w-full rounded-md border px-3 py-2"
              value={seal.config.centerIcon}
              onChange={(event) =>
                handleChange("centerIcon", event.target.value as SealTemplate["config"]["centerIcon"])
              }
            >
              <option value="none">{t("editorExtra.none")}</option>
              <option value="star">{t("editorExtra.star")}</option>
              <option value="custom">{t("editorExtra.custom")}</option>
            </select>
          </label>
          {seal.config.centerIcon === "custom" && (
            <div className="mt-2">
              <input
                type="file"
                accept="image/*"
                className="w-full rounded-md border px-3 py-2"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onload = (e) => {
                      const result = e.target?.result as string;
                      handleChange("customIcon", result);
                    };
                    reader.readAsDataURL(file);
                  }
                }}
              />
            </div>
          )}
        </div>


        {seal.config.centerIcon && seal.config.centerIcon !== "none" && <div className="grid gap-3">
          {range(t("editorExtra.iconSize"), seal.config.centerIconSize, 0, Math.min(seal.config.width, seal.config.height), size => handleChange("centerIconSize", size))}
          {range(t("editorExtra.horizontal"), seal.config.iconOffsetX ?? 0, -seal.config.width / 2, seal.config.width / 2, x => handleChange("iconOffsetX", x))}
          {range(t("editorExtra.offset"), seal.config.iconOffsetY ?? 0, -seal.config.height / 2, seal.config.height / 2, y => handleChange("iconOffsetY", y))}
        </div>}
      </div>
      </>}
    </div>
  );
}
