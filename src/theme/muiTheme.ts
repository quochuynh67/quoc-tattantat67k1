import { createTheme } from '@mui/material/styles';
import { lightColors, fonts, fontSize, radius, touchTarget } from '../styles/tokens';

// Mọi giá trị lấy từ src/styles/tokens.ts (nguồn duy nhất). Chế độ tối được áp
// bằng biến CSS (html.dark) trong global.css, nên palette ở đây là bản sáng.
const primaryColor = lightColors.primary;
const secondaryColor = lightColors.accentGold;

const muiTheme = createTheme({
  palette: {
    mode: 'light', // default; will be toggled by useTheme hook
    primary: { main: primaryColor, contrastText: lightColors.onPrimary },
    secondary: { main: secondaryColor },
    error: { main: lightColors.error },
    background: {
      default: lightColors.background,
      paper: lightColors.surface,
    },
    text: {
      primary: lightColors.text,
      secondary: lightColors.textSubtle,
    },
  },
  // sx `borderRadius: 1` = radius.md (16px)
  shape: { borderRadius: parseInt(radius.md, 10) },
  typography: {
    fontFamily: fonts.body,
    h1: { fontSize: fontSize.h1, fontWeight: 800, color: primaryColor, letterSpacing: '-0.035em' },
    h2: { fontSize: fontSize.h2, fontWeight: 750, color: primaryColor, letterSpacing: '-0.025em' },
    body1: { fontSize: `${fontSize.body / 16}rem`, color: 'var(--color-text)' },
    // body2 giữ 14px mặc định của MUI để không vỡ bố cục các trang cũ (84 chỗ dùng).
    // Chữ nội dung MỚI dùng body1 (16px); body2 chỉ cho chữ phụ.
    caption: { fontSize: `${fontSize.caption / 16}rem` },
    button: { textTransform: 'none', fontWeight: 700 },
  },
  spacing: 8, // 8px grid spacing
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { minHeight: touchTarget, paddingInline: 18 } },
    },
    MuiCard: {
      styleOverrides: { root: { backgroundImage: 'none' } },
    },
    MuiAppBar: {
      styleOverrides: { root: { backgroundImage: 'linear-gradient(135deg, #176b4d, #0f5840)' } },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          maxWidth: '100%',
        },
        label: {
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        },
      },
    },
  },
});

export default muiTheme;
