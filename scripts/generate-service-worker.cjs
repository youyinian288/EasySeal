/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS build script */
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const out = path.join(__dirname, "..", "out");
const publicDir = path.join(__dirname, "..", "public");
const workerSource = fs.readFileSync(path.join(__dirname, "service-worker.js"), "utf8");

function filesIn(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? filesIn(file) : [file];
  });
}

// The export serves foo.html at /foo and its App Router payload at /foo.txt.
const entries = new Map();
const pages = filesIn(out)
  .map((file) => path.relative(out, file))
  .filter((file) => file.endsWith(".html") && file !== "404.html" &&
    !fs.existsSync(path.join(publicDir, file)))
  .sort();

for (const page of pages) {
  const stem = page.slice(0, -".html".length);
  entries.set(stem === "index" ? "/" : `/${stem}`, page);
  entries.set(`/${stem}.txt`, `${stem}.txt`);
}

for (const route of ["/", "/seals", "/seal-editor", "/pdf", "/pdf-signer"]) {
  if (!entries.has(route)) throw new Error(`Missing offline page: ${route}`);
}

const assets = [
  "manifest.webmanifest",
  "icon.png",
  "favicon.ico",
  "apple-icon.png",
  "icon-512.png",
  "pdf.worker.min.js",
  ...["_next/static", "fonts/ebas", "previews", "examples"].flatMap((dir) =>
    filesIn(path.join(out, dir)).map((file) => path.relative(out, file)),
  ),
  ...fs.readdirSync(out).filter((file) => /^logo-.+\.webp$/.test(file)),
].sort();

for (const asset of assets) entries.set(`/${asset}`, asset);

const hash = createHash("sha256").update(workerSource);
let bytes = 0;
for (const [url, file] of entries) {
  const contents = fs.readFileSync(path.join(out, file));
  hash.update(JSON.stringify([url, contents.length])).update(contents);
  bytes += contents.length;
}

const config = {
  version: hash.digest("hex").slice(0, 16),
  paths: [...entries.keys()],
};
const worker = workerSource.replace("/* precache config */ null", JSON.stringify(config));
fs.writeFileSync(path.join(out, "sw.js"), worker);
console.log(`[service-worker] ${entries.size} resources, ${(bytes / 1024 ** 2).toFixed(1)} MiB before transfer compression`);
