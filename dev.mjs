import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { mkdir, readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { handleRequest } from '../src/app.js';
import { neonDatabase } from '../src/database.js';

await mkdir('.local', { recursive:true });
const schema = await readFile(new URL('../db/001_catalog.sql', import.meta.url), 'utf8');
function sqliteDatabase() {
  const sqlite = new DatabaseSync('.local/catalog.sqlite');
  sqlite.exec('PRAGMA foreign_keys=ON;');
  sqlite.exec(schema);
  return {
    prepare(text) {
      const statement = sqlite.prepare(text);
      return { bind(...values) {
        return {
          first: () => statement.get(...values) ?? null,
          all: () => ({results:statement.all(...values)}),
          run: () => statement.run(...values)
        };
      } };
    },
    batch(statements) {
      sqlite.exec('BEGIN IMMEDIATE;');
      try {
        const result = statements.map(statement => statement.run());
        sqlite.exec('COMMIT;');
        return result;
      } catch (error) { sqlite.exec('ROLLBACK;'); throw error; }
    }
  };
}
const db=process.env.DATABASE_URL ? neonDatabase(process.env.DATABASE_URL) : sqliteDatabase();
const ctx={db,user:'local-admin',secret:crypto.randomUUID()};
const port = Number(process.env.PORT || 3000);
createServer(async (req,res)=>{
  try {
    const write=!['GET','HEAD'].includes(req.method);
    const request=new Request('http://'+req.headers.host+req.url,{
      method:req.method,headers:req.headers, ...(write?{body:Readable.toWeb(req),duplex:'half'}:{})
    });
    const forwarded=await handleRequest(request,ctx);
    res.writeHead(forwarded.status,Object.fromEntries(forwarded.headers));
    if (forwarded.body) Readable.fromWeb(forwarded.body).pipe(res); else res.end();
  } catch { res.writeHead(500); res.end('Local preview error'); }
}).listen(port,'127.0.0.1',()=>process.stdout.write('iOffice.mn · http://127.0.0.1:'+port+'\n'));
