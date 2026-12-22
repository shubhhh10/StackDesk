import postgres from 'postgres'
import { empty, check, type Actor, type Command, type State, uid } from './model'
import { apply, visible } from './desk'
export type Identity = { id: string; email: string }
let pool: ReturnType<typeof postgres> | undefined
export function connect(url: string) {
  return postgres(url, {
    max: 2,
    prepare: false,
    connect_timeout: 6,
    idle_timeout: 15,
    ssl: ['127.0.0.1', 'localhost'].includes(new URL(url).hostname) ? false : 'verify-full',
  })
}
type Tx = postgres.TransactionSql
const tables = Object.keys(empty()) as (keyof State)[]
export async function load(tx: Tx) {
  const state = empty()
  for (const table of tables) {
    const [row] =
      await tx`select coalesce(json_agg(t order by t.id),'[]'::json) as data from ${tx('desk.' + table)} t`
    state[table] = row.data
  }
  state.notifications.sort((a, b) => a.created.localeCompare(b.created))
  state.activity.sort((a, b) => a.created.localeCompare(b.created))
  return state
}
export async function save(tx: Tx, before: State, after: State) {
  for (const table of tables) {
    const old = new Map<string, string>(before[table].map((row) => [row.id, JSON.stringify(row)]))
    for (const row of after[table]) {
      if (old.get(row.id) === JSON.stringify(row)) continue
      const name = tx('desk.' + table)
      if (old.has(row.id)) await tx`update ${name} set ${tx({ ...row })} where id=${row.id}`
      else await tx`insert into ${name} ${tx({ ...row })}`
    }
  }
}
export async function execute(
  user: Identity,
  c: Command,
  db = (pool ??= connect(process.env.DATABASE_URL!)),
) {
  // A single library shares queue numbers and member/title checks across copies.
  return db.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(718461)`
    let [account] = await tx`select member,role from desk.users where id=${user.id}`
    if (!account) {
      const email = user.email.toLowerCase()
      const [known] = await tx`select id from desk.members where email=${email}`
      const member = known?.id ?? uid()
      if (!known)
        await tx`insert into desk.members(id,name,email,course) values (${member},${email.split('@')[0]},${email},'Unassigned')`
      check(
        !(await tx`select id from desk.users where member=${member}`).length,
        'Membership already linked. Contact the desk.',
        403,
      )
      ;[account] =
        await tx`insert into desk.users(id,member) values (${user.id},${member}) returning role,member`
    }
    const actor: Actor = { id: account.member, role: account.role }
    const [limit] =
      await tx`update desk.users set hits=case when window_start<now()-interval '1 minute' then 1 else hits+1 end,window_start=case when window_start<now()-interval '1 minute' then now() else window_start end where id=${user.id} returning hits`
    check(limit.hits <= 80, 'Please retry after a minute.', 429)
    const before = await load(tx),
      state = structuredClone(before)
    check(
      state.members.some((m) => m.id === actor.id && m.active),
      'Inactive membership. Contact the desk.',
      403,
    )
    if (c.type === 'member') check(c.id !== actor.id || c.active, 'Cannot deactivate your own account')
    apply(state, actor, c)
    await save(tx, before, state)
    return { actor, state: visible(state, actor) }
  })
}
