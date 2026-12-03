/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const ts = require('typescript');
const path = require('node:path');
const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request.startsWith('@/')) {
    const resolved = path.join(process.cwd(), 'src', request.slice(2)) + '.ts';
    const mod = new Module(resolved, parent);
    mod.filename = resolved;
    mod.paths = Module._nodeModulePaths(process.cwd());
    mod._compile(ts.transpileModule(fs.readFileSync(resolved, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, resolved);
    return mod.exports;
  }
  return origLoad.call(this, request, parent, isMain);
};
const file = process.cwd() + '/src/lib/seal.ts';
const compiled = new Module(file, module);
compiled.filename = file;
compiled.paths = Module._nodeModulePaths(process.cwd());
compiled._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, file);
const positions = [];
const ctx = { save() {}, restore() {}, beginPath() {}, arc() {}, stroke() {}, rotate() {}, fillText() {}, measureText() { return { width: 16 }; }, translate(x, y) { positions.push({ x, y }); } };
const textConfig = { fontFamily: 'sans-serif', fontSize: 16, offsetY: 0 };
compiled.exports.drawSeal(ctx, { type: 'circle', config: { width: 200, height: 200, borderWidth: 5, borderColor: 'red', color: 'red', mainText: '上', subText: '下', mainTextConfig: textConfig, subTextConfig: textConfig, centerIcon: 'none', centerIconSize: 0 } });
assert.equal(positions.length, 2);
assert.ok(Math.abs(positions[0].x - 100) < 0.001 && positions[0].y < 100, '主文字居中于上方');
assert.ok(Math.abs(positions[1].x - 100) < 0.001 && positions[1].y > 100, '副文字居中于下方');
console.log('圆形印章上下文字位置正确');
positions.length = 0;
ctx.ellipse = () => {};
compiled.exports.drawSeal(ctx, { type: 'oval', config: { width: 400, height: 200, borderWidth: 5, borderColor: 'red', color: 'red', mainText: '一二三', subText: '', mainTextConfig: { ...textConfig, fontSize: 30 }, subTextConfig: textConfig, centerIcon: 'none', centerIconSize: 0 } });
assert.equal(positions.length, 3);
const left = positions[0], middle = positions[1], right = positions[2];
assert.ok(left.x < middle.x && middle.x < right.x, '椭圆文字从左到右排列');
assert.ok(Math.abs(middle.x - 200) < 0.001, '椭圆文字居中');
assert.ok(Math.abs(((left.x - 200) / 169.5) ** 2 + ((left.y - 100) / 69.5) ** 2 - 1) < 0.001, '椭圆文字沿椭圆路径排列');
console.log('椭圆印章文字路径正确');
positions.length = 0;
ctx.measureText = () => ({ width: 30 });
compiled.exports.drawSeal(ctx, { type: 'circle', config: { width: 400, height: 400, borderWidth: 10, borderColor: 'red', color: 'red', mainText: '中文', subText: '', mainTextConfig: { ...textConfig, fontSize: 30, spacing: 0 }, subTextConfig: textConfig, centerIcon: 'none', centerIconSize: 0 } });
assert.ok(positions[1].x - positions[0].x > 29, '中文字距使用实际字宽，避免重叠');
console.log('弧形文字按实际字宽排列');
let importedDraw;
ctx.drawImage = (...args) => { importedDraw = args; };
const importedImage = {};
compiled.exports.drawSeal(ctx, { type: 'imported', config: { width: 320, height: 160 } }, importedImage);
assert.deepEqual(importedDraw, [importedImage, 0, 0, 320, 160], '导入印章按配置尺寸绘制原图');
console.log('导入图片印章绘制正确');
positions.length = 0;
Object.assign(ctx, { scale() {}, rect() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {} });
compiled.exports.drawSeal(ctx, { type: 'circle', config: {
  width: 400, height: 400, borderWidth: 24, mainText: '上', subText: '合',
  mainTextConfig: textConfig, subTextConfig: { ...textConfig, fontSize: 36 },
  code: '1', codeConfig: { ...textConfig, fontSize: 20 },
  date: '日', dateConfig: { ...textConfig, fontSize: 18, offsetY: 30 },
  centerIcon: 'star', centerIconSize: 96
} });
const [, subtitle, serial, date, star] = positions;
assert.ok(subtitle.y - 18 > star.y + 48, '副文避开五角星');
assert.ok(date.y - 9 > subtitle.y + 18, '日期与副文分行');
assert.ok(serial.y - 10 > date.y + 9, '底弧编号避开日期');
assert.ok(serial.y + 10 < 400 - 36, '编号与边框留白');

// 验证阴刻（白文）与古印界格渲染
const ops = [];
const yinCtx = {
  save() {}, restore() {}, beginPath() {}, arc() {}, stroke() {}, rotate() {},
  fillText() {}, measureText() { return { width: 20 }; }, translate() {}, scale() {},
  rect() {}, moveTo() { ops.push('moveTo'); }, lineTo() { ops.push('lineTo'); }, closePath() {}, fill() {},
  fillRect() { ops.push('fillRect'); }, strokeRect() { ops.push('strokeRect'); },
  set globalCompositeOperation(v) { ops.push(`comp:${v}`); },
};
compiled.exports.drawSeal(yinCtx, {
  type: 'square',
  config: {
    width: 320, height: 320, borderWidth: 5, borderColor: '#bc392a', color: '#bc392a',
    mainText: '吉祥如意', subText: '',
    mainTextConfig: { fontFamily: 'EBAS', fontSize: 76, layout: 'vertical', offsetY: 0 },
    subTextConfig: textConfig, centerIcon: 'none', centerIconSize: 0,
    carvingStyle: 'yin', frameStyle: 'grid',
  },
});
assert.ok(ops.includes('strokeRect'), '古印外框已绘制');
assert.ok(ops.includes('fillRect'), '白文实心底已绘制');
assert.ok(ops.includes('comp:destination-out'), '白文镂空使用 destination-out');
assert.ok(ops.includes('moveTo') && ops.includes('lineTo'), '古印界格线已绘制');
console.log('白文阴刻与古印界格渲染正确');
