import { test } from 'node:test'
import assert from 'node:assert/strict'
import { apply, visible } from '../lib/desk'
import { day, empty, fineDue, schema, queue, type Actor } from '../lib/model'
import { series, totals } from '../lib/stats'
import { sample } from '../lib/sample'
import { POST } from '../app/api/desk/route'
const staff: Actor = { id: 'lib', role: 'librarian' },
  student: Actor = { id: 'A', role: 'student' }
const row = {
  title: 'The Guide',
  year: 1958,
  genre: '',
  publisher: '',
  category: 'Fiction',
  cover: '',
  author: 'Narayan',
  isbn: '',
  barcode: 'B',
  shelf: 'A2',
}
function setup() {
  const s = empty()
  for (const id of ['A', 'B', 'C'])
    s.members.push({ id, name: id, email: id + '@example.org', active: true, course: 'CS' })
  apply(s, staff, { ...row, type: 'add' })
  apply(s, staff, { type: 'lend', copy: 'B', member: 'A' })
  return s
}
test('zero state', () => assert.deepEqual(totals(empty()), [0, 0, 0, 0, 0, 0]))
test('sample analytics reflect copy and hold counts', () => {
  const s = sample()
  assert.deepEqual(totals(s), [64, 42, 22, 5, 24, 9])
  assert.equal(
    series(s, day(-200), day(), true).reduce((a, b) => a + b.Issued, 0),
    s.loans.length,
  )
})
test('input validation', () => {
  for (const extra of [
    { year: -2 },
    { title: ' ' },
    { isbn: 'no' },
    { barcode: 'a b' },
    { cover: 'javascript:alert(1)' },
  ])
    assert.equal(schema.safeParse({ ...row, type: 'add', ...extra }).success, false)
})
test('barcode uniqueness', () =>
  assert.throws(() => apply(setup(), staff, { ...row, type: 'add' }), /Barcode/))
test('title uniqueness across copies', () => {
  const s = setup()
  apply(s, staff, { type: 'copy', book: s.books[0].id, barcode: 'C', shelf: 'B2' })
  assert.throws(() => apply(s, staff, { type: 'lend', copy: 'C', member: 'A' }), /already/)
})
test('no return twice', () => {
  const s = setup(),
    cmd = { type: 'return' as const, id: s.loans[0].id }
  apply(s, staff, cmd)
  assert.throws(() => apply(s, staff, cmd), /Already/)
})
test('due date is inclusive and fine rate fixed at issue', () => {
  const s = setup(),
    l = s.loans[0]
  apply(s, staff, { type: 'settings', rate: 100, pickup: 1, days: 30 })
  assert.equal(fineDue(s, l, l.due), 0)
  apply(s, staff, { type: 'return', id: l.id }, day(16))
  assert.equal(fineDue(s, l), 10)
  apply(s, staff, { type: 'pay', id: l.id })
  assert.equal(fineDue(s, l), 0)
  assert.throws(() => apply(s, staff, { type: 'pay', id: l.id }))
})
test('duplicate hold, blocked renewal, expiry and next reader', () => {
  const s = setup(),
    id = s.loans[0].id
  const cmd = { type: 'reserve' as const, member: 'B', copy: 'B' }
  apply(s, staff, cmd)
  assert.throws(() => apply(s, staff, cmd))
  apply(s, staff, { ...cmd, member: 'C' })
  assert.throws(() => apply(s, staff, { type: 'renew', id }))
  apply(s, staff, { type: 'return', id })
  assert.equal(queue(s, 'B')[0].member, 'B')
  assert.throws(() => apply(s, staff, { type: 'lend', copy: 'B', member: 'C' }))
  apply(s, staff, { type: 'read' }, day(3))
  assert.equal(queue(s, 'B')[0].member, 'C')
  assert.equal(s.notifications.length, 3)
})
test('student privacy and authorization', () => {
  const s = setup()
  assert.throws(() => apply(s, student, { type: 'return', id: s.loans[0].id }))
  assert.throws(() => apply(s, student, { type: 'reserve', member: 'C', copy: 'B' }))
  const redacted = visible(s, { role: 'student', id: 'B' })
  assert.equal(redacted.loans[0].member, '')
  assert.equal(redacted.members.length, 1)
  assert.equal(redacted.activity.length, 0)
})
test('API rejects anonymous requests before database access', async () => {
  assert.equal((await POST(new Request('https://example.org', { method: 'POST' }))).status, 401)
})
test('API handles missing configuration', async () => {
  delete process.env.DATABASE_URL
  assert.equal(
    (
      await POST(
        new Request('https://example.org', {
          method: 'POST',
          headers: { authorization: 'Bearer invalid' },
        }),
      )
    ).status,
    503,
  )
})
