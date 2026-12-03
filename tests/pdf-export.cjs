/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const ts = require("typescript");
const { PDFDocument, PDFName, degrees, rgb } = require("pdf-lib");
const { createCanvas, loadImage } = require("canvas");
const pdfjs = require("pdfjs-dist/legacy/build/pdf.js");

const filename = require.resolve("../src/lib/pdf.ts");
const mod = new Module(filename, module);
mod.filename = filename;
mod.paths = Module._nodeModulePaths(process.cwd());
mod._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, filename);
const { createCrossPageSealPlacements, exportPdfWithSeals, openPdfForEditing } = mod.exports;

async function render(bytes, pageNumber = 1, intent = "display") {
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(bytes) });
  try {
    const doc = await loadingTask.promise;
    const page = await doc.getPage(pageNumber);
    const viewport = page.getViewport({ scale: 1 });
    const canvas = createCanvas(viewport.width, viewport.height);
    const ctx = canvas.getContext("2d");
    await page.render({ canvasContext: ctx, viewport, intent }).promise;
    return ctx;
  } finally {
    await loadingTask.destroy();
  }
}

function pixel(ctx, x, y) {
  return Array.from(ctx.getImageData(x, y, 1, 1).data);
}

const stamp = createCanvas(10, 10);
const stampContext = stamp.getContext("2d");
stampContext.fillStyle = "red";
stampContext.fillRect(0, 0, 10, 10);
const imageUrl = stamp.toDataURL();
const placement = {
  id: "1",
  sealId: 1,
  pageIndex: 0,
  position: { x: 40, y: 50 },
  size: { width: 60, height: 40 },
  rotation: 0,
  opacity: 1,
};

async function main() {
  for (const rotation of [0, 90, 180, 270]) {
    const doc = await PDFDocument.create();
    const page = doc.addPage([400, 300]);
    page.setCropBox(20, 30, 320, 220);
    page.setRotation(degrees(rotation));
    const pdf = await exportPdfWithSeals(new Blob([await doc.save()]), [placement], new Map([[1, imageUrl]]));
    assert.deepEqual(pixel(await render(pdf), 70, 70), [255, 0, 0, 255], `page rotation ${rotation}`);
  }

  const doc = await PDFDocument.create();
  const first = doc.addPage([320, 220]);
  first.drawRectangle({ x: 0, y: 0, width: 20, height: 20, color: rgb(0, 0, 1) });
  first.node.addAnnot(doc.context.register(doc.context.obj({
    Type: "Annot", Subtype: "Link", Rect: [0, 0, 20, 20],
    A: { S: "GoTo", D: [first.ref, PDFName.of("Fit")] },
  })));
  doc.addPage([320, 220]);
  const source = new Blob([await doc.save()]);
  assert.equal((await openPdfForEditing(source)).baseFile, source);

  const secondPlacement = { ...placement, id: "2", pageIndex: 1 };
  const exported = await exportPdfWithSeals(source, [placement, secondPlacement], new Map([[1, imageUrl]]));
  assert.deepEqual(pixel(await render(exported, 2, "print"), 70, 70), [255, 0, 0, 255]);

  const reopened = await openPdfForEditing(new Blob([exported]));
  assert.deepEqual(reopened.placements, [
    { ...placement, imageUrl },
    { ...secondPlacement, imageUrl },
  ]);
  const baseBytes = await reopened.baseFile.arrayBuffer();
  const baseCanvas = await render(baseBytes);
  assert.deepEqual(pixel(baseCanvas, 70, 70), [255, 255, 255, 255]);
  assert.deepEqual(pixel(baseCanvas, 10, 210), [0, 0, 255, 255]);
  const baseDoc = await PDFDocument.load(baseBytes);
  assert.equal(baseDoc.getPage(0).node.Annots().size(), 1);
  assert.equal(baseDoc.getPage(1).node.Annots().size(), 0);

  const moved = {
    ...reopened.placements[0],
    position: { x: 160, y: 90 },
    size: { width: 70, height: 30 },
    rotation: 90,
    opacity: 0.5,
  };
  // A reopened stamp can be saved with an empty local seal library.
  const resaved = await exportPdfWithSeals(reopened.baseFile, [moved], new Map());
  const movedCanvas = await render(resaved);
  assert.deepEqual(pixel(movedCanvas, 70, 70), [255, 255, 255, 255]);
  assert.equal(pixel(movedCanvas, 195, 130)[1], 127);
  assert.deepEqual(pixel(movedCanvas, 220, 105), [255, 255, 255, 255]);
  assert.deepEqual(pixel(await render(resaved, 2), 70, 70), [255, 255, 255, 255]);

  const reopenedAgain = await openPdfForEditing(new Blob([resaved]));
  assert.deepEqual(reopenedAgain.placements, [moved]);
  assert.equal(
    (await PDFDocument.load(await reopenedAgain.baseFile.arrayBuffer())).context.enumerateIndirectObjects().length,
    baseDoc.context.enumerateIndirectObjects().length,
  );

  const cleared = await exportPdfWithSeals(reopenedAgain.baseFile, [], new Map());
  assert.deepEqual((await openPdfForEditing(new Blob([cleared]))).placements, []);
  assert.deepEqual(pixel(await render(cleared), 195, 105), [255, 255, 255, 255]);
  console.log("PDF stamp rendering, rotation, and edit/export round trip passed");

  const multi = await PDFDocument.create();
  multi.addPage([320, 220]);
  const rotated = multi.addPage([350, 280]);
  rotated.setCropBox(20, 30, 300, 230);
  rotated.setRotation(degrees(90));
  multi.addPage([280, 260]);
  const sizes = [{ width: 320, height: 220 }, { width: 230, height: 300 }, { width: 280, height: 260 }];
  const striped = createCanvas(13, 10);
  const ink = striped.getContext("2d");
  const colors = [[255, 0, 0, 255], [0, 128, 0, 255], [0, 0, 255, 255]];
  for (const [index, color] of ["red", "green", "blue"].entries()) {
    ink.fillStyle = color;
    ink.fillRect(index * 4, 2, index === 2 ? 5 : 4, 8);
  }
  global.document = { createElement: () => createCanvas(1, 1) };
  assert.throws(() => createCrossPageSealPlacements(striped, striped, sizes.slice(0, 1), 1), /at least two/);
  const strips = createCrossPageSealPlacements(striped, striped, sizes, 1);
  assert.equal(new Set(strips.map(p => p.crossPageSealId)).size, 1);
  assert.ok(strips[0].crossPageSealId);
  assert.equal(new Set(strips.map(p => p.id)).size, 3);
  for (const [index, p] of strips.entries()) {
    assert.equal(p.pageIndex, index);
    assert.equal(p.position.x + p.size.width, sizes[index].width);
    assert.equal(p.position.y, strips[0].position.y);
  }
  assert.deepEqual(await Promise.all(strips.map(async p => (await loadImage(p.imageUrl)).width)), [4, 4, 5]);

  const multiExport = await exportPdfWithSeals(new Blob([await multi.save()]), strips, new Map());
  for (const [index, page] of sizes.entries()) {
    const canvas = await render(multiExport, index + 1, "print");
    assert.deepEqual(pixel(canvas, page.width - 12, 105), colors[index]);
    assert.deepEqual(pixel(canvas, page.width - 12, 68), [255, 255, 255, 255], "transparent part of the strip");
    assert.deepEqual(pixel(canvas, page.width - 50, 100), [255, 255, 255, 255], "uncovered part of page");
  }
  const multiReopened = await openPdfForEditing(new Blob([multiExport]));
  assert.deepEqual(multiReopened.placements, strips);
  console.log("Cross-page seal slicing, right-edge placement, print rendering, and edit round trip passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
