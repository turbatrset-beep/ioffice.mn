import { readFile } from 'node:fs/promises';
import { neon } from '@neondatabase/serverless';
const connection = process.env.DATABASE_URL;
if (!connection) throw new Error('DATABASE_URL is required.');
const sql = neon(connection);
const schema = await readFile(new URL('../db/001_catalog.sql', import.meta.url), 'utf8');
await sql.transaction(schema.split('--> statement-breakpoint').map(text => sql.query(text.trim(), [])));
process.stdout.write('iOffice catalog tables ready.\n');
