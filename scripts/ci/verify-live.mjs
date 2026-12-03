// Sau deploy: site phải phục vụ đúng bản vừa build (version.json + asset chứa badge).
// Dùng: node scripts/ci/verify-live.mjs <url>
import { readFileSync, readdirSync } from 'node:fs';

const base = process.argv[2]?.replace(/\/$/, '');
if (!base) throw new Error('Thiếu URL site');
const local = JSON.parse(readFileSync('dist/version.json', 'utf8'));
const asset = readdirSync('dist/assets').find((f) => f.endsWith('.js') && readFileSync(`dist/assets/${f}`, 'utf8').includes(local.builtAt));
if (!asset) throw new Error('dist/ không có asset chứa giờ build');

const get = async (path) => {
  const res = await fetch(`${base}${path}?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.text();
};

for (let attempt = 1; ; attempt += 1) {
  try {
    const live = JSON.parse(await get('/version.json'));
    if (live.commit !== local.commit || live.builtAt !== local.builtAt) throw new Error(`đang chạy ${live.commit} ${live.builtAt}`);
    const js = await get(`/assets/${asset}`);
    if (!js.includes(`"${local.commit}"`) || !js.includes(local.builtAt)) throw new Error(`assets/${asset} không chứa thông tin build`);
    await get('/');
    console.log(`✔ ${base} đang chạy v${live.version} · ${live.commit} · ${live.builtAt}`);
    break;
  } catch (error) {
    if (attempt >= 6) throw error;
    console.log(`Chờ site cập nhật (${attempt}/6): ${error.message}`);
    await new Promise((resolve) => setTimeout(resolve, 10_000));
  }
}
