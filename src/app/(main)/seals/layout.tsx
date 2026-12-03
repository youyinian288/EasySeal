import type { Metadata } from "next";
import "@/app/ebas.css";

export const metadata: Metadata = {
  title: "印章管理",
};

/**
 * Saved seals are rendered on <canvas> when the static preview is unavailable,
 * so this route still needs the seal-script font even though the global bundle
 * no longer ships it.
 */
export default function SealsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
