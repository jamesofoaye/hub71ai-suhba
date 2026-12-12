import { createClient, type Client, type InValue, type ResultSet } from '@libsql/client';

function result<T>(value: ResultSet) {
  return { results: value.rows as unknown as T[], meta: { changes: value.rowsAffected } };
}

// Preserve the existing parameterized SQLite queries and atomic batch semantics.
export class PreparedStatement {
  constructor(private client: Client, readonly sql: string, readonly args: InValue[] = []) {}
  bind(...args: InValue[]) { return new PreparedStatement(this.client, this.sql, args); }
  async all<T = Record<string, unknown>>() {
    try { return result<T>(await this.client.execute({ sql: this.sql, args: this.args })); }
    catch { throw new Error('Database request failed'); }
  }
  async first<T = Record<string, unknown>>() { return (await this.all<T>()).results[0] ?? null; }
  async run() { return this.all(); }
}

export function createDatabase(client: Client) {
  return {
    prepare: (sql: string) => new PreparedStatement(client, sql),
    async batch(statements: PreparedStatement[]) {
      try {
        const values = await client.batch(statements.map(({ sql, args }) => ({ sql, args })), 'write');
        return values.map(value => result<Record<string, unknown>>(value));
      } catch { throw new Error('Database transaction failed'); }
    },
  };
}

let database: ReturnType<typeof createDatabase> | undefined;
export function db() {
  if (!database) {
    const url = process.env.TURSO_DATABASE_URL;
    if (!url) throw new Error('Database is not configured');
    // Serverless filesystems are ephemeral: never silently persist private records there.
    if ((process.env.VERCEL || process.env.NODE_ENV === 'production') && !/^(libsql|https):\/\//.test(url)) {
      throw new Error('Database requires a remote libSQL URL in production');
    }
    database = createDatabase(createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN }));
  }
  return database;
}
