// vite.config.ts – configure Vite with React plugin
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';
import homeBoot from './scripts/build/homeBoot.mjs';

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
  plugins: [
    react(),
    versionFile(),
    homeBoot(),
    // `npm run analyze` → reports/bundle.html (treemap kèm kích thước gzip/brotli)
    process.env.ANALYZE && visualizer({ filename: process.env.ANALYZE === 'json' ? 'reports/bundle.json' : 'reports/bundle.html', template: process.env.ANALYZE === 'json' ? 'raw-data' : 'treemap', gzipSize: true, brotliSize: true }),
  ],
  server: {
    port: 5173,
    open: true,
  },
  build: {
    outDir: 'dist',
    rollupOptions: {
      output: {
        // Chỉ gom thư viện dùng chung ở mọi trang. Thư viện nặng (three, recharts, quill, leaflet, MUI icons)
        // để Rollup tự tách theo trang dùng nó; gom chúng vào chunk cố định từng kéo cả app vào một file 4 MB.
        manualChunks(id) {
          if (!id.includes('/node_modules/')) return;
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'vendor-react';
          if (/\/node_modules\/(react-router|react-router-dom|@remix-run)\//.test(id)) return 'vendor-router';
          if (id.includes('/node_modules/@supabase/')) return 'vendor-supabase';
        },
      },
    },
  },
});
