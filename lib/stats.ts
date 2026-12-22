import { type State, day, late, live, status } from './model'
export function totals(s: State) {
  const copies = s.copies.filter((c) => !c.archived),
    issued = s.loans.filter((l) => !l.returned)
  return [
    copies.length,
    copies.filter((c) => status(s, c) === 'Available').length,
    issued.length,
    issued.filter((l) => late(l)).length,
    s.members.length,
    s.reservations.filter(live).length,
  ]
}
export function counts(keys: string[]) {
  const map = new Map<string, number>()
  for (const k of keys) map.set(k, (map.get(k) || 0) + 1)
  return [...map].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
}
export function series(s: State, start: string, end: string, monthly: boolean) {
  if (!start || !end || start > end) return []
  const points = new Map<string, { name: string; Issued: number; Returned: number }>()
  const key = (d: string) => (monthly ? d.slice(0, 7) : d)
  for (let d = start; d <= end && points.size < 370; d = day(1, Date.parse(d))) {
    const id = key(d)
    points.set(id, {
      name: monthly
        ? new Date(d).toLocaleDateString('en-GB', {
            month: 'short',
            timeZone: 'UTC',
            year: end.slice(0, 4) === start.slice(0, 4) ? undefined : '2-digit',
          })
        : d.slice(5),
      Issued: 0,
      Returned: 0,
    })
  }
  for (const l of s.loans) {
    const i = points.get(key(l.issued))
    if (i && l.issued >= start && l.issued <= end) i.Issued++
    const r = l.returned && points.get(key(l.returned))
    if (r && l.returned! >= start && l.returned! <= end) r.Returned++
  }
  return [...points.values()]
}
