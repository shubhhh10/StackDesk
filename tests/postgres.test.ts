import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { connect, execute } from '../lib/store'
import { POST } from '../app/api/desk/route'
import { uid } from '../lib/model'
const url = process.env.TEST_DATABASE_URL
test('isolated PostgreSQL and API with stub identity provider', { skip: !url }, async () => {
  const db = connect(url!)
  const admin = { id: uid(), email: 'desk@example.invalid' }
  const other = { id: uid(), email: 'other@example.invalid' }
  const provider = createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json')
    const token = req.headers.authorization
    if (token !== 'Bearer fixture' && token !== 'Bearer student') {
      res.writeHead(401)
      res.end('{}')
      return
    }
    res.end(
      JSON.stringify({
        ...(token === 'Bearer fixture' ? admin : other),
        email_confirmed_at: new Date().toISOString(),
      }),
    )
  })
  try {
    assert.equal(
      (await db`select to_regnamespace('desk') as schema`)[0].schema,
      null,
      'Use a fresh test database',
    )
    await db.unsafe(readFileSync('db/001_initial.sql', 'utf8'))
    const { actor } = await execute(admin, { type: 'read' }, db)
    assert.equal(actor.role, 'student')
    await db`update desk.users set role='librarian' where id=${admin.id}`
    const { actor: b } = await execute(other, { type: 'read' }, db)
    const row = {
      title: 'Dune',
      author: 'Frank Herbert',
      year: 1965,
      category: 'Fiction',
      genre: 'Sci-fi',
      cover: '',
      publisher: '',
      isbn: '',
      barcode: 'B1',
      shelf: 'A',
    }
    await execute(admin, { type: 'add', ...row }, db)
    await assert.rejects(execute(admin, { type: 'import', rows: [{ ...row, barcode: 'B2' }, row] }, db))
    const results = await Promise.allSettled(
      [actor.id, b.id].map((member) => execute(admin, { type: 'lend', member, copy: 'B1' }, db)),
    )
    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1)
    const state = (await execute(admin, { type: 'read' }, db)).state
    assert.equal(state.copies.length, 1)
    assert.equal(state.loans.length, 1)
    const member = state.loans[0].member === b.id ? actor.id : b.id
    await execute(admin, { type: 'reserve', member, copy: 'B1' }, db)
    const returned = await execute(admin, { type: 'return', id: state.loans[0].id }, db)
    assert.equal(returned.state.notifications[0].member, member)
    await new Promise<void>((resolve) => provider.listen(0, '127.0.0.1', resolve))
    const addr = provider.address()
    assert.ok(addr && typeof addr === 'object')
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:' + addr.port
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'test-only'
    process.env.DATABASE_URL = url
    async function post(token: string, body: unknown) {
      return POST(
        new Request('https://desk.example/api/desk', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + token },
          body: JSON.stringify(body),
        }),
      )
    }
    assert.equal((await post('fixture', { type: 'read' })).status, 200)
    assert.equal((await post('student', { type: 'add', ...row })).status, 403)
    assert.equal((await post('fixture', { type: 'add' })).status, 400)
    assert.equal((await post('invalid', { type: 'read' })).status, 401)
    await db`alter table desk.settings rename to settings_missing`
    assert.equal((await post('fixture', { type: 'read' })).status, 503)
    await db`alter table desk.settings_missing rename to settings`
  } finally {
    provider.close()
    await db.end()
  }
})
