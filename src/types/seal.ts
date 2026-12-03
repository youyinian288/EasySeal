export type SealShape = "imported" | "circle" | "oval" | "square" | "rectangle" | "triangle" | "custom";

export interface TextConfig {
  fontFamily: string;
  fontSize: number;
  layout?: "line" | "upperArc" | "lowerArc" | "grid" | "vertical" | "column";
  offsetX?: number;
  inset?: number;
  spacing?: number;
  offsetY: number;
  wordSpacing?: number;
  lineSpacing?: number;
}

export interface SealConfig {
  width: number;
  height: number;
  color: string;
  borderColor: string;
  borderWidth: number;
  mainText: string;
  mainTextConfig: TextConfig;
  subText: string;
  subTextConfig: TextConfig;
  code?: string;
  codeConfig?: TextConfig;
  date?: string;
  dateConfig?: TextConfig;
  centerIcon?: "star" | "none" | "custom";
  centerIconSize: number;
  iconOffsetX?: number;
  iconOffsetY?: number;
  inverted?: boolean;
  dividers?: boolean;
  innerRing?: boolean;
  dateBand?: boolean;
  carvingStyle?: "yang" | "yin";
  frameStyle?: "single" | "outerBorder" | "grid";
  distressed?: boolean;
  importedImage?: string; // locally imported seal image
  customIcon?: string; // base64 image data
  texture?: "none" | "grain" | "noise";
  widthAspectHeight?: number; // 宽高比，用于椭圆、矩形等
}

export interface SealTemplate {
  id?: number;
  name: string;
  nameKey?: string;
  type: SealShape;
  config: SealConfig;
  previewUrl?: string; // 缓存缩略图 DataURL / Blob
  createdAt: string;
  updatedAt: string;
}
