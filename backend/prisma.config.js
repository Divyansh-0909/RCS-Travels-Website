import { defineConfig } from 'prisma/config'
import { describeDatabase, developmentDatabase, readEnvFile } from './prisma/database-target.js'

// Prisma's own CLI (migrate dev, db push, studio, migrate deploy) targets the
// DEVELOPMENT database by default. backend/.env carries production in
// DATABASE_URL / DIRECT_URL, so reading those here, as this file used to, made
// every local `npm run db:*` a production command.
//
//   1. A URL supplied in the environment (not just copied from backend/.env) is
//      used as given: the dev runner, CI and throwaway test databases set their own.
//   2. Otherwise the development pair from backend/.env, checked to be a different
//      database from production (prisma/database-target.js).
//   3. Production only through prisma.production.config.js: `npm run db:deploy:production`.
//
// migrate and studio need a DIRECT (or session-mode) connection: migrate takes an
// advisory lock and runs DDL in a transaction, neither of which survives a
// transaction-mode pooler. The app runtime reads DATABASE_URL separately in
// db/prisma.js, so that one can be the pooler.

const file = readEnvFile()
const fromEnvironment = process.env['DIRECT_URL'] || process.env['DATABASE_URL']
const suppliedExplicitly = fromEnvironment && ![file.DIRECT_URL, file.DATABASE_URL].includes(fromEnvironment)

let url
if (suppliedExplicitly) {
  url = fromEnvironment
} else {
  const development = developmentDatabase(file)
  if (development) {
    url = development.direct
    console.error(`Prisma: development database (${describeDatabase(url)})`)
  } else if (Object.keys(file).length === 0) {
    // No backend/.env at all (a deploy or CI box): only the environment can say.
    url = fromEnvironment
  } else {
    console.error('Prisma: no DEVELOPMENT_DATABASE_URL in backend/.env, so no database is configured. '
      + 'Production migrations go through `npm run db:deploy:production`.')
  }
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: { url },
})
