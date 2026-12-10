import { list, hit } from '../lib/store.js';
import { session, makeCookie, clearCookie, checkPw, same } from '../lib/session.js';
import { ensureSeed } from '../lib/seedrun.js';
import { send, body, ip } from '../lib/http.js';

export default async function handler(req, res) {
  try {
    await ensureSeed();
    if (req.method === 'GET') {
      const me = await session(req);
      return send(res, 200, me ? { admin: true, role: me.role, name: me.name || '', email: me.email } : { admin: false });
    }
    const { action, email, password } = await body(req);
    if (action === 'logout') { res.setHeader('set-cookie', clearCookie()); return send(res, 200, { ok: true }); }
    if (action !== 'login') return send(res, 400, { error: 'bad request' });
    if ((await hit('login:' + ip(req), 900)) > 10) return send(res, 429, { error: '15 минутын дараа дахин оролдоно уу' });
    const e = String(email || '').trim().toLowerCase(), pw = String(password || '');
    const AE = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase(), AP = process.env.ADMIN_PASSWORD || '';
    if (AE && AP && e === AE && same(pw, AP)) {
      res.setHeader('set-cookie', makeCookie({ email: e, role: 'owner', name: process.env.ADMIN_NAME || 'Үндсэн админ' }));
      return send(res, 200, { ok: true });
    }
    const st = (await list('staff')).find(r => String(r.data.email).toLowerCase() === e && r.data.active !== false && r.data.pw_hash);
    if (st && checkPw(pw, st.data.pw_hash)) {
      res.setHeader('set-cookie', makeCookie({ email: e, sid: st.id }));
      return send(res, 200, { ok: true });
    }
    return send(res, 401, { error: 'И-мэйл эсвэл нууц үг буруу' });
  } catch (err) { console.error(err); return send(res, 500, { error: 'Серверийн алдаа' }); }
}
