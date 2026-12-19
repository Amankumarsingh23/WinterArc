import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { usePicture } from '../../core/attachments'
import { formatDay } from '../../core/date-label'
import type { World } from '../../core/practice-ui'
import { fullDate } from '../calendar/dates'
import { dayLink } from '../calendar/parts'
import { attachmentKey } from '../memories/repository'
import { dateText, keepsakeRoot, portraitPath } from './compose'
import { rediscover, sameDate, type SameDay } from './material'

function Day({ world, day, side, choose }: { world: World; day: SameDay; side: string; choose: (side: 'then' | 'now') => void }) {
  const url = usePicture(world.db, day.photos[0] && attachmentKey(day.photos[0].id), true)
  const items = day.items.filter((i) => i.privacy === 'standard'), held = day.items.length - items.length
  return (
    <li className="ks-year">
      <h2>{day.date.slice(0, 4)}</h2><p>{dateText(day.date, true)}</p>
      {url && <img src={url} alt={day.photos[0].caption || 'Photograph of ' + dateText(day.date)} />}
      <ul>{items.slice(0, 5).map((i) => <li key={i.key}>{i.text ?? i.kind}<small>{i.kind}</small></li>)}</ul>
      {items.length > 5 && <p>And {items.length - 5} more.</p>}
      {!!held && <p>{held} personal {held === 1 ? 'record is' : 'records are'} not shown here.</p>}
      <Link to={dayLink(day.date)}>See that day</Link>
      <div className="ks-actions"><button type="button" aria-pressed={side === 'then'} onClick={() => choose('then')}>Then</button><button type="button" aria-pressed={side === 'now'} onClick={() => choose('now')}>Now</button></div>
    </li>
  )
}
/** One calendar date across the years. It sets days beside each other and leaves what they mean to the owner. */
export function ThenNow({ world }: { world: World }) {
  const { db, zone, today } = world
  const [params, set] = useSearchParams()
  const asked = params.get('date') ?? '', date = fullDate(asked) && asked <= today ? asked : today
  const [pair, choose] = useState<{ date: string; then?: string; now?: string }>({ date })
  const read = useLiveQuery(async () => ({ date, years: await sameDate(db, zone, date, today) }), [db, zone, date, today])
  const years = read?.date === date ? read.years : undefined
  const own = pair.date === date ? pair : { date }, then = own.then ?? years?.days.at(-1)?.date, now = own.now ?? years?.days[0]?.date
  const order = then && now && then !== now ? [then, now].sort() : undefined
  return (
    <>
      <h1>Then &amp; Now</h1>
      <p>The same date in other years. More or fewer records only means that more or less was written down.</p>
      <label className="ks-inline">Date<input type="date" max={today} value={date} onChange={(e) => e.target.value && set({ date: e.target.value }, { replace: true })} /></label>
      {!years && <p role="status">Looking through the years…</p>}
      {years && !years.days.length && <p className="ks-empty">No year has an eligible record for {formatDay(date, { day: 'numeric', month: 'long' })}. That does not mean nothing happened.</p>}
      {years?.days.length === 1 && <p>Only one year has records for this date, so there is nothing to set beside it yet.</p>}
      {order && <p><Link className="ks-button ks-primary" to={`${keepsakeRoot}/comparison?then=${order[0]}&now=${order[1]}`}>Compose {order.map((d) => d.slice(0, 4)).join(' and ')}</Link></p>}
      <ul className="ks-years">{years?.days.map((d) => <Day key={d.date} world={world} day={d} side={d.date === then ? 'then' : d.date === now ? 'now' : ''} choose={(side) => choose({ date, then, now, [side]: d.date })} />)}</ul>
      {!!years?.quiet.length && <p>No eligible records: {years.quiet.join(', ')}.</p>}
      {!!years?.absent.length && <p>29 February did not exist in {years.absent.join(', ')}. Atlas does not use another date instead.</p>}
    </>
  )
}
type Chosen = Awaited<ReturnType<typeof rediscover>> | null
/** A day worth remembering: opened by choice, shown without its contents, with nothing to keep up. */
export function Remember({ world: { db, zone, today } }: { world: World }) {
  const [turn, next] = useState({ n: 0, except: '' })
  const read = useLiveQuery(async () => ({ n: turn.n, found: (await rediscover(db, zone, today, turn.except)) ?? null }), [db, zone, today, turn])
  // The chosen day stays while records change elsewhere. Only "Another day" picks again.
  const [held, hold] = useState<{ n: number; found: Chosen }>()
  if (read && read.n === turn.n && held?.n !== turn.n) hold(read)
  const day = held?.n === turn.n ? held.found : undefined
  return (
    <section className="ks-remember">
      <h1>A day worth remembering</h1>
      {day === undefined && <p role="status">Looking for a day…</p>}
      {day === null && <p className="ks-empty">There is no eligible past day yet. Private, hidden and excluded records are never chosen here.</p>}
      {day && (
        <>
          <p className="ks-remember-date">{dateText(day.date, true)}</p>
          <p>Something was recorded in {day.worlds.join(', ')}.</p>
          <div className="ks-actions">
            <Link className="ks-button ks-primary" to={dayLink(day.date)}>See that day</Link>
            <Link className="ks-button" to={portraitPath(day.date)}>Make a portrait</Link>
            <button type="button" onClick={() => next({ n: turn.n + 1, except: day.date })}>Another day</button>
          </div>
        </>
      )}
      <p><small>Days are chosen by the same rules as <Link to="/atlas/calendar/on-this-day">On This Day</Link>, including the worlds you turned off there.</small></p>
    </section>
  )
}
