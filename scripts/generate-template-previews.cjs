#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * 构建期将所有内置模板预渲染为高质量透明 PNG 静态缩略图。
 * 输出目录：public/previews/{locale}/{id}.png
 * 运行方式：node scripts/generate-template-previews.cjs
 */
const fs = require("fs");
const path = require("path");
const Module = require("module");
const ts = require("typescript");
const { createCanvas, registerFont } = require("canvas");

const ROOT = path.join(__dirname, "..");
const OUT_DIR = path.join(ROOT, "public", "previews");

// 注册篆书字体母包供 node-canvas 离线渲染
const EBAS_TTF = path.join(ROOT, "assets", "fonts", "ebas927.ttf");
if (fs.existsSync(EBAS_TTF)) {
  registerFont(EBAS_TTF, { family: "EBAS" });
}

function resolveTs(targetPath) {
  if (fs.existsSync(targetPath)) return targetPath;
  if (fs.existsSync(targetPath + ".ts")) return targetPath + ".ts";
  if (fs.existsSync(targetPath + ".tsx")) return targetPath + ".tsx";
  if (fs.existsSync(path.join(targetPath, "index.ts"))) return path.join(targetPath, "index.ts");
  return null;
}

// 拦截 Module._load 支持 TS 和 @/ 别名以及相对路径补全 .ts
const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  let target = null;
  if (request.startsWith("@/")) {
    target = resolveTs(path.join(ROOT, "src", request.slice(2)));
  } else if (request.startsWith("./") || request.startsWith("../")) {
    const fromDir = parent ? path.dirname(parent.filename) : ROOT;
    target = resolveTs(path.resolve(fromDir, request));
  }

  if (target && (target.endsWith(".ts") || target.endsWith(".tsx"))) {
    const mod = new Module(target, parent);
    mod.filename = target;
    mod.paths = Module._nodeModulePaths(path.dirname(target));
    const content = fs.readFileSync(target, "utf8");
    const transpiled = ts.transpileModule(content, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    mod._compile(transpiled, target);
    return mod.exports;
  }

  return origLoad.call(this, request, parent, isMain);
};

const { drawSeal } = require("../src/lib/seal.ts");
const { getAllTemplates } = require("../src/lib/seal-templates.ts");

const LOCALES = ["zh-CN", "zh-TW", "ja", "ko", "en"];
const TARGET_SIZE = 224; // 2x preview for 112px display

async function main() {
  let count = 0;
  for (const locale of LOCALES) {
    const localeDir = path.join(OUT_DIR, locale);
    fs.mkdirSync(localeDir, { recursive: true });
    const templates = getAllTemplates(locale);

    for (const template of templates) {
      if (template.id === undefined) continue;
      const { width, height } = template.config;
      const scale = Math.min(TARGET_SIZE / width, TARGET_SIZE / height);
      const renderW = Math.max(1, Math.round(width * scale));
      const renderH = Math.max(1, Math.round(height * scale));

      const canvas = createCanvas(TARGET_SIZE, TARGET_SIZE);
      const ctx = canvas.getContext("2d");

      // 缩放并居中绘制
      ctx.save();
      const offsetX = (TARGET_SIZE - renderW) / 2;
      const offsetY = (TARGET_SIZE - renderH) / 2;
      ctx.translate(offsetX, offsetY);
      ctx.scale(scale, scale);
      drawSeal(ctx, template);
      ctx.restore();

      const outPath = path.join(localeDir, `${template.id}.png`);
      const buffer = canvas.toBuffer("image/png");
      fs.writeFileSync(outPath, buffer);
      count++;
    }
  }

  console.log(`[generate-template-previews] 成功预渲染 ${count} 个印章模板静态图至 public/previews/`);
}

main().catch((err) => {
  console.error("生成印章模板静态预览失败:", err);
  process.exit(1);
});
