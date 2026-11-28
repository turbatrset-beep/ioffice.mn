import { createHash, timingSafeEqual } from 'node:crypto';
import { handleRequest } from '../src/app.js';
import { neonDatabase } from '../src/database.js';

const sha = (value) => createHash('sha256').update(value).digest();
let db;
function access(request) {
  const user = process.env.IOFFICE_PRIVATE_USER;
  const password = process.env.IOFFICE_PRIVATE_PASSWORD;
  if (!user || user.includes(':') || !password || password.length < 16) {
    return new Response('iOffice.mn · Хувийн нэвтрэлтийн тохиргоо шаардлагатай.', {
      status: 503, headers: {'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag':'noindex'}
    });
  }
  const auth = request.headers.get('authorization') ?? '';
  const credentials = /^Basic [A-Za-z0-9+/]+=*$/i.test(auth) && auth.length < 4096
    ? Buffer.from(auth.slice(6), 'base64').toString('utf8') : '';
  if (!timingSafeEqual(sha(credentials), sha(user + ':' + password))) {
    return new Response('iOffice.mn · Хувийн нэвтрэлт шаардлагатай.', {
      status: 401, headers: {'Content-Type':'text/plain; charset=utf-8', 'WWW-Authenticate':'Basic realm="iOffice.mn", charset="UTF-8"', 'Cache-Control':'no-store', 'X-Robots-Tag':'noindex'}
    });
  }
  return { user, secret: process.env.IOFFICE_ORDER_SECRET || sha('iOffice prototype checkout:' + password) };
}
async function handler(request) {
  const identity = access(request);
  if (identity instanceof Response) return identity;
  const url = new URL(request.url);
  const route = url.pathname === '/api/site' || url.pathname === '/api/site.mjs'
    ? url.searchParams.get('__route') : url.pathname;
  if (!db && process.env.DATABASE_URL) db = neonDatabase(process.env.DATABASE_URL);
  return handleRequest(request, { ...identity, db }, route);
}
export { handler as GET, handler as HEAD, handler as POST };
