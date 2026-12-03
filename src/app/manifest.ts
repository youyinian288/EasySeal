import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Easy Seal",
    short_name: "Easy Seal",
    description:
      "本地运行的电子印章制作与 PDF 盖章工具 / Browser-local electronic seal maker and PDF stamping tool.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#dc2626",
    lang: "zh-CN",
    icons: [
      {
        // Kept out of /icon.png so the 512 px install icon is not requested by
        // the browser tab; the 48 px favicon is the one linked from <head>.
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/apple-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
