// AI Chat on the website. Works only when ANTHROPIC_API_KEY is set in Vercel.
// The answer is built only from public data (location averages, grade name lists, news): never individual prices.
import Anthropic from '@anthropic-ai/sdk';
import { list, hit } from '../lib/store.js';
import { ensureSeed } from '../lib/seedrun.js';
import { send, body, ip } from '../lib/http.js';

const MODEL = process.env.AI_MODEL || 'claude-opus-5-5';
const GN = { 'A+': 'Premium Office', A: 'Grade A Office', 'B+': 'Upper Grade B', B: 'Standard Office', C: 'Economy Office' };

async function context() {
  const [zones, pub, news, settings] = await Promise.all([list('zones'), list('public'), list('news'), list('settings')]);
  const st = pub.find(r => r.id === 'stats')?.data || {};
  const zn = Object.fromEntries(zones.map(z => [z.id, z.data.name]));
  return JSON.stringify({
    locations: zones.filter(z => z.data.active !== false).map(z => ({ name: z.data.name, avg_mnt_per_m2_month: st.zones?.[z.id]?.avg ?? null, buildings: st.zones?.[z.id]?.n ?? 0 })),
    grades: Object.fromEntries(Object.keys(GN).map(g => [g, { name: GN[g], count: st.grades?.[g]?.n, avg: st.grades?.[g]?.avg, buildings: (st.grades?.[g]?.names || []).map(n => n.name + ' (' + (zn[n.zone] || '') + ')') }])),
    overall_avg: st.avg,
    vacant_offices: settings.find(s => s.id === 'site')?.data?.vacant ?? 521,
    standard: 'IBCS 2026 (iOffice Building Classification Standard 2026): 10 зарчим × 10 оноо',
    news: news.filter(n => n.data.published !== false).map(n => n.data.date + ' ' + n.data.title + ': ' + n.data.summary)
  });
}

export default async function handler(req, res) {
  const enabled = !!process.env.ANTHROPIC_API_KEY;
  if (req.method === 'GET') return send(res, 200, { enabled });
  if (!enabled) return send(res, 503, { error: 'AI тохируулаагүй' });
  try {
    await ensureSeed();
    if ((await hit('ai:' + ip(req), 3600)) > 30) return send(res, 429, { error: 'Түр хүлээгээд дахин асуугаарай' });
    const { history } = await body(req);
    const msgs = (Array.isArray(history) ? history : []).slice(-7)
      .map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '').slice(0, 600) }))
      .filter(m => m.content);
    while (msgs.length && msgs[0].role !== 'user') msgs.shift();
    if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return send(res, 400, { error: 'Асуулт алга' });

    const system = `Чи iOffice.mn сайтын оффисын түрээсийн туслах. Зөвхөн монгол хэлээр, товч (3-6 өгүүлбэр) хариул. Зөвхөн доорх өгөгдлийг ашигла. Барилга тус бүрийн үнийг мэдэхгүй, хэлэхгүй: зөвхөн байршлын ба зэрэглэлийн дундаж үнийг хэл. Үнэ нь 1 м²-ийн сарын түрээс, төгрөгөөр. Тодорхой санал авах бол хуудасны дээд хэсгийн "Оффисын хүсэлт" цонхыг бөглөхийг санал болго. Мэдэхгүй зүйлээ зохиож болохгүй. Оффисын түрээстэй холбоогүй асуултад эелдгээр татгалз.\nӨГӨГДӨЛ:${await context()}`;
    const client = new Anthropic();
    const r = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      output_config: { effort: 'low' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system,
      messages: msgs
    });
    if (r.stop_reason === 'refusal') return send(res, 200, { text: 'Уучлаарай, энэ асуултад хариулж чадахгүй. Оффисын хүсэлт илгээвэл манай зөвлөх холбогдоно.' });
    const text = r.content.filter(b => b.type === 'text').map(b => b.text).join('').trim();
    return send(res, 200, { text: text || 'Хариулж чадсангүй. Дахин асуугаарай.' });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return send(res, 429, { error: 'Түр хүлээгээд дахин асуугаарай' });
    if (e instanceof Anthropic.APIError) { console.error('AI', e.status, e.message); return send(res, 502, { error: 'AI түр ажиллахгүй байна' }); }
    console.error(e); return send(res, 500, { error: 'Серверийн алдаа' });
  }
}
