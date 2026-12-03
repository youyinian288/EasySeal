import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "关于 / About",
  description:
    "Easy Seal 纯浏览器本地电子印章制作与 PDF 盖章工具介绍、本地隐私原理、合规声明与 MIT 开源联系方式。",
};

const aboutJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "AboutPage",
      "@id": "https://seal.zijingling.cn/about#page",
      url: "https://seal.zijingling.cn/about",
      name: "About Easy Seal",
      mainEntity: {
        "@id": "https://seal.zijingling.cn/#app",
      },
    },
    {
      "@type": "SoftwareApplication",
      "@id": "https://seal.zijingling.cn/#app",
      name: "Easy Seal",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Any (Web Browser / Offline PWA)",
      url: "https://seal.zijingling.cn/",
      isAccessibleForFree: true,
      license: "https://opensource.org/licenses/MIT",
      codeRepository: "https://github.com/youyinian288/EasySeal",
      author: {
        "@type": "Person",
        name: "youyinian288",
        email: "mailto:youyinian288@gmail.com",
        url: "https://github.com/youyinian288",
      },
    },
  ],
};

export default function AboutLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(aboutJsonLd) }}
      />
      {children}
    </>
  );
}
