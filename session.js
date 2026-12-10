import crypto from 'node:crypto';
import { get } from './store.js';
const SECRET = process.env.SESSION_SECRET || crypto.createHash('sha256').update('ioffice:' + (process.env.ADMIN_PASSWORD || 'dev')).digest('hex');
const b64 = s => Buffer.from(s).toString('base64url');
const sign = s => crypto.createHmac('sha256', SECRET).update(s).digest('base64url');
export const COOKIE = 'io_s';
export function makeCookie(sess) {
  const p = b64(JSON.stringify({ ...sess, exp: Date.now() + 7 * 864e5 }));
  return `${COOKIE}=${p}.${sign(p)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 86400}${process.env.VERCEL ? '; Secure' : ''}`;
}
export const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
export async function session(req) {
  const m = String(req.headers.cookie || '').match(/(?:^|;\s*)io_s=([^;]+)/); if (!m) return null;
  const [p, s] = m[1].split('.'); if (!p || !s) return null;
  const a = Buffer.from(sign(p)), b = Buffer.from(s);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  let d; try { d = JSON.parse(Buffer.from(p, 'base64url').toString()); } catch { return null; }
  if (!d.exp || d.exp < Date.now()) return null;
  if (d.sid) { // staff account: must still exist and be active, role read fresh
    const st = await get('staff', d.sid);
    if (!st || st.active === false) return null;
    d.role = st.role === 'owner' ? 'owner' : 'staff'; d.name = st.name;
  }
  return d;
}
export function hashPw(pw) { const salt = crypto.randomBytes(16).toString('hex'); return salt + ':' + crypto.scryptSync(pw, salt, 32).toString('hex'); }
export function checkPw(pw, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, h] = stored.split(':'); const x = crypto.scryptSync(pw, salt, 32), y = Buffer.from(h, 'hex');
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
export function same(a, b) { const x = crypto.createHash('sha256').update(String(a)).digest(), y = crypto.createHash('sha256').update(String(b)).digest(); return crypto.timingSafeEqual(x, y); }
