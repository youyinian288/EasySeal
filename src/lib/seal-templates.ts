import { englishTemplates, officeTemplates } from "./office-seal-templates";
import type { LanguageCode } from "@/store/useSettingStore";
import type { SealTemplate } from "@/types";
import type { SealShape, TextConfig } from "@/types/seal";

const company = "超级酷炫科技有限公司";
const companyTC = "超級酷炫科技有限公司";
const number = "1234567890102";
const taxId = "9142XXXXXXXXXX88";

interface Preset {
  name: string;
  nameKey: string;
  main?: string;
  sub?: string;
  code?: string;
  detail?: string;
  star?: boolean;
  inverted?: boolean;
  vertical?: boolean;
  portrait?: boolean;
  column?: boolean;
  fontFamily?: string;
  fontSize?: number;
  width?: number;
  height?: number;
  borderWidth?: number;
  color?: string;
  carvingStyle?: "yang" | "yin";
  frameStyle?: "single" | "outerBorder" | "grid";
  distressed?: boolean;
}

function templates(type: SealShape, presets: Preset[]): SealTemplate[] {
  return presets.map(p => {
    const curved = type === "circle" || type === "oval";
    const width = p.width ?? (type === "oval" ? 500 : p.portrait ? (p.fontFamily === "EBAS" ? 154 : 240) : p.fontFamily === "EBAS" ? 320 : 400);
    const height = p.height ?? (type === "oval" ? 300 : type === "rectangle" ? (p.portrait ? (p.fontFamily === "EBAS" ? 320 : 360) : 160) : type === "triangle" ? 346 : p.fontFamily === "EBAS" ? 320 : 400);
    const defaultFont = p.fontFamily ?? "SimSun";
    const text = (fontSize: number, layout: TextConfig["layout"], fontFamily = defaultFont): TextConfig =>
      ({ fontSize, fontFamily, layout, offsetY: 0, wordSpacing: 0 });
    const mainLayout = p.column ? "column" : p.vertical ? "vertical" : curved ? "upperArc" : "line";
    const mainFontSize = p.fontSize ?? (curved ? 36 : p.vertical ? (p.portrait ? 42 : 86) : 52);
    const color = p.color ?? "#c52d2c";
    return {
      name: p.name, nameKey: p.nameKey, type,
      config: {
        width, height, borderWidth: p.borderWidth ?? (curved ? 10 : 6), color, borderColor: color,
        mainText: p.main ?? company, subText: p.sub ?? "", code: p.code, date: p.detail,
        mainTextConfig: { ...text(mainFontSize, mainLayout), wordSpacing: p.fontFamily === "EBAS" ? 0 : curved ? 5 : 2 },
        subTextConfig: text(curved ? 30 : 32, "line"),
        codeConfig: text(20, curved ? "lowerArc" : "line", "Arial"),
        dateConfig: text(18, "line", "Arial"),
        centerIcon: p.star ? "star" : "none", centerIconSize: 52, inverted: p.inverted,
        dividers: type === "triangle" && Boolean(p.sub),
        carvingStyle: p.carvingStyle,
        frameStyle: p.frameStyle,
        distressed: p.distressed,
      },
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
  });
}

function buildChineseTemplates(traditional: boolean): SealTemplate[] {
  const t = <T extends string>(sc: T, tc: T): T => (traditional ? tc : sc);
  const comp = traditional ? companyTC : company;
  const vermilion = "#bc392a";
  return [
    ...templates("circle", [
      { nameKey: "contractWithCode", name: t("合同章 · 带编号", "合同章 · 帶編號"), main: comp, sub: t("合同专用章", "合同專用章"), code: number, star: true },
      { nameKey: "contract", name: t("合同专用章", "合同專用章"), main: comp, sub: t("合同专用章", "合同專用章"), star: true },
      { nameKey: "companyWithCode", name: t("公司章 · 带编号", "公司章 · 帶編號"), main: comp, code: number, star: true },
      { nameKey: "company", name: "公司公章", main: comp, star: true },
      { nameKey: "roundLeisureYang", name: t("圆形闲章", "圓形閒章"), main: t("清风", "清風"), vertical: true, fontFamily: "EBAS", fontSize: 84, width: 240, height: 240, borderWidth: 8, color: vermilion, carvingStyle: "yang", distressed: true },
      { nameKey: "roundLeisureYin", name: t("白文圆章", "白文圓章"), main: "吉祥", vertical: true, fontFamily: "EBAS", fontSize: 84, width: 240, height: 240, borderWidth: 8, color: vermilion, carvingStyle: "yin", distressed: true },
    ]),
    ...templates("oval", [
      { nameKey: "invoiceTaxId", name: t("发票章 · 税号", "發票章 · 稅號"), main: comp, sub: t("发票专用章", "發票專用章"), detail: taxId },
      { nameKey: "invoiceTaxIdCode", name: t("发票章 · 税号与编号", "發票章 · 稅號與編號"), main: comp, sub: t("发票专用章", "發票專用章"), detail: taxId, code: number },
      { nameKey: "ovalContractWithCode", name: t("椭圆合同章 · 带编号", "橢圓合同章 · 帶編號"), main: comp, sub: t("合同专用章", "合同專用章"), code: number, star: true },
      { nameKey: "ovalContract", name: t("椭圆合同章", "橢圓合同章"), main: comp, sub: t("合同专用章", "合同專用章"), star: true },
      { nameKey: "ovalCompanyWithCode", name: t("椭圆公司章 · 带编号", "橢圓公司章 · 帶編號"), main: comp, code: number, star: true },
      { nameKey: "ovalCompany", name: t("椭圆公司章", "橢圓公司章"), main: comp, star: true },
    ]),
    ...templates("triangle", [
      { nameKey: "inspection", name: t("检验章", "檢驗章"), main: t("检", "檢") },
      { nameKey: "void", name: t("作废章", "作廢章"), main: t("作废", "作廢"), inverted: true },
      { nameKey: "qualified", name: "合格章", main: "合格", sub: t("质检员", "質檢員") },
      { nameKey: "invertedQualified", name: "倒三角合格章", main: "合格", sub: t("质检员", "質檢員"), inverted: true },
      { nameKey: "qcDate", name: t("质检日期章", "質檢日期章"), main: "QC", sub: "不合格", detail: "2020.09.10" },
      { nameKey: "qcInspectorCode", name: t("质检员编号章", "質檢員編號章"), main: "合格", sub: t("质检员", "質檢員"), code: "01", inverted: true },
    ]),
    ...templates("square", [
      { nameKey: "nameSquare", name: "姓名方章", main: "某某某印", vertical: true },
      { nameKey: "nameSquareWithCode", name: t("姓名方章 · 带编号", "姓名方章 · 帶編號"), main: "某某某印", vertical: true, code: number },
      { nameKey: "sealScriptYang", name: t("篆体朱文", "篆體朱文"), main: t("陈明之印", "陳明之印"), vertical: true, fontFamily: "EBAS", fontSize: 76, borderWidth: 6, color: vermilion, carvingStyle: "yang", frameStyle: "single", distressed: true },
      { nameKey: "sealScriptYin", name: t("篆体白文", "篆體白文"), main: t("林清风印", "林清風印"), vertical: true, fontFamily: "EBAS", fontSize: 76, borderWidth: 5, color: vermilion, carvingStyle: "yin", frameStyle: "outerBorder", distressed: true },
      { nameKey: "sealScriptThreeChar", name: "三字名章", main: t("沈文渊", "沈文淵"), vertical: true, fontFamily: "EBAS", fontSize: 76, borderWidth: 5, color: vermilion, carvingStyle: "yin", frameStyle: "single", distressed: true },
      { nameKey: "sealScriptFirm", name: "商行方章", main: t("明远商行之印", "明遠商行之印"), vertical: true, fontFamily: "EBAS", fontSize: 68, borderWidth: 6, color: vermilion, carvingStyle: "yang", frameStyle: "outerBorder", distressed: true },
      { nameKey: "sealScriptGrid", name: t("古印界格", "古印界格"), main: t("书画珍赏印", "書畫珍賞印"), vertical: true, fontFamily: "EBAS", fontSize: 72, borderWidth: 5, color: vermilion, carvingStyle: "yin", frameStyle: "grid", distressed: true },
      { nameKey: "sealScriptAuspicious", name: t("吉语白文", "吉語白文"), main: "吉祥如意", vertical: true, fontFamily: "EBAS", fontSize: 76, borderWidth: 5, color: vermilion, carvingStyle: "yin", frameStyle: "grid", distressed: true },
      { nameKey: "sealScriptSignature", name: t("书画落款", "書畫落款"), main: t("静观自得", "靜觀自得"), vertical: true, fontFamily: "EBAS", fontSize: 76, borderWidth: 6, color: vermilion, carvingStyle: "yang", frameStyle: "outerBorder", distressed: true },
    ]),
    ...templates("rectangle", [
      { nameKey: "nameStrip", name: t("姓名条章", "姓名條章"), main: "某某某" },
      { nameKey: "phoneStrip", name: t("电话条章", "電話條章"), main: "某某某", code: t("电话:1234567890102", "電話:1234567890102") },
      { nameKey: "finance", name: t("财务专用章", "財務專用章"), main: comp + t("财务专用章", "財務專用章"), vertical: true, portrait: true },
      { nameKey: "financeWithCode", name: t("财务章 · 带编号", "財務章 · 帶編號"), main: comp + t("财务专用章", "財務專用章"), vertical: true, portrait: true, code: number },
      { nameKey: "leisureRectYin", name: "引首白文", main: t("清风", "清風"), column: true, portrait: true, fontFamily: "EBAS", fontSize: 74, borderWidth: 5, color: vermilion, carvingStyle: "yin", frameStyle: "outerBorder", distressed: true },
      { nameKey: "leisureRectYang", name: t("引首闲章", "引首閒章"), main: "得大自在", column: true, portrait: true, width: 128, height: 320, fontFamily: "EBAS", fontSize: 64, borderWidth: 5, color: vermilion, carvingStyle: "yang", frameStyle: "single", distressed: true },
    ]),
  ].map((template, idx) => ({ ...template, id: (traditional ? 3000 : 0) + idx }));
}

export const sealTemplates: SealTemplate[] = buildChineseTemplates(false);
const traditionalSealTemplates: SealTemplate[] = buildChineseTemplates(true);

const cachedJapaneseTemplates: SealTemplate[] = officeTemplates("ja");
const cachedKoreanTemplates: SealTemplate[] = officeTemplates("ko");
const cachedEnglishTemplates: SealTemplate[] = englishTemplates();

export function getTemplateById(id: number, language: LanguageCode = "zh-CN"): SealTemplate | null {
  return getAllTemplates(language).find(template => template.id === id)
    ?? sealTemplates.find(template => template.id === id)
    ?? null;
}

export function getAllTemplates(language: LanguageCode = "zh-CN"): SealTemplate[] {
  if (language === "ja") return cachedJapaneseTemplates;
  if (language === "ko") return cachedKoreanTemplates;
  if (language === "en") return cachedEnglishTemplates;
  if (language === "zh-TW") return traditionalSealTemplates;
  return sealTemplates;
}
