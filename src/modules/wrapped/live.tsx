import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import type { World } from '../../core/practice-ui'
import type { Yearbook } from '../../core/yearbook-schema'
import { fullDate } from '../calendar/dates'
import { readRetrospective, Stopped, type Retrospective, type Steps } from './model'
import { wrappedRoot } from './paths'
import { readPeriod } from './period'
import { draftOf } from './repository'

/** Beyond this many days the worlds are read one by one, with a word about which one is being read and a way to stop. */
const longPeriod = 800
type At = { world: string; at: number; of: number }
export type Live = { state: 'none' } | { state: 'ready'; r: Retrospective; draft?: Yearbook } | { state: 'reading'; at?: At; stopped: boolean; stop: () => void }
/** A live retrospective: the records as they are now, with the choices of the owner's draft for this period if there is one. */
export function useLive({ db, zone, today }: World, kind: string, key: string, born: string): Live {
  const [at, tell] = useState<At>(), [stopped, halt] = useState(false), off = useRef(false)
  useEffect(() => { off.current = false; return () => { off.current = true } }, [])
  const read = useLiveQuery(async () => {
    const [span, draft] = await Promise.all([readPeriod(db, kind, key, { today, born: fullDate(born) ? born : undefined }), draftOf(db, kind, key, born)])
    if (!span) return null
    const steps: Steps | undefined = span.days > longPeriod ? { tell: (world, at, of) => tell({ world, at, of }), stopped: () => off.current } : undefined
    try { return { draft, r: await readRetrospective(db, span, { zone, today, drawer: draft?.drawer, steps }) } } catch (error) { if (error instanceof Stopped) return undefined; throw error }
  }, [db, kind, key, zone, today, born])
  if (read === null) return { state: 'none' }
  return read ? { state: 'ready', ...read } : { state: 'reading', at, stopped, stop: () => { off.current = true; halt(true) } }
}
/** What is shown while a period is read. A long one says which world it is at. */
export function Stopping({ live: { at, stopped, stop } }: { live: Extract<Live, { state: 'reading' }> }) {
  if (stopped) return <main className="wr-threshold"><h1>Stopped</h1><p>Nothing was changed. A shorter period opens sooner.</p><p><Link to={wrappedRoot}>Choose another</Link></p></main>
  return (
    <main className="wr-threshold">
      <p role="status">{at ? `Reading ${at.world}, ${at.at + 1} of ${at.of}…` : 'Gathering the records…'}</p>
      {at && <><progress max={at.of} value={at.at} aria-label="Worlds read" /><p><button type="button" className="wr-button" onClick={stop}>Stop</button></p></>}
    </main>
  )
}
export function NoPeriod({ kind }: { kind: string }) {
  return <main className="wr-threshold"><h1>This period cannot be opened</h1><p>{kind === 'birthday' ? 'Atlas needs your birthday for this, and never works one out.' : 'The address is not a period Atlas knows, or its record is gone.'}</p><p><Link to={wrappedRoot}>Choose another</Link></p></main>
}
