import { basename } from 'node:path'
import { describeDatabase, developmentDatabase, productionDatabase, readEnvFile } from './database-target.js'

// Points every seed and cleanup script in prisma/ at the DEVELOPMENT database.
//
// backend/.env carries production in DATABASE_URL / DIRECT_URL, and db/prisma.js
// connects to whatever DATABASE_URL says. A script that only imported
// db/prisma.js would therefore seed or clean production. Importing this module
// FIRST, before anything that loads db/prisma.js, swaps in the development pair
// (see database-target.js) and refuses to run if it is the production database.
//
// Production is reachable only on purpose: the cleanup scripts (which exist to
// prepare a database for real users) accept --production. Seeds never do.

const PRODUCTION_ALLOWED = new Set(['clean-seed-data.js', 'clean-bookings.js'])

const file = readEnvFile()
const script = basename(process.argv[1] ?? '')

if (process.argv.includes('--production')) {
  if (!PRODUCTION_ALLOWED.has(script)) {
    throw new Error(`${script} only runs against the development database; --production is not accepted here.`)
  }
  const production = productionDatabase(file)
  if (!production) throw new Error('--production needs DATABASE_URL in backend/.env.')
  process.env.DATABASE_URL = production.url
  process.env.DIRECT_URL = production.direct
  console.warn(`\n*** PRODUCTION database (${describeDatabase(production.url)}), because --production was given. ***\n`)
} else {
  const development = developmentDatabase(file)
  if (!development) {
    throw new Error('DEVELOPMENT_DATABASE_URL is not set (backend/.env). Seed and cleanup scripts only run against the development database.')
  }
  process.env.DATABASE_URL = development.url
  process.env.DIRECT_URL = development.direct
  console.log(`Database: development (${describeDatabase(development.url)})`)
}
