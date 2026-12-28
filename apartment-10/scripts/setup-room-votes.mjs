import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import pg from "pg";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const migrationPath = path.join(root, "supabase", "migrations", "20261228_room_votes.sql");
const permissionsMigrationPath = path.join(root, "supabase", "migrations", "20261228_vote_permissions.sql");
if (fs.existsSync(path.join(root, ".env.local"))) process.loadEnvFile(path.join(root, ".env.local"));
const connectionString = process.env.DATABASE_ADMIN_URL || process.env.DATABASE_URL;
assert(connectionString, "DATABASE_ADMIN_URL or DATABASE_URL is required");
const url = new URL(connectionString);
assert.notEqual(url.searchParams.get("sslmode"), "no-verify", "TLS certificate verification bypass is not allowed");
url.searchParams.delete("sslmode");
url.searchParams.delete("sslrootcert");
url.searchParams.delete("uselibpqcompat");
const options = { connectionString: url.toString(), connectionTimeoutMillis: 10000, query_timeout: 15000, ssl: { rejectUnauthorized: true } };
if (process.env.SUPABASE_CA_CERT_PATH) options.ssl.ca = fs.readFileSync(process.env.SUPABASE_CA_CERT_PATH, "utf8");
const client = new pg.Client(options);
try {
  await client.connect();
  await client.query("begin");
  await client.query(fs.readFileSync(migrationPath, "utf8"));
  await client.query(fs.readFileSync(permissionsMigrationPath, "utf8"));
  const table = await client.query("select relrowsecurity, relforcerowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'apartment_data' and c.relname = 'item_votes'");
  assert.equal(table.rows.length, 1);
  assert.equal(table.rows[0].relrowsecurity, true);
  assert.equal(table.rows[0].relforcerowsecurity, true);
  const roles = await client.query("select rolname from pg_roles where rolname = any($1::text[])", [["apartment_vote_writer", "apartment_vote_login"]]);
  assert.equal(roles.rows.length, 2);
  const policies = await client.query("select count(*)::int as count from pg_policies where schemaname = 'apartment_data' and tablename in ('questions','item_question_mappings','question_measurements','sync_runs','item_recommendations') and 'apartment_vote_writer' = any(roles)");
  assert.equal(policies.rows[0].count, 5);
  await client.query("commit");
  console.log("Vote schema applied and verified: item_votes, RLS, apartment_vote_writer, apartment_vote_login.");
  console.log("Set the apartment_vote_login password out of band, then add DATABASE_VOTE_URL.");
} catch (error) {
  await client.query("rollback").catch(() => {});
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
