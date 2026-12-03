"use client";

import Link from "next/link";
import {
  ArrowRight,
  Download,
  FileSignature,
  Lock,
  ShieldCheck,
  Sparkles,
  Stamp,
} from "lucide-react";
import { useI18n } from "@/hooks/useI18n";
import { getAllTemplates, sealTemplates } from "@/lib/seal-templates";
import { SealPreview } from "@/components/seal-preview/SealPreview";
import type { SealTemplate } from "@/types";

const QUICK_TEMPLATE_KEYS = [
  "companyWithCode",
  "contractWithCode",
  "invoiceTaxId",
  "finance",
  "nameSquare",
  "qualified",
] as const;

const FEATURE_ICONS = [Stamp, Download, FileSignature, Lock] as const;
const FEATURE_KEYS = ["editor", "export", "pdf", "local"] as const;

export function HomeClient() {
  const { t, language } = useI18n();
  const pool = getAllTemplates(language);

  const quickTemplates: SealTemplate[] =
    language === "ja" || language === "ko"
      ? pool.slice(0, 6)
      : QUICK_TEMPLATE_KEYS.map((key) =>
          sealTemplates.find((tpl) => tpl.nameKey === key),
        ).filter((tpl): tpl is SealTemplate => Boolean(tpl));

  return (
    <div>
      {/* Hero */}
      <section className="border-b bg-gradient-to-b from-red-50/70 via-white to-white dark:from-red-950/25 dark:via-neutral-950 dark:to-neutral-950">
        <div className="container mx-auto max-w-5xl px-4 py-14 sm:px-6 sm:py-20 text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-red-200 bg-white/90 px-4 py-1.5 text-xs font-medium text-red-700 shadow-xs dark:border-red-900/70 dark:bg-neutral-900/90 dark:text-red-300">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>{t("home.badge")}</span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
            Easy Seal
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            {t("home.subtitle")}
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/seal-editor?id=new"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-500 sm:w-auto"
            >
              <Sparkles className="h-4 w-4" />
              {t("home.createSealCta")}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/pdf"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border bg-card px-6 py-3 text-sm font-semibold text-foreground shadow-xs transition-colors hover:bg-muted sm:w-auto"
            >
              <FileSignature className="h-4 w-4 text-red-600" />
              {t("home.stampPdfCta")}
            </Link>
            <Link
              href="/seals"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border bg-card px-5 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:w-auto"
            >
              {t("home.mySealsCta")}
            </Link>
          </div>
        </div>
      </section>

      {/* Quick-start templates */}
      <section className="container mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="mb-8 text-center">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {t("home.quickTemplatesTitle")}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
            {t("home.quickTemplatesSubtitle")}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {quickTemplates.map((tpl) => {
            const label = tpl.nameKey ? t(`templates.${tpl.nameKey}`) : tpl.name;
            return (
              <Link
                key={`${language}-${tpl.id}`}
                href={`/seal-editor?template=${tpl.id}`}
                className="group flex flex-col items-center rounded-2xl border bg-card p-5 text-center shadow-xs transition-all hover:-translate-y-0.5 hover:border-red-500/60 hover:shadow-md"
              >
                <div className="mb-4 flex h-32 w-full items-center justify-center rounded-xl bg-neutral-50/80 p-3 dark:bg-neutral-900/70">
                  <SealPreview seal={tpl} size={104} />
                </div>
                <h3 className="text-sm font-semibold text-foreground">{label}</h3>
                <span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-red-600 opacity-85 group-hover:opacity-100">
                  {t("home.useTemplate")}
                  <ArrowRight className="h-3 w-3" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Core features */}
      <section className="border-t bg-muted/30">
        <div className="container mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="grid gap-5 sm:grid-cols-2">
            {FEATURE_KEYS.map((key, idx) => {
              const Icon = FEATURE_ICONS[idx];
              return (
                <div
                  key={key}
                  className="rounded-2xl border bg-card p-6 shadow-xs"
                >
                  <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-semibold text-foreground">
                    {t(`home.features.${key}.title`)}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {t(`home.features.${key}.description`)}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
