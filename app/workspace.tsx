import { useState, useEffect, useRef } from 'react'
import {
  LayoutGrid,
  BookOpen,
  Users,
  ArrowLeftRight,
  Bookmark,
  Coins,
  ChartColumn,
  Settings,
  Bell,
  ReceiptText,
  Search,
  RefreshCw,
  Sun,
  Moon,
  LogOut,
  Menu,
  Plus,
  RotateCcw,
  ArrowRightLeft,
  X,
  UserRound,
} from 'lucide-react'
import { Logo } from './logo'
import { Context, type Dialog, type Props, bookOf, reader, matches, Table, Badge } from './ui'
import { Catalog, Members, Loans, Reservations, Fines, Account } from './views'
import { Panel } from './panel'
import { Dashboard, Reports } from './analytics'
import { fineDue, day, live } from '../lib/model'
const icons = {
  Dashboard: LayoutGrid,
  Catalog: BookOpen,
  Members: Users,
  Loans: ArrowLeftRight,
  Reservations: Bookmark,
  Fines: Coins,
  Reports: ChartColumn,
  Activity: ReceiptText,
  Notifications: Bell,
  Settings,
  Profile: UserRound,
}
type Page = keyof typeof icons
export default function Workspace(props: Props) {
  const { state: s, actor, demo, enter, logout, run, busy } = props,
    staff = actor.role === 'librarian'
  const [page, setPage] = useState<Page>('Dashboard'),
    [dialog, show] = useState<Dialog | null>(null),
    [q, setQ] = useState(''),
    [dark, toggle] = useState(false),
    [mobile, menu] = useState(false),
    [search, setSearch] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const t = setTimeout(() => toggle(localStorage.getItem('deskTheme') === 'dark'), 0)
    const hotkey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        input.current?.focus()
      }
      if (e.key === 'Escape') {
        menu(false)
        setSearch('')
      }
    }
    window.addEventListener('keydown', hotkey)
    return () => {
      clearTimeout(t)
      window.removeEventListener('keydown', hotkey)
    }
  }, [])
  function go(p: string, term = '') {
    setPage(p as Page)
    setQ(term)
    show(null)
    setSearch('')
    menu(false)
    window.scrollTo(0, 0)
  }
  const me = s.members.find((m) => m.id === actor.id)!
  const pages: Page[] = staff
    ? [
        'Dashboard',
        'Catalog',
        'Members',
        'Loans',
        'Reservations',
        'Fines',
        'Reports',
        'Activity',
        'Notifications',
        'Settings',
      ]
    : ['Dashboard', 'Catalog', 'Loans', 'Reservations', 'Fines', 'Notifications', 'Profile']
  const found = [
    ...s.books
      .filter((b) => matches(search, b.title, b.author, b.isbn))
      .map((b) => [b.title, 'Catalog', b.title]),
    ...s.copies
      .filter((c) => matches(search, c.id))
      .map((c) => [c.id + ' · ' + bookOf(s, c.id).title, 'Catalog', c.id]),
    ...(staff
      ? s.members
          .filter((m) => matches(search, m.name, m.email, m.id))
          .map((m) => [m.name, 'Members', m.id])
      : []),
  ].slice(0, 6)
  const notices = [...s.notifications].reverse()
  return (
    <Context.Provider value={{ ...props, go, staff, show, q, setQ }}>
      <div className={'workspace' + (dark ? ' dark' : '')}>
        {mobile && (
          <button className="shade" aria-label="Dismiss navigation" onClick={() => menu(false)} />
        )}
        <aside className={mobile ? 'expanded' : ''}>
          <Logo />
          <div className="eyebrow">WORKSPACE</div>
          <nav>
            {pages.map((p) => {
              const Icon = icons[p]
              return (
                <div key={p}>
                  {p === 'Activity' && <div className="eyebrow">ADMINISTRATION</div>}
                  <button className={page === p ? 'selected' : ''} onClick={() => go(p)}>
                    <Icon />
                    {p === 'Loans' && !staff ? 'My loans' : p}
                    {p === 'Reservations' && (
                      <span className="counter">
                        {
                          s.reservations.filter((h) => live(h) && (staff || h.member === actor.id))
                            .length
                        }
                      </span>
                    )}
                  </button>
                </div>
              )
            })}
          </nav>
          <div className="grow" />
          {demo && (
            <div className="demo">
              <b>Demo workspace</b>
              <small>Sample data · This tab only</small>
              <button onClick={() => enter(staff ? 'student' : 'librarian')}>
                <ArrowRightLeft />
                Switch to {staff ? 'student' : 'librarian'}
              </button>
              <button
                onClick={() => {
                  if (confirm('Reset both demo roles in this tab?')) {
                    enter(actor.role, true)
                    go('Dashboard')
                  }
                }}
              >
                <RotateCcw />
                Reset demo
              </button>
            </div>
          )}
          <div className="identity">
            <button onClick={() => go('Profile')}>
              <span className="avatar">{me.name.slice(0, 1)}</span>
              <span>
                {me.name}
                <small>{staff ? 'Librarian' : 'Student'}</small>
              </span>
            </button>
            <button aria-label="Log out" onClick={logout}>
              <LogOut />
            </button>
          </div>
        </aside>
        <div className="main">
          <header>
            <button className="hamburger" aria-label="Open menu" onClick={() => menu(true)}>
              <Menu />
            </button>
            <div className="finder">
              <Search />
              <input
                ref={input}
                placeholder={staff ? 'Search books, members or barcodes' : 'Search books or barcodes'}
                aria-label="Global search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && found[0]) go(found[0][1], found[0][2])
                }}
              />
              {search ? (
                <button aria-label="Clear" onClick={() => setSearch('')}>
                  <X />
                </button>
              ) : (
                <kbd>⌘ K</kbd>
              )}
              {search && (
                <div className="results">
                  {found.length
                    ? found.map(([name, p, term], i) => (
                        <button key={i} onClick={() => go(p, term)}>
                          {name}
                          <small>{p}</small>
                        </button>
                      ))
                    : 'No matches'}
                </div>
              )}
            </div>
            <div className="tools">
              {demo && <Badge>Demo</Badge>}
              <button aria-label="Refresh" disabled={busy} onClick={() => run({ type: 'read' })}>
                <RefreshCw className={busy ? 'animate-spin' : ''} />
              </button>
              <button
                aria-label="Toggle theme"
                onClick={() => {
                  localStorage.setItem('deskTheme', dark ? 'light' : 'dark')
                  toggle(!dark)
                }}
              >
                {dark ? <Sun /> : <Moon />}
              </button>
              <button aria-label="View notifications" onClick={() => go('Notifications')}>
                <Bell />
                {notices.length > 0 && <i />}
              </button>
            </div>
          </header>
          <main key={page}>
            <div className="row heading">
              <div>
                <h1>{page === 'Dashboard' ? (staff ? 'Library overview' : 'My library') : page}</h1>
                <p>
                  {page === 'Dashboard' ? 'Welcome back, ' + me.name.split(' ')[0] + '. ' : ''}
                  {new Date(day()).toLocaleDateString('en-GB', {
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric',
                    year: 'numeric',
                    timeZone: 'UTC',
                  })}
                </p>
              </div>
              {staff && ['Dashboard', 'Catalog', 'Members', 'Loans'].includes(page) && (
                <div className="flex gap-2">
                  {page === 'Dashboard' && (
                    <button onClick={() => show({ type: 'add' })}>
                      <Plus />
                      Add book
                    </button>
                  )}
                  <button
                    className="primary"
                    onClick={() =>
                      show({ type: page === 'Catalog' ? 'add' : page === 'Members' ? 'member' : 'lend' })
                    }
                  >
                    {page === 'Members' || page === 'Catalog' ? <Plus /> : <ArrowLeftRight />}
                    {page === 'Catalog' ? 'Add book' : page === 'Members' ? 'Add member' : 'Issue book'}
                  </button>
                </div>
              )}
            </div>
            {page === 'Dashboard' &&
              (staff ? (
                <Dashboard />
              ) : (
                <>
                  <div className="cards personal">
                    {[
                      ['Loans', s.loans.filter((l) => l.member && !l.returned).length],
                      ['Reservations', s.reservations.filter((h) => live(h) && h.member).length],
                      ['Fines', '₹' + s.loans.reduce((a, l) => a + fineDue(s, l), 0)],
                    ].map(([name, n]) => (
                      <button key={name} className="card metric" onClick={() => go(String(name))}>
                        {name}
                        <strong>{n}</strong>
                      </button>
                    ))}
                  </div>
                  <h2 className="my-5">My borrowing</h2>
                  <Loans />
                  <h2 className="my-5">Inbox</h2>
                </>
              ))}
            {page === 'Catalog' && <Catalog />}
            {page === 'Members' && <Members />}
            {page === 'Loans' && <Loans />}
            {page === 'Reservations' && <Reservations />}
            {page === 'Fines' && <Fines />}
            {page === 'Reports' && <Reports />}
            {page === 'Activity' && (
              <section>
                <Table
                  heads={['When', 'Operator', 'Action', 'Details']}
                  rows={[...s.activity]
                    .reverse()
                    .map((a) => [
                      new Date(a.created).toLocaleString(),
                      reader(s, a.actor),
                      a.action,
                      a.detail,
                    ])}
                />
              </section>
            )}
            {(page === 'Notifications' || (!staff && page === 'Dashboard')) && (
              <section>
                <Table
                  heads={['Date', 'Reader', 'Message']}
                  rows={notices.map((n) => [n.created, reader(s, n.member), n.message])}
                />
              </section>
            )}
            {(page === 'Settings' || page === 'Profile') && <Account settings={page === 'Settings'} />}
          </main>
        </div>
        {dialog && <Panel dialog={dialog} />}
      </div>
    </Context.Provider>
  )
}
