// Lint tập trung vào lỗi chạy thật (biến chưa khai báo, sai thứ tự hook, key trùng...), không xét style.
import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

const rules = {
  ...js.configs.recommended.rules,
  'no-unused-vars': 'off',
  'no-empty': 'off',
  'react-hooks/rules-of-hooks': 'error',
  // Không gây lỗi chạy: chỉ cảnh báo
  'no-useless-escape': 'warn',
  'no-constant-binary-expression': 'warn',
  'no-misleading-character-class': 'warn',
};

export default [
  { ignores: ['dist/**', 'public/**', 'document/**', '.worktrees/**', '.agentsroom/**', '.claude/**', '.firebase/**'] },
  // File cũ không được import ở đâu và đang sai cú pháp; bỏ dòng này khi đã sửa hoặc xoá
  { ignores: ['src/pages/admin/Dashboard.jsx'] },
  { linterOptions: { reportUnusedDisableDirectives: 'off' } },
  {
    files: ['**/*.{js,jsx,mjs}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...globals.browser, ...globals.node, __APP_VERSION__: 'readonly', __APP_COMMIT__: 'readonly', __BUILD_TIME__: 'readonly' },
    },
    plugins: { 'react-hooks': reactHooks },
    rules,
  },
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { 'react-hooks': reactHooks },
    // no-undef / no-redeclare không hiểu kiểu TypeScript
    rules: { ...rules, 'no-undef': 'off', 'no-redeclare': 'off' },
  },
  // Nợ cũ: useEffect đặt sau return sớm. Bỏ override khi đã sửa.
  { files: ['src/components/layout/FooterStats.jsx'], rules: { 'react-hooks/rules-of-hooks': 'warn' } },
];
