import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useWorld } from '../../core/practice-ui'
import { WorldMark, useChanges, when } from '../discover/ui'
import type { World } from './catalogue'
import { comparePackets, namedPeriods, previous, yearEarlier, type Comparison } from './compare'
import type { Period } from './contract'
import { Notice, PeriodPicker, ScopePicker, WorldPicker, ready, worldsAfter, type PeriodChoice } from './controls'
import { amount, change } from './export'
import { buildPacket } from './packet'
import { periodOf } from './presets'
import type { Authorization } from './scopes'

export function ComparePage() {
  const { db, today, zone } = useWorld()
  const [second, setSecond] = useState<PeriodChoice>(() => ({ kind: 'last-month', period: periodOf('last-month', today) }))
  const [first, setFirst] = useState<PeriodChoice>({ kind: 'previous' })
  const [auth, setAuth] = useState<Authorization>({ scope: 'local' })
  const [worlds, setWorlds] = useState<World[]>(['Library', 'Cinema', 'Skills', 'Workshop'])
  const [done, setDone] = useState<{ key: string; comparison: Comparison }>()
  const [state, setState] = useState<'idle' | 'busy' | string>('idle')
  const named = useLiveQuery(() => namedPeriods(db, today), [db, today]) ?? []
  const b = second.period
  const a = !ready(b) ? undefined : first.kind === 'previous' ? previous(b) : first.kind === 'year-earlier' ? yearEarlier(b) : first.period
  // Changed records take the table away too, so it never shows figures that are no longer true.
  const key = JSON.stringify([a, b, auth, worlds, useChanges(db)])
  // A table always belongs to the choices above it: changing one of them takes the table away.
  const result = done?.key === key ? done.comparison : undefined
  const extra = named.map((n) => ({ ...n, label: n.label + (n.approximate ? ' (approximate dates)' : '') }))
  async function run() {
    if (!ready(a) || !ready(b)) return
    setState('busy')
    try {
      const make = (period: Period) => buildPacket(db, { purpose: 'Comparison', period, worlds, events: 'none' }, auth, { zone, today })
      const [x, y] = await Promise.all([make(a), make(b)])
      setDone({ key, comparison: comparePackets(x.packet, y.packet) })
      setState('idle')
    } catch (e) {
      setState(e instanceof Error ? e.message : String(e))
    }
  }
  const approximate = named.some((n) => n.approximate && (n.id === first.kind || n.id === second.kind))
  return (
    <>
      <section className="cx-hero">
        <p className="cx-kicker">The Research Desk</p>
        <h1>Set two periods side by side</h1>
        <p>Months, years, arcs, life chapters or any dates of your own. The table shows what differs. Why it differs is for you to say.</p>
      </section>
      <form className="rd-form" onSubmit={(e) => { e.preventDefault(); void run() }}>
        <div className="cx-filters">
          <PeriodPicker label="Earlier period" value={first} today={today} onChange={setFirst} extra={[{ id: 'previous', label: 'The period just before' }, { id: 'year-earlier', label: 'The same dates a year earlier' }, ...extra]} />
          <PeriodPicker label="Later period" value={second} today={today} onChange={setSecond} extra={extra} />
        </div>
        {ready(a) && ready(b) && <p className="cx-muted">{when(a.from)} to {when(a.to)}, then {when(b.from)} to {when(b.to)}.</p>}
        <WorldPicker auth={auth} worlds={worlds} onChange={setWorlds} />
        <details className="cx-about"><summary>Privacy</summary><ScopePicker auth={auth} onChange={(next) => { setWorlds(worldsAfter(next, auth, worlds)); setAuth(next) }} /></details>
        <button className="rd-button" disabled={state === 'busy' || !worlds.length || !ready(a) || !ready(b)}>{state === 'busy' ? 'Comparing…' : 'Compare'}</button>
      </form>
      <p role="status" className="cx-status">{state !== 'idle' && state !== 'busy' ? 'The comparison failed: ' + state : result ? (result.changes.length ? result.changes.length + ' figures compared' : 'Nothing was recorded in either period.') : ''}</p>
      {result && result.changes.length > 0 && (
        <section className="rd-compare" aria-label="Comparison">
          {approximate && <Notice>One of these chapters has an approximate date, so its whole first and last month or year is counted.</Notice>}
          {result.notes.map((n) => <p key={n} className="cx-muted">{n}</p>)}
          <div className="rd-scroll" tabIndex={0} role="region" aria-label="Comparison table">
            <table>
              <thead><tr><th scope="col">Figure</th><th scope="col">{when(result.a.from)} to {when(result.a.to)}<small>{result.a.days} days</small></th><th scope="col">{when(result.b.from)} to {when(result.b.to)}<small>{result.b.days} days</small></th><th scope="col">Difference</th></tr></thead>
              <tbody>
                {result.changes.map((c) => {
                  const side = (s: typeof c.a) => (s.state === 'none' ? 'none recorded' : s.state === 'unmeasured' ? 'not measured' : amount(s.value, c.unit, c.currency) + (s.state === 'partial' ? ' *' : ''))
                  const [, ...rest] = change(c)
                  return (
                    <tr key={c.metric + (c.currency ?? '')} data-metric={c.metric}>
                      <th scope="row"><WorldMark world={c.world} /> {c.name}{c.currency ? ' (' + c.currency + ')' : ''}</th>
                      <td>{side(c.a)}</td><td>{side(c.b)}</td>
                      <td>{rest.length ? rest.join(' · ') : 'No difference can be given'}{c.noPercent && <small>{c.noPercent}</small>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {result.changes.some((c) => c.a.state === 'partial' || c.b.state === 'partial') && <p className="cx-muted">* Some records lack this measurement, so the real amount may be higher.</p>}
        </section>
      )}
    </>
  )
}
