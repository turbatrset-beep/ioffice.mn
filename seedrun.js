import seed from './seed.js';
import { getKey, setKey, putMany, put } from './store.js';
import { hashPw } from './session.js';
let done = false;
export async function ensureSeed() {
  if (done) return;
  if (await getKey('seeded')) { done = true; return; }
  for (const [c, docs] of Object.entries(seed)) await putMany(c, docs);
  if (process.env.ADMIN_EMAIL) await put('staff', 'owner', { name: process.env.ADMIN_NAME || 'Үндсэн админ', email: process.env.ADMIN_EMAIL.toLowerCase(), role: 'owner', active: true, env: true });
  await setKey('seeded', new Date().toISOString());
  done = true;
}
export { hashPw };
