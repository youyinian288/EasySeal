import type { SealConfig, SealShape, SealTemplate, TextConfig } from "@/types/seal";
import { sealFonts } from "../utils/fontUtils";

const catalogs = {
  ja: {
    company: "青葉株式会社", names: ["佐藤", "鈴木", "高橋", "田中"],
    departments: ["総務部", "経理部", "営業部"],
    squares: ["青葉株式会社之印", "青葉書房", "営業部印", "山田太郎"],
    statuses: ["確認済", "受付済", "処理済", "領収済", "検収済", "至急", "社外秘", "入金済", "照合済", "極秘", "原本", "写し", "回覧", "要返信", "親展", "再提出"],
    inspection: "検",
  },
  ko: {
    company: "한빛주식회사", names: ["김민수", "이서연", "박지훈", "최유진"],
    departments: ["총무팀", "회계팀", "영업팀"],
    squares: ["김민수인", "한빛상사", "대표이사", "인사팀", "한빛재단직인", "한빛교육원장인"],
    statuses: ["결재", "접수", "검토완료", "승인", "반려", "재검토", "대외비", "지급 완료", "확인", "긴급", "처리완료", "사본", "원본대조필"],
    inspection: "검수",
  },
};

export function officeTemplates(language: keyof typeof catalogs, today = new Date()): SealTemplate[] {
  const ja = language === "ja";
  const catalog = catalogs[language];
  const ink = ja ? "#bc392a" : "#ad272c";
  const { serif, sans } = sealFonts[language];
  const blue = "#235598";
  const black = "#242424";
  const date = [today.getFullYear(), today.getMonth() + 1, today.getDate()].map(n => String(n).padStart(2, "0")).join(".");
  const result: SealTemplate[] = [];
  function text(fontSize: number, layout: TextConfig["layout"] = "line", fontFamily = sans): TextConfig {
    return { layout, fontFamily, fontSize, offsetY: 0 };
  }
  function add(type: SealShape, name: string, mainText: string, mainTextConfig: TextConfig, options: Partial<SealConfig> = {}) {
    const config: SealConfig = {
      width: 320, height: 320, color: ink, borderColor: options.color ?? ink, borderWidth: 6,
      centerIcon: "none", centerIconSize: 50, mainText, mainTextConfig,
      subText: "", subTextConfig: text(40), codeConfig: text(26), dateConfig: text(28), ...options,
    };
    result.push({ type, name, config, id: (ja ? 1000 : 2000) + result.length,
      createdAt: today.toISOString(), updatedAt: today.toISOString() });
  }
  for (const name of catalog.names) {
    add("circle", name, name, text(ja ? 96 : 72, "column", ja ? serif : sans));
  }
  if (ja) {
    add("circle", "日付印", "総務部", text(46), { date, dateConfig: text(36), subText: "佐藤",
      subTextConfig: text(46, "line", serif), dateBand: true, dividers: true });
    for (const status of ["承認済", "承認", "確認", "済"]) add("circle", status, status, text(status.length === 1 ? 116 : 68));
    for (const phrase of ["請求書在中", "見積書在中", "納品書在中"]) {
      add("rectangle", "在中印 · " + phrase, phrase, text(48, "column"), { width: 110, height: 320, color: blue });
    }
    for (const phrase of ["簡易書留", "折曲厳禁", "取扱注意", "借方合計", "貸倒引当金", "PAID", "SAMPLE"]) {
      const english = /^[A-Z]+$/.test(phrase);
      const account = ["借方合計", "貸倒引当金"].includes(phrase);
      add("rectangle", phrase, phrase, text(46, "line", english ? "Arial" : account ? serif : sans),
        { height: 110, color: english ? blue : account ? black : ink });
    }
  } else {
    add("oval", "성명인 · 정하늘", "정하늘", text(72, "column", serif), { width: 170, height: 320 });
    add("circle", "결재인 · 이수진", "이수진", text(40), { width: 160, height: 160, borderWidth: 4 });
    for (const [name, company, innerRing] of [
      ["사용인감", "한빛주식회사", false], ["법인인감", "주식회사새봄", true],
    ] as const) {
      add("circle", name, company, { ...text(38, "upperArc"), wordSpacing: 21 },
        { subText: "대표이사", subTextConfig: text(48, "grid", serif), innerRing });
    }
    add("rectangle", "사업자명판", "한빛상사", text(40), { height: 182, color: blue,
      subText: "대표 김민수", subTextConfig: text(30), code: "등록번호 000-00-00000", codeConfig: text(22) });
    add("rectangle", "주소인", "한빛상사 총무팀", text(36), { height: 182, color: black, subText: "주소를 입력하세요", subTextConfig: text(26) });
    for (const [title, detail, color] of [["접수", "문서번호 001", ink], ["발송", "총무팀", blue]]) {
      add("rectangle", title + "인", title, text(40), { height: 182, subText: date, subTextConfig: text(30), code: detail, color });
    }
  }
  for (const department of catalog.departments) {
    add("oval", catalog.company + " · " + department, catalog.company, text(38, "upperArc"), {
      width: 400, height: 250, subText: department, subTextConfig: text(52),
    });
  }
  for (const title of catalog.squares) add("square", title, title, text(76, ja ? "vertical" : "grid", serif));
  for (const status of catalog.statuses) {
    add("rectangle", status, status, text(48), { height: status.length > 3 ? 108 : 140, borderWidth: status === "至急" ? 10 : 5 });
  }
  add("circle", catalog.company + " · " + catalog.statuses[1], catalog.company, text(30),
    { subText: catalog.statuses[1], subTextConfig: text(58) });
  add("triangle", catalog.inspection, catalog.inspection, text(64), { height: 278 });

  const sealScriptText = (fontSize: number, layout: TextConfig["layout"] = "vertical"): TextConfig =>
    ({ layout, fontFamily: "EBAS", fontSize, offsetY: 0, wordSpacing: 0, lineSpacing: 0 });
  const vermilion = "#bc392a";
  if (ja) {
    add("circle", "実印・篆書", "鈴木", sealScriptText(92, "vertical"), { width: 240, height: 240, borderWidth: 8, color: vermilion, carvingStyle: "yang", distressed: true });
    add("circle", "銀行印・篆書", "高橋", sealScriptText(92, "vertical"), { width: 240, height: 240, borderWidth: 8, color: vermilion, carvingStyle: "yang", distressed: true });
    add("square", "角印・篆書", "青葉株式会社之印", sealScriptText(68, "vertical"), { color: vermilion, borderWidth: 6, carvingStyle: "yang", frameStyle: "single", distressed: true });
    add("square", "白文角印", "朝日商事之印", sealScriptText(70, "vertical"), { color: vermilion, borderWidth: 5, carvingStyle: "yin", frameStyle: "outerBorder", distressed: true });
    add("square", "落款印・白文", "一期一会", sealScriptText(76, "vertical"), { color: vermilion, borderWidth: 5, carvingStyle: "yin", frameStyle: "grid", distressed: true });
    add("square", "雅号印・朱文", "雅印", sealScriptText(78, "vertical"), { color: vermilion, borderWidth: 6, carvingStyle: "yang", frameStyle: "outerBorder", distressed: true });
    add("rectangle", "引首印", "風月", sealScriptText(74, "column"), { width: 154, height: 320, borderWidth: 5, color: vermilion, carvingStyle: "yin", frameStyle: "outerBorder", distressed: true });
  } else {
    add("circle", "전서 개인인감", "金敏秀印", sealScriptText(68, "vertical"), { width: 240, height: 240, borderWidth: 8, color: vermilion, carvingStyle: "yang", distressed: true });
    add("square", "전서 음각인", "李瑞妍印", sealScriptText(76, "vertical"), { color: vermilion, borderWidth: 5, carvingStyle: "yin", frameStyle: "outerBorder", distressed: true });
    add("square", "전서 직인", "代表理事之印", sealScriptText(70, "vertical"), { color: vermilion, borderWidth: 6, carvingStyle: "yang", frameStyle: "outerBorder", distressed: true });
    add("square", "낙관 음각", "清風明月", sealScriptText(76, "vertical"), { color: vermilion, borderWidth: 5, carvingStyle: "yin", frameStyle: "grid", distressed: true });
    add("rectangle", "두인", "墨香", sealScriptText(74, "column"), { width: 154, height: 320, borderWidth: 5, color: vermilion, carvingStyle: "yin", frameStyle: "outerBorder", distressed: true });
  }

  return result;
}

export function englishTemplates(today = new Date()): SealTemplate[] {
  const red = "#c52d2c";
  const blue = "#235598";
  const green = "#1b7a43";
  const black = "#242424";
  const text = (fontSize: number, layout: TextConfig["layout"] = "line", fontFamily = "Arial"): TextConfig =>
    ({ layout, fontFamily, fontSize, offsetY: 0, wordSpacing: 1 });

  const items: Array<{ nameKey: string; name: string; type: SealShape; config: SealConfig }> = [
    {
      nameKey: "companyWithCode",
      name: "Company Seal · Numbered",
      type: "circle",
      config: {
        width: 400, height: 400, borderWidth: 10, color: red, borderColor: red,
        mainText: "ACME GLOBAL TECH INC.", subText: "", code: "NO. 202600188",
        mainTextConfig: text(26, "upperArc"), subTextConfig: text(24), codeConfig: text(20, "lowerArc"),
        dateConfig: text(18), centerIcon: "star", centerIconSize: 52,
      },
    },
    {
      nameKey: "contractWithCode",
      name: "Contract Seal · Numbered",
      type: "circle",
      config: {
        width: 400, height: 400, borderWidth: 10, color: red, borderColor: red,
        mainText: "ACME GLOBAL TECH INC.", subText: "CONTRACT", code: "VERIFIED 2026",
        mainTextConfig: text(26, "upperArc"), subTextConfig: text(24), codeConfig: text(20, "lowerArc"),
        dateConfig: text(18), centerIcon: "star", centerIconSize: 48,
      },
    },
    {
      nameKey: "company",
      name: "Company Seal",
      type: "circle",
      config: {
        width: 400, height: 400, borderWidth: 10, color: red, borderColor: red,
        mainText: "ACME GLOBAL TECH INC.", subText: "CORPORATE SEAL",
        mainTextConfig: text(26, "upperArc"), subTextConfig: text(24, "lowerArc"),
        codeConfig: text(20, "lowerArc"), dateConfig: text(18), centerIcon: "star", centerIconSize: 52,
      },
    },
    {
      nameKey: "invoiceTaxId",
      name: "Invoice Seal · Tax ID",
      type: "oval",
      config: {
        width: 500, height: 300, borderWidth: 10, color: red, borderColor: red,
        mainText: "ACME GLOBAL CORP.", subText: "INVOICE", date: "TAX ID 91-884201",
        mainTextConfig: text(26, "upperArc"), subTextConfig: text(26), codeConfig: text(18, "lowerArc"),
        dateConfig: text(18), centerIcon: "none", centerIconSize: 48,
      },
    },
    {
      nameKey: "ovalCompany",
      name: "Oval Company Seal",
      type: "oval",
      config: {
        width: 500, height: 300, borderWidth: 10, color: blue, borderColor: blue,
        mainText: "ACME GLOBAL CORP.", subText: "OFFICIAL",
        mainTextConfig: text(26, "upperArc"), subTextConfig: text(28), codeConfig: text(18, "lowerArc"),
        dateConfig: text(18), centerIcon: "star", centerIconSize: 44,
      },
    },
    {
      nameKey: "finance",
      name: "Finance Seal",
      type: "rectangle",
      config: {
        width: 360, height: 140, borderWidth: 6, color: blue, borderColor: blue,
        mainText: "FINANCE DEPT", subText: "AUTHORIZED",
        mainTextConfig: text(34), subTextConfig: text(22), codeConfig: text(18),
        dateConfig: text(18), centerIcon: "none", centerIconSize: 48,
      },
    },
    {
      nameKey: "nameSquare",
      name: "Name Square Seal",
      type: "square",
      config: {
        width: 320, height: 320, borderWidth: 8, color: red, borderColor: red,
        mainText: "ALEX", subText: "",
        mainTextConfig: text(64), subTextConfig: text(24), codeConfig: text(18),
        dateConfig: text(18), centerIcon: "none", centerIconSize: 48,
      },
    },
    {
      nameKey: "qualified",
      name: "Qualified Seal",
      type: "triangle",
      config: {
        width: 400, height: 346, borderWidth: 6, color: green, borderColor: green,
        mainText: "PASS", subText: "QC",
        mainTextConfig: text(44), subTextConfig: text(28), codeConfig: text(18),
        dateConfig: text(18), centerIcon: "none", centerIconSize: 48, dividers: true,
      },
    },
    {
      nameKey: "void",
      name: "Void Seal",
      type: "triangle",
      config: {
        width: 400, height: 346, borderWidth: 6, color: red, borderColor: red,
        mainText: "VOID", subText: "",
        mainTextConfig: text(48), subTextConfig: text(24), codeConfig: text(18),
        dateConfig: text(18), centerIcon: "none", centerIconSize: 48, inverted: true,
      },
    },
    ...[
      { name: "APPROVED", color: green },
      { name: "CONFIDENTIAL", color: red },
      { name: "PAID", color: blue },
      { name: "RECEIVED", color: blue },
      { name: "URGENT", color: red },
      { name: "DRAFT", color: black },
      { name: "SAMPLE", color: black },
    ].map(({ name, color }) => ({
      nameKey: "",
      name,
      type: "rectangle" as SealShape,
      config: {
        width: 360, height: 120, borderWidth: 6, color, borderColor: color,
        mainText: name, subText: "",
        mainTextConfig: text(40), subTextConfig: text(22), codeConfig: text(18),
        dateConfig: text(18), centerIcon: "none" as const, centerIconSize: 48,
      },
    })),
  ];

  return items.map((item, idx) => ({
    id: 4000 + idx,
    name: item.name,
    nameKey: item.nameKey || undefined,
    type: item.type,
    config: item.config,
    createdAt: today.toISOString(),
    updatedAt: today.toISOString(),
  }));
}
