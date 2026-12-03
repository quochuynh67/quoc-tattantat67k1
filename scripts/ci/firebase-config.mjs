// Sinh firebase.deploy.json từ firebase.json cho môi trường đích (CSP theo VITE_SUPABASE_URL, site theo FIREBASE_SITE).
import { readFileSync, writeFileSync } from 'node:fs';
import { retargetFirebaseConfig } from './lib.mjs';

const config = retargetFirebaseConfig(JSON.parse(readFileSync('firebase.json', 'utf8')), {
  supabaseUrl: process.env.VITE_SUPABASE_URL,
  site: process.env.FIREBASE_SITE,
});
writeFileSync('firebase.deploy.json', JSON.stringify(config, null, 2) + '\n');
console.log(`✔ firebase.deploy.json: site ${config.hosting.site}`);
