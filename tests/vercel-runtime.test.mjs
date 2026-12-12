import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createClient } from '@libsql/client';
import ts from 'typescript';

const require = createRequire(import.meta.url);
function loader(mocks = {}) {
  const cache = new Map();
  function load(file) {
    file = resolve(file);
    if (cache.has(file)) return cache.get(file).exports;
    const compiled = ts.transpileModule(readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const compiledModule = { exports: {} };
    cache.set(file, compiledModule);
    function imports(name) {
      if (name in mocks) return mocks[name];
      if (name.startsWith('@/') || name.startsWith('.')) {
        const path = name.startsWith('@/') ? resolve(name.slice(2)) : resolve(dirname(file), name);
        return load(path.endsWith('.mjs') ? path.replace(/\.mjs$/, '.mts') : `${path}.ts`);
      }
      return require(name);
    }
    new Function('require', 'module', 'exports', compiled)(imports, compiledModule, compiledModule.exports);
    return compiledModule.exports;
  }
  return load;
}

async function schema(client) {
  for (const name of ['0000_previous_corsair.sql', '0001_ai_attempts.sql']) {
    await client.executeMultiple(readFileSync(`drizzle/${name}`, 'utf8').replaceAll('--> statement-breakpoint', ''));
  }
}

test('database adapter preserves bindings, changes, atomic rollback and JSON queries', async () => {
  const client = createClient({ url: ':memory:' });
  try {
    await schema(client);
    const { createDatabase } = loader()('lib/database.ts');
    const db = createDatabase(client);
    const statement = db.prepare('INSERT INTO entities(id,owner,kind,data,created,updated) VALUES(?,?,?,?,?,?)');
    assert.equal((await statement.bind('one', 'github:1', 'goal', '{"privateNotes":"secret"}', 'now', 'now').run()).meta.changes, 1);
    assert.equal((await db.prepare('SELECT json_extract(data,?) AS note FROM entities WHERE id=?').bind('$.privateNotes', 'one').first()).note, 'secret');
    assert.equal(await db.prepare('SELECT * FROM entities WHERE id=?').bind("one' OR 1=1--").first(), null);
    assert.equal((await db.prepare('UPDATE entities SET version=version+1 WHERE id=? AND version=?').bind('one', 99).run()).meta.changes, 0);
    await assert.rejects(db.batch([
      statement.bind('two', 'github:1', 'goal', '{}', 'now', 'now'),
      statement.bind('one', 'github:1', 'goal', '{}', 'now', 'now'),
    ]), /Database transaction failed/);
    assert.equal(await db.prepare('SELECT * FROM entities WHERE id=?').bind('two').first(), null);
  } finally { client.close(); }
});

test('migration command can run twice and preserves data', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'suhba-db-'));
  const env = { ...process.env, TURSO_DATABASE_URL: `file:${join(directory, 'test.db')}` };
  try {
    for (let run = 0; run < 2; run++) {
      const result = spawnSync(process.execPath, ['scripts/migrate.mjs'], { env, encoding: 'utf8' });
      assert.equal(result.status, 0, result.stderr);
      if (run === 1) assert.equal(result.stdout, '');
      const client = createClient({ url: env.TURSO_DATABASE_URL });
      try {
        if (run === 0) await client.execute("INSERT INTO entities(id,owner,kind,data,created,updated) VALUES('existing','github:1','goal','{}','now','now')");
        assert.equal((await client.execute('SELECT COUNT(*) AS count FROM entities')).rows[0].count, 1);
        assert.equal((await client.execute('SELECT COUNT(*) AS count FROM _suhba_migrations')).rows[0].count, 2);
      } finally { client.close(); }
    }
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('production refuses ephemeral SQLite storage and missing configuration', () => {
  const before = { url: process.env.TURSO_DATABASE_URL, node: process.env.NODE_ENV };
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.TURSO_DATABASE_URL;
    assert.throws(() => loader()('lib/database.ts').db(), /not configured/);
    process.env.TURSO_DATABASE_URL = 'file:/tmp/private-data.db';
    assert.throws(() => loader()('lib/database.ts').db(), /remote libSQL/);
  } finally {
    if (before.url === undefined) delete process.env.TURSO_DATABASE_URL; else process.env.TURSO_DATABASE_URL = before.url;
    if (before.node === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = before.node;
  }
});

test('identity uses a verified session, never caller-supplied identity headers', async () => {
  const policy = loader()('lib/auth-policy.ts');
  assert.equal(policy.githubSubject('github', '123'), 'github:123');
  assert.throws(() => policy.githubSubject('github', 'admin@example.com'));
  for (const path of ['https://evil.example', '//evil.example', '/\\evil.example', '/api/auth/signin', '/signout']) {
    assert.equal(policy.safeReturnPath(path), '/');
  }
  assert.equal(policy.safeReturnPath('/?view=goals'), '/?view=goals');
  let session = null;
  const { getSessionUser } = loader({
    '@/auth': { auth: async () => session },
    './auth-policy': { authConfigured: () => true },
  })('lib/session.ts');
  assert.equal(await getSessionUser(), null);
  session = { user: { id: 'arbitrary-header-id', email: 'admin@example.com' } };
  assert.equal(await getSessionUser(), null);
  session = { user: { id: 'github:123', name: 'Verified user', email: null } };
  assert.equal((await getSessionUser()).userId, 'github:123');
});

test('routes keep owner/editor/viewer isolation, private notes, stale versions and one-use invites', async () => {
  const client = createClient({ url: ':memory:' });
  try {
    await schema(client);
    const db = loader()('lib/database.ts').createDatabase(client);
    let user = { userId: 'github:1', displayName: 'Owner', email: '' };
    const evidence = new Map();
    const load = loader({
      './database': { db: () => db },
      '@/lib/session': { getSessionUser: async () => user },
      './evidence-storage': { bucket: () => ({
        put: async (id, bytes) => { evidence.set(id, bytes); },
        get: async id => evidence.has(id) ? { body: evidence.get(id) } : null,
        delete: async id => { evidence.delete(id); },
      }) },
    });
    const entities = load('app/api/entities/route.ts');
    const invites = load('app/api/invites/route.ts');
    const exports = load('app/api/export/route.ts');
    const files = load('app/api/files/route.ts');
    const request = (body, method = 'POST') => new Request('https://suhba.test/api/entities', {
      method, headers: { 'Content-Type': 'application/json', Origin: 'https://suhba.test' }, body: JSON.stringify(body),
    });
    const create = await entities.POST(request({ id: 'goal-one', kind: 'goal', data: { title: 'Move', privateNotes: 'owner secret' } }));
    assert.equal(create.status, 200);
    const ownerRow = await create.json();
    const upload = (file) => {
      const form = new FormData(); form.set('entity', 'goal-one'); form.set('file', file);
      return files.POST(new Request('https://suhba.test/api/files', { method: 'POST', headers: { Origin: 'https://suhba.test' }, body: form }));
    };
    assert.equal((await upload(new File([new Uint8Array(4 * 1024 * 1024 + 1)], 'large.txt', { type: 'text/plain' }))).status, 400);
    assert.equal(evidence.size, 0);
    const uploaded = await upload(new File(['private evidence'], 'evidence.txt', { type: 'text/plain' }));
    assert.equal(uploaded.status, 200);
    const fileId = (await uploaded.json()).id;
    const download = () => files.GET(new Request(`https://suhba.test/api/files?id=${fileId}`));
    assert.equal(await (await download()).text(), 'private evidence');
    const invite = await (await invites.POST(request({ id: 'goal-one', role: 'viewer' }))).json();
    user = { userId: 'github:2', displayName: 'Viewer', email: '' };
    assert.equal((await download()).status, 403);
    assert.equal((await exports.GET()).status, 200);
    assert.equal((await (await exports.GET()).json()).entities.length, 0);
    assert.equal((await files.GET(new Request('https://suhba.test/api/files?entity=goal-one'))).status, 403);
    assert.equal((await invites.POST(request({ token: invite.token }))).status, 200);
    assert.equal(await (await download()).text(), 'private evidence');
    assert.equal((await invites.POST(request({ token: invite.token }))).status, 404);
    const server = load('lib/server.ts');
    assert.equal(server.visible(await server.entity('goal-one', user.userId), user.userId).data.privateNotes, undefined);
    assert.equal((await entities.PATCH(request({ id: 'goal-one', version: 1, data: { title: 'Not allowed' } }, 'PATCH'))).status, 403);
    await db.prepare('UPDATE members SET role=? WHERE entity=? AND user=?').bind('editor', 'goal-one', user.userId).run();
    const update = await entities.PATCH(request({ id: 'goal-one', version: ownerRow.version, data: { ...ownerRow.data, title: 'Edited', privateNotes: 'replace secret' } }, 'PATCH'));
    assert.equal(update.status, 200);
    assert.equal((await update.json()).data.privateNotes, undefined);
    assert.equal(JSON.parse((await db.prepare('SELECT data FROM entities WHERE id=?').bind('goal-one').first()).data).privateNotes, 'owner secret');
    assert.equal((await entities.PATCH(request({ id: 'goal-one', version: 1, data: { title: 'Stale' } }, 'PATCH'))).status, 409);
    user = null;
    assert.equal((await exports.GET()).status, 401);
    assert.equal((await entities.POST(request({ id: 'forged', kind: 'goal', data: { title: 'No' } }))).status, 401);
  } finally { client.close(); }
});

test('public discovery works without database credentials; configured failures do not expose stale fallback data', async () => {
  const before = process.env.TURSO_DATABASE_URL;
  try {
    delete process.env.TURSO_DATABASE_URL;
    const load = loader({ '@/lib/server': { db: () => { throw new Error('unexpected database'); }, responseError: () => new Response(null, { status: 503 }) }, '@/lib/seed': { seedCatalogue: async () => { throw new Error('Database unavailable'); } } });
    const route = load('app/api/discovery/route.ts');
    const response = await route.GET();
    assert.equal(response.status, 200);
    const sources = await response.json();
    assert.ok(sources.length >= 50);
    assert.ok(sources.every(source => source.id && source.data.url));
    process.env.TURSO_DATABASE_URL = 'libsql://configured.example';
    assert.equal((await route.GET()).status, 503);
  } finally {
    if (before === undefined) delete process.env.TURSO_DATABASE_URL; else process.env.TURSO_DATABASE_URL = before;
  }
});

test('evidence adapter uses private storage and never exposes Blob URLs', async () => {
  const calls = [];
  const load = loader({ '@vercel/blob': {
    put: async (...args) => { calls.push(['put', ...args]); },
    get: async (...args) => { calls.push(['get', ...args]); return { statusCode: 200, stream: 'bytes', blob: { url: 'must stay private' } }; },
    del: async (...args) => { calls.push(['del', ...args]); },
  } });
  const bucket = load('lib/evidence-storage.ts').bucket();
  const id = '12345678-1234-1234-1234-123456789abc';
  await bucket.put(id, new ArrayBuffer(1), { httpMetadata: { contentType: 'application/pdf' } });
  assert.equal(calls[0][3].access, 'private');
  assert.deepEqual(await bucket.get(id), { body: 'bytes' });
  assert.deepEqual(calls[1][2], { access: 'private', useCache: false });
  await bucket.delete(id);
  assert.equal(calls[2][1], `evidence/${id}`);
  await assert.rejects(bucket.get('../other-file'), /storage download failed/);
});
