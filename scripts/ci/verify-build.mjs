// Kiểm dist/ trước khi deploy: có thông tin phiên bản, đúng commit, đúng Supabase, không lộ secret.
// Env tuỳ chọn: EXPECTED_SHA, DEPLOY_ENV (staging|production), ALLOW_SHARED_SUPABASE=true
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { findSecrets, jwtRole, supabaseHostInCsp } from './lib.mjs';

const fail = (message) => {
  console.error(`✖ ${message}`);
  process.exit(1);
};
const read = (path) => readFileSync(path, 'utf8');

const info = JSON.parse(read('dist/version.json'));
const { version } = JSON.parse(read('package.json'));
if (info.version !== version) fail(`version.json ghi ${info.version}, package.json ghi ${version}`);
if (!/^[0-9a-f]{7,40}$/.test(info.commit)) fail(`mã commit không hợp lệ: "${info.commit}" (cần git checkout sạch)`);
const { EXPECTED_SHA, DEPLOY_ENV, VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY } = process.env;
if (EXPECTED_SHA && !EXPECTED_SHA.startsWith(info.commit)) fail(`bundle build từ ${info.commit}, cần ${EXPECTED_SHA}`);
if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+07:00$/.test(info.builtAt)) fail(`giờ build không phải giờ Việt Nam: ${info.builtAt}`);

const files = readdirSync('dist', { recursive: true }).filter((f) => /\.(js|css|html|json|map|txt)$/.test(f));
const contents = files.map((f) => [f, read(join('dist', f))]);

const badge = contents.find(([f, text]) => f.endsWith('.js') && text.includes(info.builtAt) && text.includes(`"${info.commit}"`) && text.includes(`"${info.version}"`));
if (!badge) fail('không asset JS nào chứa đủ phiên bản, mã commit và giờ build của badge');

for (const [file, text] of contents) {
  const found = findSecrets(text);
  if (found.length) fail(`dist/${file} chứa ${found.join(', ')}`);
}

if (DEPLOY_ENV) {
  if (!VITE_SUPABASE_URL?.startsWith('https://') || !VITE_SUPABASE_ANON_KEY) fail(`thiếu VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY cho ${DEPLOY_ENV}`);
  if (VITE_SUPABASE_ANON_KEY.startsWith('eyJ') && jwtRole(VITE_SUPABASE_ANON_KEY) !== 'anon') fail('VITE_SUPABASE_ANON_KEY không phải khóa anon');
  if (!contents.some(([, text]) => text.includes(VITE_SUPABASE_URL))) fail('bundle không chứa VITE_SUPABASE_URL đã cấu hình');
  const productionHost = supabaseHostInCsp(JSON.parse(read('firebase.json')));
  const host = new URL(VITE_SUPABASE_URL).host;
  if (DEPLOY_ENV === 'staging' && host === productionHost && process.env.ALLOW_SHARED_SUPABASE !== 'true')
    fail('staging đang trỏ vào Supabase production (đặt ALLOW_SHARED_SUPABASE=true nếu cố ý)');
  if (DEPLOY_ENV === 'production' && host !== productionHost) fail(`production phải dùng ${productionHost}, đang là ${host}`);
}

console.log(`✔ v${info.version} · ${info.commit} · ${info.builtAt} (badge: dist/${badge[0]}; ${files.length} file không có secret)`);
