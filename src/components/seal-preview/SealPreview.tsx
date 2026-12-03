"use client";

import { memo, useEffect, useRef, useState } from "react";
import type { SealTemplate } from "@/types";
import { renderSealToCanvas } from "@/lib/seal";
import { useSettingStore } from "@/store/useSettingStore";

// 调度队列：限制同一时间并发绘制的 Canvas 数量，避免几十个印章同时计算卡死主线程
type Task = () => Promise<void>;
const queue: Task[] = [];
let activeCount = 0;
const MAX_CONCURRENT_RENDERS = 2;

function processQueue() {
  if (activeCount >= MAX_CONCURRENT_RENDERS || queue.length === 0) return;
  const task = queue.shift();
  if (!task) return;
  activeCount++;
  task().finally(() => {
    activeCount--;
    // 使用 requestAnimationFrame / setTimeout 分散到下一帧
    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => processQueue());
    } else {
      processQueue();
    }
  });
}

function enqueueRender(task: Task): () => void {
  queue.push(task);
  processQueue();
  return () => {
    const idx = queue.indexOf(task);
    if (idx !== -1) queue.splice(idx, 1);
  };
}

export const SealPreview = memo(function SealPreview({
  seal,
  size = 80,
  className = "",
}: {
  seal: SealTemplate;
  size?: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [isVisible, setIsVisible] = useState(
    () => typeof IntersectionObserver === "undefined",
  );
  const [useStaticImage, setUseStaticImage] = useState(() => {
    // 只有内置预设模板（拥有确定数字 id）才有构建期预渲染静态图
    return typeof seal.id === "number" && seal.type !== "imported";
  });
  const language = useSettingStore((s) => s.language);

  // 1. 视口交叉监听
  useEffect(() => {
    if (isVisible) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setIsVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "160px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isVisible]);

  // 2. 动态印章或静态图加载失败时的分帧 Canvas 渲染
  useEffect(() => {
    if (!isVisible || useStaticImage) return;
    let cancelled = false;

    const cancelEnqueue = enqueueRender(async () => {
      if (cancelled || !ref.current) return;
      try {
        const image = await renderSealToCanvas(seal, 1);
        if (cancelled || !ref.current) return;
        const canvas = ref.current;
        const targetSize = size * 2;
        if (canvas.width !== targetSize) canvas.width = targetSize;
        if (canvas.height !== targetSize) canvas.height = targetSize;
        const scale = Math.min(
          canvas.width / image.width,
          canvas.height / image.height,
        );
        const w = image.width * scale;
        const h = image.height * scale;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(
            image,
            (canvas.width - w) / 2,
            (canvas.height - h) / 2,
            w,
            h,
          );
        }
      } catch (err) {
        console.error(err);
      }
    });

    return () => {
      cancelled = true;
      cancelEnqueue();
    };
  }, [seal, size, isVisible, useStaticImage]);

  // 如果是内置模板且静态图可用，直接输出纯静态 <img> 标签（支持异步解码与懒加载）
  if (useStaticImage && typeof seal.id === "number") {
    const staticSrc = `/previews/${language}/${seal.id}.png`;
    return (
      <img
        src={staticSrc}
        alt={seal.name}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        className={`object-contain pointer-events-none select-none ${className}`}
        style={{ width: size, height: size }}
        onError={() => {
          // 降级回退到 Canvas 实时绘制
          setUseStaticImage(false);
        }}
      />
    );
  }

  return (
    <canvas
      ref={ref}
      className={className}
      style={{ width: size, height: size }}
    />
  );
});
