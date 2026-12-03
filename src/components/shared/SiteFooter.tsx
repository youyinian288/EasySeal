"use client";

import Link from "next/link";
import { useI18n } from "@/hooks/useI18n";

export function SiteFooter() {
  const { t } = useI18n();

  return (
    <footer className="border-t py-8 text-center text-xs text-muted-foreground">
      <div className="container mx-auto max-w-5xl px-4 sm:px-6 space-y-2.5">
        <p className="font-medium text-foreground/80">
          Easy Seal - {t("description")}
        </p>
        <p>{t("common.privacyNote")}</p>
        <p className="leading-relaxed">{t("common.complianceNote")}</p>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center justify-center gap-4 pt-1"
        >
          <Link href="/" className="underline-offset-4 hover:text-foreground hover:underline">
            {t("nav.home")}
          </Link>
          <Link
            href="/seal-editor?id=new"
            className="underline-offset-4 hover:text-foreground hover:underline"
          >
            {t("sealEditor.title")}
          </Link>
          <Link href="/seals" className="underline-offset-4 hover:text-foreground hover:underline">
            {t("nav.seals")}
          </Link>
          <Link href="/pdf" className="underline-offset-4 hover:text-foreground hover:underline">
            {t("nav.pdfs")}
          </Link>
          <Link href="/settings" className="underline-offset-4 hover:text-foreground hover:underline">
            {t("nav.settings")}
          </Link>
          <Link href="/about" className="underline-offset-4 hover:text-foreground hover:underline">
            {t("nav.about")}
          </Link>
        </nav>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <span>© Easy Seal</span>
          <span aria-hidden="true">·</span>
          <a
            href="https://github.com/youyinian288/EasySeal"
            target="_blank"
            rel="noopener noreferrer"
            className="underline-offset-4 hover:text-foreground hover:underline"
          >
            GitHub
          </a>
          <span aria-hidden="true">·</span>
          <a
            href="mailto:youyinian288@gmail.com"
            className="underline-offset-4 hover:text-foreground hover:underline"
          >
            youyinian288@gmail.com
          </a>
        </div>
      </div>
    </footer>
  );
}
