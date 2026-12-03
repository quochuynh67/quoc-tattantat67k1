// src/styles/tokens.ts – NGUỒN DUY NHẤT của design token cho cổng thông tin.
//
// Ba nơi phải khớp nhau:
//   1. File này (giá trị gốc)
//   2. src/theme/muiTheme.ts (import trực tiếp từ đây)
//   3. Biến CSS trong src/styles/global.css (:root và html.dark)
// `src/styles/tokens.test.js` kiểm (3) khớp (1) và kiểm tương phản WCAG AA,
// nên khi đổi một giá trị ở đây phải đổi cả global.css, nếu không test đỏ.
// Hướng dẫn dùng: src/components/ui/README.md

/** Màu chế độ sáng. Tông xanh lá (primary) + vàng lúa (accentGold). */
export const lightColors = {
  background: "#f7f8f3",
  backgroundAlt: "#edf2e8",
  surface: "#ffffff",
  text: "#2b241b",
  /** Chữ phụ (ngày giờ, nguồn): đạt AA trên mọi nền sáng. */
  textSubtle: "#6b6152",
  /** Chữ mờ nhất còn được phép (chú thích nhỏ). Đạt AA ≥ 4.5 trên background/backgroundAlt/surface. */
  subtle: "#776b57",
  border: "rgba(43, 36, 27, 0.10)",
  primary: "#176b4d",
  primaryRgb: "23, 107, 77",
  secondary: "#0f766e",
  /** Vàng nhấn: chỉ dùng cho viền, nền, icon. KHÔNG dùng làm màu chữ trên nền sáng. */
  accentGold: "#d99a27",
  /** Vàng dùng làm chữ trên nền sáng (đạt AA). */
  accentGoldText: "#7f5f17",
  onPrimary: "#ffffff",
  control: "#ffffff",
  overlay: "rgba(17, 24, 20, 0.56)",
  error: "#b3261e",
  errorBg: "#fdecea",
} as const;

/** Màu chế độ tối (áp khi <html class="dark">). */
export const darkColors = {
  background: "#101713",
  backgroundAlt: "#17211b",
  surface: "#1d2821",
  text: "#f4f8f5",
  textSubtle: "#c4cec7",
  subtle: "#c4cec7",
  border: "rgba(239, 250, 243, 0.18)",
  primary: "#9bd6ae",
  primaryRgb: "155, 214, 174",
  secondary: "#0f766e",
  accentGold: "#ffd54f",
  accentGoldText: "#ffd54f",
  onPrimary: "#101713",
  control: "#243229",
  overlay: "rgba(2, 8, 5, 0.74)",
  error: "#f2b8b5",
  errorBg: "#3a1d1b",
} as const;

/** Giữ tên cũ để không vỡ chỗ nào đang import `colors`. */
export const colors = {
  ...lightColors,
  dmBackground: darkColors.background,
  dmBackgroundAlt: darkColors.backgroundAlt,
  dmSurface: darkColors.surface,
  dmText: darkColors.text,
  dmBorder: darkColors.border,
  dmPrimary: darkColors.primary,
  dmAccentGold: darkColors.accentGold,
};

export const fonts = {
  display: "'Lora', 'Merriweather', Georgia, 'Times New Roman', serif",
  body: "'Be Vietnam Pro', 'Inter', system-ui, -apple-system, sans-serif",
  caps: "'Lora', 'Playfair Display SC', serif",
} as const;

/**
 * Cỡ chữ (px). Chữ NỘI DUNG tối thiểu `body` = 16px.
 * `caption` (14px) chỉ dành cho siêu dữ liệu ngắn: ngày giờ, nguồn, nhãn chip.
 */
export const fontSize = {
  caption: 14,
  body: 16,
  lead: 18,
  title: 20,
  section: 26,
  h2: "clamp(1.75rem, 3vw, 2.75rem)",
  h1: "clamp(2.25rem, 5vw, 4.5rem)",
} as const;

export const typography = { ...fonts, size: fontSize };

/** Khoảng cách (px). MUI vẫn dùng lưới 8px: sx `p: 2` = 16px. */
export const spacing = {
  xxxs: "4px",
  xs: "8px",
  sm: "12px",
  md: "20px",
  lg: "32px",
  xl: "48px",
  xxl: "72px",
} as const;

/** Bo góc. `md` cũng là theme.shape.borderRadius của MUI (sx `borderRadius: 1` = 16px). */
export const radius = {
  sm: "10px",
  md: "16px",
  lg: "28px",
} as const;

export const shadow = {
  subtle: "0 1px 2px rgba(43, 36, 27, 0.05), 0 2px 10px rgba(43, 36, 27, 0.07)",
  medium: "0 4px 12px rgba(43, 36, 27, 0.08), 0 12px 28px rgba(43, 36, 27, 0.13)",
  strong: "0 8px 20px rgba(43, 36, 27, 0.14), 0 24px 48px rgba(43, 36, 27, 0.22)",
} as const;

export const darkShadow = {
  subtle: "0 1px 2px rgba(0, 0, 0, 0.3), 0 2px 10px rgba(0, 0, 0, 0.35)",
  medium: "0 4px 12px rgba(0, 0, 0, 0.4), 0 12px 28px rgba(0, 0, 0, 0.45)",
  strong: "0 8px 20px rgba(0, 0, 0, 0.5), 0 24px 48px rgba(0, 0, 0, 0.6)",
} as const;

/** Vùng bấm tối thiểu (px) cho mọi nút, liên kết dạng nút, ô bấm. */
export const touchTarget = 44;

const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const colorVars = (c: Record<string, string>) =>
  Object.fromEntries(Object.entries(c).map(([k, v]) => [`--color-${kebab(k)}`, v]));
const prefixed = (prefix: string, o: Record<string, string>) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [`--${prefix}-${k}`, v]));

/** Biến CSS mong đợi trong global.css. Dùng bởi test đồng bộ. */
export const cssVariables = {
  light: {
    ...colorVars(lightColors),
    ...prefixed("font", fonts),
    ...prefixed("spacing", spacing),
    ...prefixed("radius", radius),
    ...prefixed("shadow", shadow),
    "--text-caption": `${fontSize.caption}px`,
    "--text-body": `${fontSize.body}px`,
    "--text-lead": `${fontSize.lead}px`,
    "--text-title": `${fontSize.title}px`,
    "--touch-target": `${touchTarget}px`,
  },
  dark: {
    ...colorVars(darkColors),
    ...prefixed("shadow", darkShadow),
  },
};
