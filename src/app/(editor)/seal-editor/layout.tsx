import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "印章编辑器",
};

export default function SealEditorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
