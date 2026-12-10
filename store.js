// Upstash Redis (REST) storage. Each collection is one Redis hash: field = document id, value = JSON.
// Without Redis settings (local test) it falls back to memory, which is NOT kept between restarts.
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
const mem = globalThis.__iofficeMem || (globalThis.__iofficeMem = { h: new Map(), k: new Map() });
export const usingMemory = !URL_ || !TOKEN;

async function call(path, body) {
  const r = await fetch(URL_ + path, { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json();
  if (!r.ok || d.error) throw new Error('Redis: ' + (d.error || r.status));
  return d;
}
const cmd = async (...a) => (await call('', a)).result;
const pipe = async (cmds) => (await call('/pipeline', cmds)).map(x => { if (x.error) throw new Error('Redis: ' + x.error); return x.result; });

const H = c => 'io:' + c;
const hm = c => { if (!mem.h.has(c)) mem.h.set(c, new Map()); return mem.h.get(c); };

export async function list(c) {
  if (usingMemory) return [...hm(c)].map(([id, v]) => ({ id, data: JSON.parse(v) }));
  const flat = (await cmd('HGETALL', H(c))) || [];
  const out = []; for (let i = 0; i < flat.length; i += 2) out.push({ id: flat[i], data: JSON.parse(flat[i + 1]) });
  return out;
}
export async function get(c, id) {
  const v = usingMemory ? hm(c).get(id) : await cmd('HGET', H(c), id);
  return v == null ? null : JSON.parse(v);
}
export async function put(c, id, data) {
  if (usingMemory) { hm(c).set(id, JSON.stringify(data)); return; }
  await cmd('HSET', H(c), id, JSON.stringify(data));
}
export async function del(c, id) {
  if (usingMemory) { hm(c).delete(id); return; }
  await cmd('HDEL', H(c), id);
}
export async function putMany(c, docs) { // [{id,data}]
  if (!docs.length) return;
  if (usingMemory) { docs.forEach(d => hm(c).set(d.id, JSON.stringify(d.data))); return; }
  const args = ['HSET', H(c)]; docs.forEach(d => args.push(d.id, JSON.stringify(d.data)));
  await pipe([args]);
}
export async function getKey(k) { return usingMemory ? (mem.k.get(k) ?? null) : await cmd('GET', 'io:' + k); }
export async function setKey(k, v) { if (usingMemory) mem.k.set(k, String(v)); else await cmd('SET', 'io:' + k, String(v)); }
// counts hits per window; returns the new count
export async function hit(k, seconds) {
  if (usingMemory) { const e = mem.k.get('rl:' + k); const now = Date.now(); const n = e && e.t > now ? e.n + 1 : 1; mem.k.set('rl:' + k, { n, t: e && e.t > now ? e.t : now + seconds * 1000 }); return n; }
  const n = await cmd('INCR', 'io:rl:' + k);
  if (n === 1) await cmd('EXPIRE', 'io:rl:' + k, String(seconds));
  return n;
}
