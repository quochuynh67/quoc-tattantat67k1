// Hàm thuần dùng chung cho các script CI (test ở ci.test.mjs).

const SECRET_PATTERNS = [
  ['khóa Google/Gemini (AIza)', /AIza[0-9A-Za-z_-]{35}/],
  ['khóa Gemini (AQ.)', /\bAQ\.[A-Za-z0-9_-]{40,}/],
  ['khóa Anthropic', /sk-ant-[A-Za-z0-9_-]{20,}/],
  ['Supabase secret key', /sb_secret_[A-Za-z0-9_-]{20,}/],
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
];

export function jwtRole(token) {
  try {
    return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')).role ?? null;
  } catch {
    return null;
  }
}

// Trả về tên các loại secret tìm thấy (không trả về giá trị)
export function findSecrets(text) {
  const found = SECRET_PATTERNS.filter(([, re]) => re.test(text)).map(([name]) => name);
  const jwts = text.match(/eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g) ?? [];
  if (jwts.some((t) => jwtRole(t) === 'service_role')) found.push('Supabase service_role JWT');
  return found;
}

export const supabaseHostInCsp = (firebaseJson) =>
  JSON.stringify(firebaseJson).match(/https:\/\/([a-z0-9]+\.supabase\.co)/)?.[1] ?? null;

// firebase.json trong repo viết sẵn cho production; môi trường khác chỉ đổi host Supabase và site
export function retargetFirebaseConfig(firebaseJson, { supabaseUrl, site }) {
  const from = supabaseHostInCsp(firebaseJson);
  if (!from) throw new Error('Không tìm thấy host Supabase trong CSP của firebase.json');
  const to = new URL(supabaseUrl).host;
  const config = JSON.parse(JSON.stringify(firebaseJson).replaceAll(from, to));
  if (site) config.hosting.site = site;
  return config;
}

// releases: kết quả Hosting REST API, mới nhất trước. Trả về version ngay trước bản đang chạy.
export function pickRollbackVersion(releases) {
  const usable = releases.filter((r) => r.version?.name && (!r.version.status || r.version.status === 'FINALIZED'));
  const current = releases[0]?.version?.name;
  const previous = usable.find((r) => r.version.name !== current);
  return previous ? previous.version.name.split('/').pop() : null;
}
