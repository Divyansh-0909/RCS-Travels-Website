import { defineConfig } from 'prisma/config'
import { describeDatabase, productionDatabase } from './prisma/database-target.js'

// The deliberate way to point Prisma's CLI at PRODUCTION, used by
// `npm run db:deploy:production` (see DEPLOY.md, "Migrations"). Everything else
// goes through prisma.config.js, which targets the development database.
// Uses DIRECT_URL from backend/.env: migrate needs a direct (or session-mode)
// connection, not the transaction pooler.

const production = productionDatabase()
if (!production) throw new Error('Production migrations need DATABASE_URL (and ideally DIRECT_URL) in backend/.env.')
console.error(`\n*** Prisma: PRODUCTION database (${describeDatabase(production.direct)}) ***\n`)

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: { url: production.direct },
})
