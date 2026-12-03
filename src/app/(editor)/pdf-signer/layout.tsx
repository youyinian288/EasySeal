import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PDF 签名",
};

export default function PdfSignerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
