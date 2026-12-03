import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PDF 管理",
};

export default function PdfLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
