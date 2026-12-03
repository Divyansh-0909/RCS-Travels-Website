import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parse } from 'dotenv'

// Which database a local command should touch. backend/.env carries production in
// DATABASE_URL / DIRECT_URL (deploys and the one-off production migration read
// it) and the isolated development database in DEVELOPMENT_DATABASE_URL /
// DEVELOPMENT_DIRECT_URL (what tools/dev/run.mjs gives the local servers).
// Shared by the seed/cleanup scripts (use-development-database.js) and by Prisma's
// own CLI (prisma.config.js), so both decide the same way.

const envPath = fileURLToPath(new URL('../.env', import.meta.url))

/** backend/.env as written on disk, without anything already in process.env. */
export function readEnvFile() {
  return existsSync(envPath) ? parse(readFileSync(envPath)) : {}
}

// Same comparison as tools/dev/run.mjs: a Supabase pooler URL and a direct URL
// for one project are the same database even though their hosts differ.
export function databaseIdentity(raw) {
  let parsed
  try { parsed = new URL(raw) } catch { throw new Error('Database URLs must be valid PostgreSQL URLs.') }
  const hostname = parsed.hostname.toLowerCase()
  const database = parsed.pathname.replace(/^\//, '')
  const directSupabase = hostname.match(/^db\.([^.]+)\.supabase\.co$/)?.[1]
  const poolerSupabase = hostname.endsWith('.pooler.supabase.com')
    ? decodeURIComponent(parsed.username).match(/^postgres\.([^.]+)$/)?.[1]
    : null
  const host = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(hostname) ? 'loopback' : hostname
  return directSupabase || poolerSupabase
    ? `supabase:${directSupabase || poolerSupabase}:${database}`
    : `${host}:${parsed.port || '5432'}:${database}`
}

/** A printable name for a database: never the password, just the project or host. */
export const describeDatabase = url => databaseIdentity(url).replace(/^supabase:([^:]+):.*/, 'Supabase project $1')

/**
 * The development pair, checked: present, one database, and not production.
 * Values already in the environment win over the file, so the dev runner and CI
 * can supply their own development database.
 */
export function developmentDatabase(file = readEnvFile()) {
  const url = process.env.DEVELOPMENT_DATABASE_URL || file.DEVELOPMENT_DATABASE_URL
  const direct = process.env.DEVELOPMENT_DIRECT_URL || file.DEVELOPMENT_DIRECT_URL || url
  if (!url) return null
  for (const production of [file.DATABASE_URL, file.DIRECT_URL].filter(Boolean)) {
    for (const development of [url, direct]) {
      if (databaseIdentity(development) === databaseIdentity(production)) {
        throw new Error('Refusing to run: DEVELOPMENT_DATABASE_URL points at the same database as production DATABASE_URL.')
      }
    }
  }
  if (databaseIdentity(url) !== databaseIdentity(direct)) {
    throw new Error('DEVELOPMENT_DATABASE_URL and DEVELOPMENT_DIRECT_URL resolve to different databases.')
  }
  return { url, direct }
}

/** The production pair from backend/.env (or the environment when there is no file, as on a deploy). */
export function productionDatabase(file = readEnvFile()) {
  const url = file.DATABASE_URL || process.env.DATABASE_URL
  const direct = file.DIRECT_URL || process.env.DIRECT_URL || url
  return url ? { url, direct } : null
}
