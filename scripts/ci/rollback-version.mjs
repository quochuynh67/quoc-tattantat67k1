// In ra version ID của release ngay trước bản đang chạy. Env: FIREBASE_SITE, ACCESS_TOKEN.
// Danh sách release in ra stderr.
import { pickRollbackVersion } from './lib.mjs';

const { FIREBASE_SITE, ACCESS_TOKEN } = process.env;
if (!FIREBASE_SITE || !ACCESS_TOKEN) throw new Error('Thiếu FIREBASE_SITE hoặc ACCESS_TOKEN');
const res = await fetch(`https://firebasehosting.googleapis.com/v1beta1/sites/${FIREBASE_SITE}/channels/live/releases?pageSize=15`, {
  headers: { authorization: `Bearer ${ACCESS_TOKEN}` },
});
if (!res.ok) throw new Error(`Hosting API: HTTP ${res.status}`);
const { releases = [] } = await res.json();
for (const r of releases) console.error(`${r.releaseTime}  ${r.type}  ${r.version?.name?.split('/').pop() ?? '-'}  ${r.message ?? ''}`);
const target = pickRollbackVersion(releases);
if (!target) throw new Error('Không có release trước để quay về');
console.log(target);
