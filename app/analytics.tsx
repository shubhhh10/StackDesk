import { useState } from 'react'
import {
  AreaChart,
  Area,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
  ResponsiveContainer,
  PieChart,
  Pie,
} from 'recharts'
import {
  LibraryBig,
  BookOpenCheck,
  ArrowLeftRight,
  Clock3,
  Users,
  Bookmark,
  Download,
  Printer,
  ArrowRight,
} from 'lucide-react'
import { day, late } from '../lib/model'
import { totals, counts, series } from '../lib/stats'
import { Table, Title, Badge, useDesk, bookOf, reader, Select, dateLabel } from './ui'
import { download } from './views'
const colors = ['#148574', '#f3ae57', '#698cca', '#ab91cc', '#d77762', '#9cb775']
const labels = ['Total copies', 'Available', 'Issued', 'Overdue', 'Members', 'Active holds']
function Charts({
  start,
  end,
  monthly,
  report = false,
}: {
  start: string
  end: string
  monthly: boolean
  report?: boolean
}) {
  const { state: s } = useDesk()
  const points = series(s, start, end, monthly)
  const categories = counts(
    report
      ? s.loans
          .filter((l) => l.issued >= start && l.issued <= end)
          .map((l) => bookOf(s, l.copy).category)
      : s.copies.filter((c) => !c.archived).map((c) => bookOf(s, c.id).category),
  ).map((x, i) => ({ ...x, fill: colors[i % colors.length] }))
  const total = categories.reduce((a, b) => a + b.value, 0)
  return (
    <div className="charts">
      <section className="pad">
        <div className="row">
          <h2>Borrowing trends</h2>
          <div className="legend">
            <i />
            Issued
            <i />
            Returned
          </div>
        </div>
        <div className="plot">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart data={points} margin={{ left: -22, top: 14, right: 18, bottom: 0 }}>
              <defs>
                <linearGradient id="green" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#118273" stopOpacity={0.22} />
                  <stop offset="100%" stopColor="#118273" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 4" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tickMargin={10} minTickGap={15} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: 'var(--panel)', borderRadius: 10 }} />
              <Area
                dataKey="Issued"
                stroke="#148574"
                type="monotone"
                strokeWidth={3}
                fill="url(#green)"
                isAnimationActive={false}
                dot={{ r: 3 }}
              />
              <Area
                dataKey="Returned"
                type="monotone"
                stroke="#e7a34e"
                strokeWidth={2.5}
                fill="none"
                isAnimationActive={false}
                dot={{ r: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>
      <section className="pad">
        <h2>{report ? 'Loans by category' : 'Collection by category'}</h2>
        <div className="donut">
          <div className="circle">
            <PieChart width={164} height={164}>
              <Pie
                data={categories}
                dataKey="value"
                nameKey="name"
                innerRadius={58}
                outerRadius={78}
                paddingAngle={2}
                stroke="none"
                isAnimationActive={false}
              />
              <Tooltip contentStyle={{ background: 'var(--panel)' }} />
            </PieChart>
            <div>
              {total}
              <small>{report ? 'Loans' : 'Copies'}</small>
            </div>
          </div>
          <div className="key">
            {categories.map((x) => (
              <div key={x.name}>
                <i style={{ background: x.fill }} />
                {x.name}
                <b>{x.value}</b>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
function Leaders({ start = '', end = day(), reports = false }) {
  const { state: s } = useDesk()
  const loans = s.loans.filter((l) => l.issued >= start && l.issued <= end)
  const byBook = counts(loans.map((l) => bookOf(s, l.copy).id)),
    byReader = counts(loans.map((l) => l.member))
  const overdue = s.loans
    .filter((l) => late(l) && !l.returned)
    .sort((a, b) => a.due.localeCompare(b.due))
  return (
    <div className="charts half">
      <section>
        <h2 className="pad">Most borrowed</h2>
        <Table
          heads={['Title', 'Issues']}
          size={5}
          rows={byBook
            .slice(0, 5)
            .map((x) => [<Title key={x.name} book={s.books.find((b) => b.id === x.name)!} />, x.value])}
        />
      </section>
      <section>
        <h2 className="pad">{reports ? 'Most active borrowers' : 'Needs attention'}</h2>
        {reports ? (
          <Table
            heads={['Member', 'Issues']}
            rows={byReader.slice(0, 5).map((x) => [reader(s, x.name), x.value])}
          />
        ) : (
          <Table
            heads={['Overdue copy', 'Reader', 'Days late']}
            rows={overdue.map((l) => [l.copy, reader(s, l.member), late(l)])}
          />
        )}
      </section>
    </div>
  )
}
export function Dashboard() {
  const { state: s, go } = useDesk()
  const metrics = totals(s),
    icons = [LibraryBig, BookOpenCheck, ArrowLeftRight, Clock3, Users, Bookmark]
  const now = new Date(),
    start = day(0, Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1))
  const transactions = s.loans
    .flatMap((l) => [
      { l, at: l.issued, action: 'Issued' },
      ...(l.returned ? [{ l, at: l.returned, action: 'Returned' }] : []),
    ])
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 5)
  return (
    <>
      <div className="cards">
        {metrics.map((n, i) => {
          const Icon = icons[i]
          return (
            <div key={i} className="card metric">
              <div className="row">
                {labels[i]}
                <Icon />
              </div>
              <strong>{n}</strong>
            </div>
          )
        })}
      </div>
      <Charts start={start} end={day()} monthly />
      <section>
        <div className="row pad">
          <h2>Recent transactions</h2>
          <button className="plain" onClick={() => go('Loans')}>
            All loans <ArrowRight />
          </button>
        </div>
        <Table
          heads={['Book', 'Member', 'Action', 'Date', 'Barcode']}
          rows={transactions.map(({ l, at, action }) => [
            <Title key="title" book={bookOf(s, l.copy)} />,
            reader(s, l.member),
            <Badge key="a">{action}</Badge>,
            dateLabel(at),
            l.copy,
          ])}
        />
      </section>
      <Leaders />
    </>
  )
}
export function Reports() {
  const { state: s } = useDesk()
  const [start, from] = useState(day(-29)),
    [end, to] = useState(day()),
    [preset, set] = useState('Monthly')
  const rows = s.loans.filter((l) => l.issued >= start && l.issued <= end)
  const valid = start && end && start <= end && Date.parse(end) - Date.parse(start) <= 365 * 86400000
  function exportRows() {
    download(
      'loans-' + start,
      rows.map((l) => ({
        ...l,
        title: bookOf(s, l.copy).title,
        category: bookOf(s, l.copy).category,
        reader: reader(s, l.member),
        lateDays: late(l),
      })),
    )
  }
  return (
    <>
      <section className="filters">
        <Select
          label="Range"
          value={preset}
          set={(x) => {
            set(x)
            if (x !== 'Custom') {
              from(day(x === 'Daily' ? 0 : x === 'Weekly' ? -6 : -29))
              to(day())
            }
          }}
          options={['Daily', 'Weekly', 'Monthly', 'Custom']}
        />
        <label>
          From
          <input
            type="date"
            value={start}
            onChange={(e) => {
              set('Custom')
              from(e.target.value)
            }}
          />
        </label>
        <label>
          Through
          <input
            type="date"
            value={end}
            onChange={(e) => {
              set('Custom')
              to(e.target.value)
            }}
          />
        </label>
        <button disabled={!valid || !rows.length} onClick={exportRows}>
          <Download />
          CSV
        </button>
        <button disabled={!valid} onClick={() => window.print()}>
          <Printer />
          Print
        </button>
      </section>
      {!valid ? (
        <p>Select up to 366 consecutive days in order.</p>
      ) : (
        <>
          <p>
            {start} – {end} · {rows.length} issues ·{' '}
            {s.loans.filter((l) => l.returned && l.returned >= start && l.returned <= end).length}{' '}
            returns · {rows.filter((l) => !l.returned && late(l)).length} still overdue from these issues
          </p>
          <Charts
            start={start}
            end={end}
            monthly={Date.parse(end) - Date.parse(start) > 45 * 86400000}
            report
          />
          <Leaders start={start} end={end} reports />
        </>
      )}
    </>
  )
}
