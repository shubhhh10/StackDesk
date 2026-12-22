'use client'
import { useState, useEffect, useRef, type FormEvent } from 'react'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { ArrowRight, GraduationCap, LibraryBig, RefreshCw, AlertCircle, CheckCircle } from 'lucide-react'
import { apply, visible } from '../lib/desk'
import { sample } from '../lib/sample'
import { type State, type Actor, type Role, schema } from '../lib/model'
import Workspace from './workspace'
import { Logo } from './logo'
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
const cloud = !!(url?.startsWith('https://') && key)
type Session = { state: State; actor: Actor }
const demoKey = 'stackdesk.demo.v1'
async function remote(client: SupabaseClient, command: unknown): Promise<Session> {
  const { data } = await client.auth.getSession()
  if (!data.session) throw Error('Session expired. Please sign in again.')
  const res = await fetch('/api/desk', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + data.session.access_token,
    },
    body: JSON.stringify(command),
  })
  const json = await res.json()
  if (!res.ok) throw Error(json.error)
  return json
}
export default function Home() {
  const [session, set] = useState<Session | null>(null),
    [demo, setDemo] = useState(false),
    [mode, change] = useState('Sign in'),
    [loading, load] = useState(true),
    [busy, lock] = useState(false),
    [msg, tell] = useState(''),
    [error, fail] = useState('')
  const client = useRef<SupabaseClient | null>(null),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  function toast(text: string) {
    tell(text)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => tell(''), 3500)
  }
  function enter(role: Role, reset = false) {
    const actor: Actor = { id: role === 'librarian' ? 'M101' : 'M102', role }
    const state: State = reset
      ? sample()
      : (JSON.parse(sessionStorage.getItem(demoKey) || 'null') ?? sample())
    apply(state, actor, { type: 'read' })
    sessionStorage.setItem(demoKey, JSON.stringify(state))
    sessionStorage.setItem('deskRole', role)
    set({ state: visible(state, actor), actor })
    setDemo(true)
    fail('')
  }
  useEffect(() => {
    let disposed = false
    let unsubscribe: (() => void) | undefined
    const init = async () => {
      const recovery = location.hash.includes('type=recovery')
      const role = sessionStorage.getItem('deskRole') as Role | null
      if (cloud) {
        const supa = (client.current ??= createClient(url!, key!))
        const listener = supa.auth.onAuthStateChange((event) => {
          if (!disposed && event === 'PASSWORD_RECOVERY') change('New password')
          if (!disposed && event === 'SIGNED_OUT' && !sessionStorage.getItem('deskRole')) set(null)
        })
        unsubscribe = () => listener.data.subscription.unsubscribe()
        const { data } = await supa.auth.getSession()
        if (disposed) return
        if (recovery) {
          sessionStorage.removeItem('deskRole')
          change('New password')
          return
        }
        if (!role && data.session) {
          set(await remote(supa, { type: 'read' }))
          return
        }
      }
      if (role && !disposed) enter(role)
    }
    init()
      .catch((e) => fail(e.message))
      .finally(() => load(false))
    return () => {
      disposed = true
      unsubscribe?.()
    }
  }, [])
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    fail('')
    lock(true)
    const form = new FormData(e.currentTarget),
      email = String(form.get('email')).trim(),
      password = String(form.get('password')),
      supa = client.current!
    try {
      if (mode === 'Reset password') {
        const { error } = await supa.auth.resetPasswordForEmail(email, {
          redirectTo: location.origin + '/',
        })
        if (error) throw error
        toast('Check your email for a reset link.')
        change('Sign in')
        return
      }
      if (mode === 'New password') {
        const { error } = await supa.auth.updateUser({ password })
        if (error) throw error
        toast('Password updated')
        change('Sign in')
      } else {
        const result =
          mode === 'Register'
            ? await supa.auth.signUp({
                email,
                password,
                options: { emailRedirectTo: location.origin + '/' },
              })
            : await supa.auth.signInWithPassword({ email, password })
        if (result.error) throw result.error
        if (!result.data.session) {
          toast('Confirm your email, then sign in.')
          change('Sign in')
          return
        }
      }
      set(await remote(supa, { type: 'read' }))
      setDemo(false)
    } catch (e) {
      fail((e as Error).message)
    } finally {
      lock(false)
    }
  }
  async function run(input: unknown) {
    const parsed = schema.safeParse(input)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      fail(issue.path.join(' · ') + ' — ' + issue.message)
      return false
    }
    lock(true)
    fail('')
    try {
      if (demo) {
        const next = JSON.parse(sessionStorage.getItem(demoKey)!) as State
        apply(next, session!.actor, parsed.data)
        sessionStorage.setItem(demoKey, JSON.stringify(next))
        set({ state: visible(next, session!.actor), actor: session!.actor })
      } else set(await remote(client.current!, parsed.data))
      toast(parsed.data.type === 'read' ? 'Up to date' : 'Changes saved')
      return true
    } catch (e) {
      fail((e as Error).message)
      return false
    } finally {
      lock(false)
    }
  }
  async function logout() {
    if (!demo && client.current) await client.current.auth.signOut({ scope: 'local' })
    sessionStorage.removeItem('deskRole')
    set(null)
    setDemo(false)
    change('Sign in')
    fail('')
  }
  return (
    <>
      {(error || msg) && (
        <button
          className={'toast ' + (error ? 'bad' : '')}
          role="alert"
          onClick={() => {
            fail('')
            tell('')
          }}
        >
          {error ? <AlertCircle /> : <CheckCircle />}
          {error || msg} ×
        </button>
      )}
      {loading ? (
        <div className="skeleton animate-pulse">Opening library…</div>
      ) : session ? (
        <Workspace
          key={session.actor.id}
          {...session}
          demo={demo}
          enter={enter}
          logout={logout}
          run={run}
          busy={busy}
          notify={fail}
          error={error}
        />
      ) : (
        <main className="landing">
          <div className="intro">
            <Logo />
            <div>
              <div className="eyebrow">LIBRARY WORKSPACE</div>
              <h1>
                Every book.
                <br />
                Every reader.
                <br />
                <em>One desk.</em>
              </h1>
              <p>Keep checkouts, holds and returns together, from the first scan to the last shelf.</p>
            </div>
            <div className="spines" aria-hidden>
              {[
                'DUNE',
                'DESIGN',
                '',
                'COSMOS',
                'Fiction',
                '',
                'CODE',
                '',
                'ART',
                '1984',
                '',
                'THE GUIDE',
                '',
                'DATA',
                '',
                '',
              ].map((n, i) => (
                <i key={i}>{n}</i>
              ))}
            </div>
          </div>
          <div className="login">
            <div>
              <h2>{cloud ? mode : 'Try StackDesk'}</h2>
              <p>
                {cloud
                  ? 'Use your library email to access your account.'
                  : 'Explore the campus library from either side of the desk.'}
              </p>
              {cloud && (
                <form onSubmit={submit} className="grid gap-4">
                  {mode !== 'New password' && (
                    <label>
                      Email
                      <input name="email" type="email" required />
                    </label>
                  )}
                  {mode !== 'Reset password' && (
                    <label>
                      Password
                      <input name="password" type="password" minLength={8} required />
                    </label>
                  )}
                  <button className="primary" disabled={busy}>
                    {mode}
                    <ArrowRight />
                  </button>
                  <div className="row">
                    {mode === 'Sign in' ? (
                      <>
                        <button type="button" onClick={() => change('Register')}>
                          Register
                        </button>
                        <button type="button" onClick={() => change('Reset password')}>
                          Forgot password?
                        </button>
                      </>
                    ) : (
                      <button type="button" onClick={() => change('Sign in')}>
                        Back to sign in
                      </button>
                    )}
                  </div>
                </form>
              )}
              <div className="eyebrow mt-8 mb-4">TRY DEMO · NO ACCOUNT NEEDED</div>
              <button className="choice" onClick={() => enter('librarian')}>
                <LibraryBig />
                <span>
                  Librarian demo<small>Manage the collection and issue books</small>
                </span>
                <ArrowRight />
              </button>
              <button className="choice" onClick={() => enter('student')}>
                <GraduationCap />
                <span>
                  Student demo<small>Find books and manage reservations</small>
                </span>
                <ArrowRight />
              </button>
              <p className="flex items-center gap-2 text-xs">
                <RefreshCw />
                Demo changes stay in this tab. Reset anytime.
              </p>
            </div>
          </div>
        </main>
      )}
    </>
  )
}
