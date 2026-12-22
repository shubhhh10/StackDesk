import { createClient } from '@supabase/supabase-js'
import { execute } from '../../../lib/store'
import { schema, check, DeskError } from '../../../lib/model'
export const runtime = 'nodejs'
const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
export async function POST(req: Request) {
  try {
    const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1]
    check(token, 'Please sign in', 401)
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
      key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    check(url && key && process.env.DATABASE_URL, 'Cloud access is not configured. Try demo.', 503)
    const auth = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    const {
      data: { user },
      error,
    } = await auth.auth.getUser(token)
    check(!error && user?.email && user.email_confirmed_at, 'Sign in with a confirmed email', 401)
    const body = await req.text()
    check(body.length <= 500000, 'Request too large', 413)
    const cmd = schema.safeParse(JSON.parse(body))
    check(cmd.success, 'Invalid request. Check the fields and try again.', 400)
    return reply(await execute({ id: user.id, email: user.email }, cmd.data))
  } catch (err) {
    if (err instanceof DeskError) return reply({ error: err.message }, err.status)
    if (err instanceof SyntaxError) return reply({ error: 'Expected JSON' }, 400)
    if ((err as { code?: string }).code === '23505')
      return reply({ error: 'Duplicate record. Refresh and retry.' }, 409)
    return reply({ error: 'Cannot reach the library. Check database and authentication settings.' }, 503)
  }
}
