# Easy Seal

[![License: MIT](https://img.shields.io/badge/License-MIT-red.svg)](./LICENSE)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-black)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-149eca)](https://react.dev/)
[![Local-First](https://img.shields.io/badge/Privacy-100%25%20Browser--Local-16a34a)](https://seal.zijingling.cn/about)
[![Offline PWA](https://img.shields.io/badge/PWA-Offline%20Ready-2563eb)](https://seal.zijingling.cn/)
[![Languages](https://img.shields.io/badge/i18n-5%20Languages-orange)](https://seal.zijingling.cn/)

**一个纯浏览器本地运行、免登录、离线可用的电子印章制作与 PDF 盖章工具。**  
**A privacy-first, no-signup, offline-capable digital seal maker & PDF stamper running 100% in your browser.**

所有印章绘制、红章抠图、PDF 预览与签章导出均在用户浏览器本地完成，数据保存在本地 `IndexedDB` 与 `LocalStorage`，**不经过任何服务器、无水印、完全免费**。

---

## 🌐 在线体验 / Live Demo

- **简体中文（主站）**：[https://seal.zijingling.cn/](https://seal.zijingling.cn/)
- **English**：[https://seal.zijingling.cn/en](https://seal.zijingling.cn/en)
- **繁體中文**：[https://seal.zijingling.cn/zh-tw](https://seal.zijingling.cn/zh-tw)
- **日本語**：[https://seal.zijingling.cn/ja](https://seal.zijingling.cn/ja)
- **한국어**：[https://seal.zijingling.cn/ko](https://seal.zijingling.cn/ko)
- **PDF 在线盖章 & 骑缝章 / PDF Stamper**：[https://seal.zijingling.cn/pdf](https://seal.zijingling.cn/pdf)

---

## ✨ 核心特性 / Feature Highlights

| 模块 / Module | 中文说明 | English Description |
| :--- | :--- | :--- |
| **零上传隐私 & 离线 PWA** | 基于 Canvas + `pdf-lib` + `IndexedDB` 本地运行；静态导出自动生成 `sw.js`，首次加载后**断网可用**，无账号、无水印。 | Runs 100% client-side with zero server uploads. Static export generates `sw.js` for **offline PWA** usage—no signup, no watermarks. |
| **多形态印章编辑器** | 支持圆形、椭圆形、正方形、长方形、三角形；支持弧形/横排/竖排/方阵文字、五角星与自定义图标、防伪编码、日期、朱文/白文篆刻与斑驳印泥肌理。 | Supports circle, oval, square, rectangle & triangle seals with arc/horizontal/vertical/grid text, center icons, seal script (Yang/Yin carving), and distressed ink texture. |
| **实体红章拍照抠图** | 导入盖过章的纸质照片或扫描件，框选区域后自动提取红色印迹并去除底色，一键生成透明底电子章。 | Extract physical red-ink stamps from photos or scans (`extractRedSeal`), removing paper background into crisp transparent PNGs. |
| **2x 高清透明 PNG 导出** | 默认 2 倍分辨率导出透明背景 PNG，可直接插入 Word、WPS、Excel、PPT 或用于 PDF 盖章。 | Export 2x high-resolution transparent-background PNGs ready for Office documents, design tools, or PDF stamping. |
| **PDF 本地盖章与骑缝章** | 支持本地导入 PDF（最大 50MB）、自由拖拽定位、缩放与旋转、多页盖章，并支持将一枚印章按页序自动切割贴在每页右缘生成**骑缝章（契印 / 간인）**。 | Import PDFs (up to 50MB) locally to drag, scale, and rotate stamps across pages—including automated multi-page **cross-page edge seals (骑缝章 / 契印 / 간인)**. |
| **5 语种深度本土化模板** | 内置简/繁/英/日/韩界面与本土职场模板：含中文公章/合同/发票/财务/落款印、日本**認印/角印/日付印/請求書在中**、韩国**법인인감/사용인감/결재인/사업자명판**。 | Authentic regional presets across 5 languages: Chinese business & calligraphy chops, Japanese *Hanko / Kakunin / Hizuke-in*, Korean *Beobin-ingam / Gyeoljae-in*, and English rubber stamps. |

---

## 🛠️ 技术栈 / Tech Stack

- **框架 / Framework**: Next.js 15 (App Router + Static Export `output: "export"`), React 19, TypeScript
- **样式与图标 / Styling & Icons**: Tailwind CSS 4, Lucide React
- **状态与本地存储 / State & Storage**: Zustand, Dexie.js (`IndexedDB`), `LocalStorage`
- **PDF 与图形 / PDF & Graphics**: HTML5 Canvas API, `pdfjs-dist` (PDF rendering), `pdf-lib` (client-side PDF embedding & export)
- **离线能力 / Offline**: Custom static precache Service Worker (`scripts/generate-service-worker.cjs`)

---

## 🚀 快速开始 / Quick Start

### 1. 安装依赖 / Install Dependencies

```bash
npm install
```

### 2. 启动开发服务 / Development Server

```bash
npm run dev
```

访问 [http://localhost:3001](http://localhost:3001) 即可在本地体验。

### 3. 构建静态产物 / Static Build (Outputs to `out/`)

```bash
npm run build
```

构建脚本会自动完成以下工作：
1. `prebuild`: 预渲染内置印章模板缩略图至 `public/previews/`
2. `next build`: 静态导出纯前端产物至 `out/`
3. `generate-service-worker.cjs`: 为 `out/` 下所有页面与资源生成离线预缓存 `out/sw.js`

你可以直接将 `out/` 目录托管至 **Cloudflare Pages、Vercel、GitHub Pages、Netlify 或任意 Nginx 静态服务器**，无需任何后端服务。

### 4. 代码检查与测试 / Lint & Tests

```bash
npm run lint
npm test
```

- `tests/pdf-export.cjs`: 验证 PDF 盖章坐标、旋转角度、编辑还原与多页骑缝章分割导出逻辑
- `tests/seal-render.cjs`: 验证圆形/椭圆弧形文字、导入图片印章、白文阴刻与古印界格渲染逻辑

---

## 📁 目录结构 / Project Structure

```text
├── assets/fonts/           # 篆书字体源文件 (Seal script font source)
├── public/                 # 静态资源（应用图标、分段字体、预渲染模板图、pdf.worker 等）
├── scripts/                # 构建脚本（缩略图预渲染、Service Worker 生成、字体分片）
├── src/
│   ├── app/                # Next.js App Router 页面与布局（首页、印章管理、PDF 管理、编辑器、设置、关于）
│   ├── components/         # 业务组件（印章编辑器、PDF 签章台、预览与共享导航）
│   ├── hooks/              # i18n 与主题 Hooks
│   ├── lib/                # 印章 Canvas 引擎、模板预设、红章抠图、PDF 处理与 IndexedDB 存储
│   ├── locales/            # 5 种语言本地化文案 (zh-CN / zh-TW / en / ja / ko)
│   ├── store/              # Zustand 状态管理
│   ├── types/              # TypeScript 类型定义
│   └── utils/              # 日期、字体与样式工具
└── tests/                  # Node 单元测试脚本
```

---

## ⚠️ 合规与免责声明 / Compliance & Disclaimer

- **中文声明**：本工具仅用于设计排版演示、个人姓名/书法落款印章制作，以及经合法授权的企业内部电子文档签署。**严禁使用本工具伪造国家机关、企事业单位或他人印章等任何违法用途。** 如涉及需要法定数字证书（CA）与时间戳认证的正式法律文件，请使用符合当地电子签名法律法规的权威签章服务。
- **English Notice**: This tool is intended strictly for design mockups, personal name or calligraphy chops, and legally authorized internal document workflows. **Forging government, corporate, or third-party seals is strictly prohibited.** For legally binding cryptographic e-signatures, please use a qualified certificate-based signature provider.

---

## 🤝 交流与贡献 / Contributing & Contact

欢迎提交 Issue 或 Pull Request 来改进印章排版、多语言模板或移动端体验！

- **GitHub**: [https://github.com/youyinian288/EasySeal](https://github.com/youyinian288/EasySeal)
- **Maintainer**: `youyinian288`
- **Email**: [youyinian288@gmail.com](mailto:youyinian288@gmail.com)

## 📄 开源协议 / License

本项目基于 [MIT License](./LICENSE) 开源。
