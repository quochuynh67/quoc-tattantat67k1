// vite.config.ts – configure Vite with React plugin
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import cssInjectedByJs from 'vite-plugin-css-injected-by-js';

const appVersion = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version;

// Mã commit ngắn, thêm "-dirty" nếu build khi còn thay đổi chưa commit
function gitCommit() {
  try {
    return execFileSync('git', ['describe', '--always', '--dirty', '--exclude=*'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return 'unknown';
  }
}

const commit = gitCommit();

// Giờ Việt Nam (UTC+7, không có giờ mùa hè)
const buildTime = new Date(Date.now() + 7 * 3600_000).toISOString().replace(/\.\d+Z$/, '+07:00');

// dist/version.json: pipeline dùng để kiểm bản build và bản đang chạy trên site
const versionFile = () => ({
  name: 'version-file',
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'version.json',
      source: JSON.stringify({ version: appVersion, commit, builtAt: buildTime }) + '\n',
    });
  },
});

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __APP_COMMIT__: JSON.stringify(commit),
    __BUILD_TIME__: JSON.stringify(buildTime),
  },
  plugins: [react(), cssInjectedByJs(), versionFile()],
  server: {
    port: 5173,
    open: true,
  },
  build: {
    outDir: 'dist',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('three') || id.includes('@react-three')) return 'vendor-three';
          if (id.includes('@mui/icons-material')) return 'vendor-mui-icons';
          if (id.includes('@mui/material') || id.includes('@emotion')) return 'vendor-mui';
          if (id.includes('node_modules/react-dom')) return 'vendor-react';
          if (id.includes('react-router')) return 'vendor-router';
          if (id.includes('@supabase')) return 'vendor-supabase';
        },
      },
    },
  },
});
