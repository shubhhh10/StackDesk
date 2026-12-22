import { sample } from '../lib/sample'
import { empty } from '../lib/model'
import { load, save, connect } from '../lib/store'
async function main() {
  if (!process.env.DATABASE_URL || process.env.ALLOW_SAMPLE !== 'yes')
    throw Error('Use a disposable, migrated database and ALLOW_SAMPLE=yes')
  const db = connect(process.env.DATABASE_URL)
  try {
    await db.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(718461)`
      const current = await load(tx)
      if (current.members.length || current.books.length || current.categories.length)
        throw Error('Database must be empty')
      await save(tx, empty(), sample())
    })
  } finally {
    await db.end()
  }
}
main().catch(() => {
  console.error('Seed failed. Check opt-in, connection, schema and empty database.')
  process.exitCode = 1
})
