import test from 'node:test';
import assert from 'node:assert/strict';
import { findSecrets, pickRollbackVersion, retargetFirebaseConfig } from './lib.mjs';

const jwt = (role) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.signature123`;

test('quét secret: anon được phép, service_role và khóa AI bị chặn', () => {
  assert.deepEqual(findSecrets(`k="${jwt('anon')}"`), []);
  assert.deepEqual(findSecrets(`k="${jwt('service_role')}"`), ['Supabase service_role JWT']);
  assert.equal(findSecrets(`AIza${'a'.repeat(35)}`).length, 1);
});

test('firebase.json được đổi sang Supabase và site của môi trường đích', () => {
  const base = { hosting: { site: 'prod', headers: ['connect-src https://abc.supabase.co wss://abc.supabase.co'] } };
  const out = retargetFirebaseConfig(base, { supabaseUrl: 'https://xyz.supabase.co', site: 'stg' });
  assert.equal(out.hosting.site, 'stg');
  assert.deepEqual(out.hosting.headers, ['connect-src https://xyz.supabase.co wss://xyz.supabase.co']);
  assert.equal(base.hosting.site, 'prod');
});

test('rollback chọn version khác bản đang chạy', () => {
  const release = (id, status = 'FINALIZED') => ({ version: { name: `sites/s/versions/${id}`, status } });
  assert.equal(pickRollbackVersion([release('c'), release('c'), release('x', 'DELETED'), release('b')]), 'b');
  assert.equal(pickRollbackVersion([release('a')]), null);
});
