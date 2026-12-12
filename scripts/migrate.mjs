import { createClient } from '@libsql/client';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';

// Local convenience only; deployed builds never run migrations or read production data.
if (existsSync('.env.local')) process.loadEnvFile('.env.local');
if (!process.env.TURSO_DATABASE_URL) throw new Error('Set TURSO_DATABASE_URL before running migrations.');
const client = createClient({ url: process.env.TURSO_DATABASE_URL, authToken: process.env.TURSO_AUTH_TOKEN });
try {
  await client.execute('CREATE TABLE IF NOT EXISTS _suhba_migrations (name TEXT PRIMARY KEY, checksum TEXT NOT NULL)');
  const tx = await client.transaction('write');
  try {
    const directory = new URL('../drizzle/', import.meta.url);
    const files = (await readdir(directory)).filter(name => /^\d+.*\.sql$/.test(name)).sort();
    for (const name of files) {
      const sql = await readFile(new URL(name, directory), 'utf8');
      const checksum = createHash('sha256').update(sql).digest('hex');
      const previous = await tx.execute({ sql: 'SELECT checksum FROM _suhba_migrations WHERE name=?', args: [name] });
      if (previous.rows.length) {
        if (previous.rows[0].checksum !== checksum) throw new Error(`Previously applied migration changed: ${name}`);
        continue;
      }
      for (const statement of sql.split('--> statement-breakpoint').flatMap(part => part.split(';')).map(part => part.trim()).filter(Boolean)) {
        await tx.execute(statement);
      }
      await tx.execute({ sql: 'INSERT INTO _suhba_migrations(name,checksum) VALUES(?,?)', args: [name, checksum] });
      console.log(`Applied ${name}`);
    }
    await tx.commit();
  } finally { tx.close(); }
} finally { client.close(); }
