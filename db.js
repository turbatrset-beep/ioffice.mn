import { list, get, put, del, hit } from '../lib/store.js';
import { session, hashPw } from '../lib/session.js';
import { ensureSeed } from '../lib/seedrun.js';
import { send, body, query, ip } from '../lib/http.js';

const PUBLIC_READ = new Set(['zones', 'public', 'news', 'settings']);
const PRIVATE = new Set(['buildings', 'leads', 'staff']);
const ALL = new Set([...PUBLIC_READ, ...PRIVATE]);
const okId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id);
const clean = (v, n = 300) => String(v ?? '').trim().slice(0, n);

function leadFromPublic(d) {
  const phone = clean(d.phone, 40), email = clean(d.email, 120);
  if (!/^[+\d][\d\s-]{6,}$/.test(phone)) return null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  const zones = Array.isArray(d.zones) ? d.zones.filter(z => /^z\d{2,3}$/.test(z)).slice(0, 16) : [];
  if (!zones.length) return null;
  const num = v => { const x = Math.round(Number(v)); return Number.isFinite(x) && x >= 0 && x < 1e12 ? x : 0; };
  return {
    source: 'site', company: clean(d.company, 120), contact_name: clean(d.contact_name, 80), phone, email,
    purpose: 'rent', area: clean(d.area, 40), area_m2: num(d.area_m2) || null, zones,
    budget_min: num(d.budget_min), budget_max: num(d.budget_max),
    requirements: Array.isArray(d.requirements) ? d.requirements.slice(0, 12).map(x => clean(x, 40)) : [],
    comment: clean(d.comment, 1000), status: 'new', assigned: '', note: '', created_at: Date.now()
  };
}

export default async function handler(req, res) {
  try {
    await ensureSeed();
    const me = await session(req);
    if (req.method === 'GET') {
      const c = query(req).c;
      if (!ALL.has(c)) return send(res, 404, { error: 'unknown collection' });
      if (PRIVATE.has(c) && !me) return send(res, 401, { error: 'Нэвтэрнэ үү' });
      let rows = await list(c);
      if (c === 'staff') rows = rows.map(r => { const { pw_hash, ...data } = r.data; return { id: r.id, data: { ...data, has_password: !!pw_hash || !!data.env } }; });
      if (c === 'news' && !me) rows = rows.filter(r => r.data.published !== false);
      return send(res, 200, rows);
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'method' });
    const { c, id, op, data } = await body(req);
    if (!ALL.has(c) || !okId(id) || !['set', 'update', 'delete'].includes(op)) return send(res, 400, { error: 'bad request' });
    if (data !== undefined && JSON.stringify(data).length > 900000) return send(res, 413, { error: 'Хэт том (зургийг жижигрүүлнэ үү)' });

    if (!me) { // visitors may only send a new office request
      if (c !== 'leads' || op !== 'set') return send(res, 401, { error: 'Нэвтэрнэ үү' });
      if ((await hit('lead:' + ip(req), 3600)) > 8) return send(res, 429, { error: 'Хэт олон хүсэлт. Түр хүлээнэ үү.' });
      if (await get('leads', id)) return send(res, 409, { error: 'exists' });
      const lead = leadFromPublic(data || {});
      if (!lead) return send(res, 400, { error: 'Мэдээллээ шалгана уу' });
      await put('leads', id, lead);
      return send(res, 200, { ok: true });
    }

    const owner = me.role === 'owner';
    if (c === 'staff' && !owner) return send(res, 403, { error: 'Зөвхөн үндсэн админ' });
    if (c === 'leads' && op === 'delete' && !owner) return send(res, 403, { error: 'Зөвхөн үндсэн админ устгана' });
    if (op === 'delete') { if (c === 'staff' && id === 'owner') return send(res, 400, { error: 'Үндсэн эрхийг устгахгүй' }); await del(c, id); return send(res, 200, { ok: true }); }

    const cur = await get(c, id);
    if (op === 'update' && !cur) return send(res, 404, { error: 'not found' });
    let doc = op === 'update' ? { ...cur, ...data } : { ...(data || {}) };
    if (c === 'staff') {
      const { password, ...rest } = doc; doc = rest;
      doc.email = clean(doc.email, 120).toLowerCase();
      if (password) { if (String(password).length < 8) return send(res, 400, { error: 'Нууц үг 8+ тэмдэгт' }); doc.pw_hash = hashPw(String(password)); }
      else if (cur?.pw_hash) doc.pw_hash = cur.pw_hash;
      if (cur?.env) { doc.env = true; doc.role = 'owner'; doc.active = true; }
      if (!doc.pw_hash && !doc.env) return send(res, 400, { error: 'Нууц үг оруулна уу' });
      const all = await list('staff');
      if (all.some(r => r.id !== id && String(r.data.email).toLowerCase() === doc.email)) return send(res, 409, { error: 'Энэ и-мэйл бүртгэлтэй байна' });
    }
    await put(c, id, doc);
    return send(res, 200, { ok: true });
  } catch (e) {
    console.error(e);
    return send(res, 500, { error: 'Серверийн алдаа' });
  }
}
