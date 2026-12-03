export const sealFonts = {
  ja: {
    serif: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif',
    sans: '"Hiragino Sans", "Yu Gothic", "Noto Sans JP", sans-serif',
  },
  ko: {
    serif: '"AppleMyungjo", "Batang", "Noto Serif KR", serif',
    sans: '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif',
  },
};

export const FONT_OPTIONS = [
  { value: "SimSun", label: "宋体", family: "SimSun, serif" },
  { value: "SimHei", label: "黑体", family: "SimHei, sans-serif" },
  { value: "KaiTi", label: "楷体", family: "KaiTi, serif" },
  { value: "EBAS", label: "篆书 (Seal Script)", family: "EBAS, serif" },
  { value: sealFonts.ja.serif, label: "明朝体", family: sealFonts.ja.serif },
  { value: sealFonts.ja.sans, label: "ゴシック体", family: sealFonts.ja.sans },
  { value: sealFonts.ko.serif, label: "명조체", family: sealFonts.ko.serif },
  { value: sealFonts.ko.sans, label: "고딕체", family: sealFonts.ko.sans },
  { value: "Arial", label: "Arial", family: "Arial, sans-serif" },
];

/**
 * 获取字体显示名称
 * @param fontFamily 字体族名称
 * @returns 显示名称
 */
export function getFontDisplayName(fontFamily: string): string {
  const option = FONT_OPTIONS.find(opt => opt.value === fontFamily);
  return option ? option.label : fontFamily;
}

/**
 * 获取默认字体族
 * @returns 默认字体族字符串
 */
export function getDefaultFontFamily(): string {
  return 'SimSun, serif';
}