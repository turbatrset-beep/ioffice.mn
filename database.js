import { neon } from '@neondatabase/serverless';

export function neonDatabase(connectionString) {
  const sql = neon(connectionString);
  const convert = (text) => {
    let index = 0;
    return text.replaceAll('?', () => '$' + ++index);
  };
  return {
    prepare(text) {
      return {
        bind(...values) {
          const query = () => sql.query(convert(text), values);
          return {
            query,
            async all() { return { results: await query() }; },
            async first() { return (await query())[0] ?? null; }
          };
        }
      };
    },
    batch(statements) { return sql.transaction(statements.map(statement => statement.query())); }
  };
}
