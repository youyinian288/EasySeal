"use client";

import Link from "next/link";
import {
  ArrowRight,
  Cpu,
  FileSignature,
  Github,
  Globe,
  Lock,
  Mail,
  Scale,
  ShieldCheck,
  Sparkles,
  WifiOff,
} from "lucide-react";
import { useI18n } from "@/hooks/useI18n";

const ARCHITECTURE_ITEMS = [
  { key: "canvas", icon: Cpu },
  { key: "pdf", icon: FileSignature },
  { key: "storage", icon: Lock },
  { key: "offline", icon: WifiOff },
] as const;

export default function AboutPage() {
  const { t } = useI18n();

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-12 sm:px-6">
      {/* Header & trust pills */}
      <section className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50/80 px-3 py-1 text-xs font-medium text-red-700 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            {t("about.badges.local")}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-xs font-medium text-foreground">
            {t("about.badges.free")}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-xs font-medium text-foreground">
            <Github className="h-3.5 w-3.5" />
            {t("about.badges.openSource")}
          </span>
        </div>

        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          {t("about.title")}
        </h1>
        <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
          {t("about.subtitle")}
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/seal-editor?id=new"
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-500"
          >
            <Sparkles className="h-4 w-4" />
            {t("about.backHomeCta")}
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/pdf"
            className="inline-flex items-center gap-2 rounded-xl border bg-card px-5 py-2.5 text-sm font-semibold text-foreground shadow-xs transition-colors hover:bg-muted"
          >
            <FileSignature className="h-4 w-4 text-red-600" />
            {t("about.stampPdfCta")}
          </Link>
        </div>
      </section>

      {/* Local privacy & offline architecture */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight text-foreground">
          {t("about.howItWorksTitle")}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {ARCHITECTURE_ITEMS.map(({ key, icon: Icon }) => (
            <div
              key={key}
              className="rounded-xl border bg-card p-5 shadow-sm transition-colors"
            >
              <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400">
                <Icon className="h-4 w-4" />
              </div>
              <h3 className="text-base font-semibold text-foreground">
                {t(`about.howItWorksItems.${key}.title`)}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {t(`about.howItWorksItems.${key}.description`)}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Compliance & authorized use */}
      <section className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-6 shadow-sm dark:border-amber-900/50 dark:bg-amber-950/20">
        <div className="flex items-start gap-3">
          <Scale className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" />
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-foreground">
              {t("about.complianceTitle")}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {t("about.complianceBody")}
            </p>
          </div>
        </div>
      </section>

      {/* Open source & contact */}
      <section className="rounded-xl border bg-card p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">
          {t("about.openSourceTitle")}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {t("about.openSourceBody")}
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <a
            href="https://github.com/youyinian288/EasySeal"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
          >
            <Github className="h-4 w-4" />
            {t("about.githubCta")}
          </a>
          <a
            href="https://seal.zijingling.cn/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
          >
            <Globe className="h-4 w-4" />
            {t("about.demoCta")}
          </a>
          <a
            href="mailto:youyinian288@gmail.com"
            className="inline-flex items-center gap-2 rounded-lg border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
          >
            <Mail className="h-4 w-4" />
            <span>{t("about.contactLabel")}: youyinian288@gmail.com</span>
          </a>
        </div>
      </section>
    </div>
  );
}
