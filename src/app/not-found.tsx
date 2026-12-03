import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "页面不存在",
  description: "你访问的页面不存在或已被移动。",
};

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 py-16 text-center">
      <p className="text-sm font-semibold tracking-[0.2em] text-red-600">
        404
      </p>
      <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
        页面不存在
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
        你访问的地址可能已经失效或输入有误。可以返回首页，或者直接开始制作一枚电子印章。
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-500"
        >
          返回首页
        </Link>
        <Link
          href="/seal-editor?id=new"
          className="rounded-xl border bg-card px-5 py-2.5 text-sm font-semibold transition-colors hover:bg-muted"
        >
          开始制作
        </Link>
      </div>
    </main>
  );
}
