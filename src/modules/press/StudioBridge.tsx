import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { proposalKinds } from '../../core/press-schema'
import { limits, type Pick as RecordPick } from '../evidence/contract'
import { excerptChoices } from '../evidence/selection'
import { PhotoThumb } from './images'
import {
  accept, askFirst, currentText, defaultTarget, firstDepartments, importResponse, offeredDepartments, outgoingWorlds, prepare, proposalLabels, reconsider, reject, review, seenOf, unavailable,
  type Order, type Prepared, type Proposal, type ProposalKind, type Reading, type Target, type Text,
} from './bridge'
import { evidenceHref } from './evidence-links'
import { titleOf, type StudioProps } from './Studio'

const said = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong. Your draft has not changed.')
const flip = <T,>(list: readonly T[], item: T, on: boolean) => (on ? [...list, item] : list.filter((x) => x !== item))

function Ask({ db, row, edit }: StudioProps) {
  const offered = offeredDepartments(row)
  const [order, set] = useState<Order>(() => ({ departments: firstDepartments(row), removed: [], excerpts: [], photos: [], kinds: ['lead', 'article', 'brief'], tone: row.tone ?? 'Literary' }))
  const [ready, show] = useState<{ order: Order; row: string; value: Prepared }>()
  const [confirmed, confirm] = useState('')
  const [message, say] = useState('')
  const [busy, wait] = useState(false)
  // The list of records stays open, and keeps the keyboard, while the prompt is made again without one of them.
  const [listed, list] = useState(false)
  const records = useRef<HTMLElement>(null)
  const through = row.reportedThrough ?? row.period.to
  const words = useLiveQuery(
    () => excerptChoices(db, { from: row.period.from, to: through < row.period.to ? through : row.period.to }, row.zone, 'external', order.departments.flatMap((d) => outgoingWorlds[d] ?? [])),
    [db, row.period.from, row.period.to, through, row.zone, order.departments], [],
  )
  // What the prompt rests on. Writing an article does not change it; a new period, cutoff or department does.
  const basis = JSON.stringify([row.period, row.reportedThrough, row.sections, row.purpose, row.kind])
  const current = ready && ready.order === order && ready.row === basis ? ready.value : undefined
  const prompt = current?.prompt ?? ''
  // A confirmation covers one exact text. Any change withdraws it, and changing back does not restore it.
  if (confirmed && confirmed !== prompt) confirm('')
  const ok = !!prompt && confirmed === prompt
  const change = (patch: Partial<Order>) => { set({ ...order, ...patch }); say('') }
  const make = async (next: Order = order) => {
    wait(true)
    say('')
    try {
      show({ order: next, row: basis, value: await prepare(db, row, next) })
    } catch (error) {
      show(undefined)
      say(said(error))
    } finally {
      wait(false)
    }
  }
  const remove = (key: string) => {
    const next = { ...order, removed: [...order.removed, key] }
    set(next)
    void make(next).then(() => requestAnimationFrame(() => records.current?.focus()))
  }
  /** The draft remembers what was sent only once it has left this page, so an answer can be checked against it. */
  const keep = () => edit((x) => ({ ...x, bridge: current!.bridge }))
  const unreviewed = row.bridge?.proposals.filter((p) => p.state === 'Waiting').length ?? 0
  return (
    <div>
      <fieldset>
        <legend>What the assistant may know</legend>
        {offered.map((id) => <label key={id} className="pw-check"><input type="checkbox" checked={order.departments.includes(id)} onChange={(e) => change({ departments: flip(order.departments, id, e.target.checked) })} />{titleOf(row, id)}</label>)}
        {!offered.length && <p>No department of this edition may leave this device.</p>}
        {offered.some((id) => askFirst.includes(id)) && <p className="st-note">{offered.filter((id) => askFirst.includes(id)).map((id) => titleOf(row, id)).join(', ')}: not ticked for you. Ticking one here sends its titles, such as a dream, a journey, a creative project or a photo story. Choosing a title for the newspaper does not.</p>}
        <p className="st-note">Money, people, practical life, career, letters and your journal are never included, whatever this edition prints.</p>
      </fieldset>
      <fieldset>
        <legend>What to ask for</legend>
        <div className="st-checks">{proposalKinds.map((k: ProposalKind) => <label key={k} className="pw-check"><input type="checkbox" checked={order.kinds.includes(k)} onChange={(e) => change({ kinds: flip(order.kinds, k, e.target.checked) })} />{proposalLabels[k]}</label>)}</div>
      </fieldset>
      <details>
        <summary>Add your own words ({order.excerpts.length})</summary>
        <p className="st-note">Chosen one at a time. A pull quote needs at least one. These words would leave this device.</p>
        <ul className="press-list">
          {words.map((c) => {
            const on = order.excerpts.some((x) => x.table === c.pick.table && x.id === c.pick.id)
            return <li key={c.pick.table + c.pick.id}><label className="pw-check"><input type="checkbox" checked={on} disabled={!on && order.excerpts.length >= limits.excerpts} onChange={(e) => change({ excerpts: e.target.checked ? [...order.excerpts, c.pick] : order.excerpts.filter((x: RecordPick) => !(x.table === c.pick.table && x.id === c.pick.id)) })} />{c.label}</label><small>{c.preview}</small></li>
          })}
        </ul>
        {!words.length && <p>Nothing in this period that may be shared.</p>}
      </details>
      {row.photoOrder.length > 0 && (
        <details>
          <summary>Mention photographs ({order.photos.length})</summary>
          <p className="st-note">Only a number and whether it is upright or wide are mentioned. The picture, its caption and its date stay here. Hidden photographs are left out even if ticked.</p>
          <div className="st-checks">{row.photoOrder.slice(0, 24).map((id) => <label key={id} className="pw-check"><input type="checkbox" checked={order.photos.includes(id)} onChange={(e) => change({ photos: flip(order.photos, id, e.target.checked) })} /><PhotoThumb db={db} id={id} />{row.captions['photo:' + id] || 'Photograph'}</label>)}</div>
        </details>
      )}
      <button type="button" disabled={busy} onClick={() => void make()}>Prepare the prompt</button>
      {!current && ready && <p className="st-note">Your choices have changed. Prepare the prompt again.</p>}
      {current && (
        <>
          <details open={listed} onToggle={(e) => list(e.currentTarget.open)}>
            <summary ref={records}>Leave out single records ({current.packet.events.length} events, {current.packet.records.length} records)</summary>
            <ul className="press-list">
              {current.packet.events.map((e, i) => <li key={e.ref}>{[e.date, e.world, e.title].filter(Boolean).join(' · ')} <button type="button" aria-label={'Leave out ' + e.title} disabled={busy} onClick={() => remove(current.keys[i])}>Leave out</button></li>)}
            </ul>
            {order.removed.length > 0 && <button type="button" onClick={() => change({ removed: [] })}>Put back {order.removed.length} left out</button>}
          </details>
          {current.withheld > 0 && <p className="st-note">{current.withheld === 1 ? 'One record was' : current.withheld + ' records were'} withheld because the text looked private.</p>}
          <p>This is the complete text, exactly as it would be copied. Read it before you share it. Atlas cannot recognise everything that is private in free text.</p>
          <pre className="st-outbound" tabIndex={0} role="region" aria-label="Complete prompt">{prompt}</pre>
          <p className="st-note">Once you paste this into an AI service, that service holds it and its own privacy terms apply. Atlas cannot take it back.</p>
          {unreviewed > 0 && <p>Copying a new prompt replaces the last one. {unreviewed === 1 ? 'One external draft that is' : unreviewed + ' external drafts that are'} still waiting below will be removed.</p>}
          <label className="pw-check"><input type="checkbox" checked={ok} onChange={(e) => { confirm(e.target.checked ? prompt : ''); say('') }} />I have read this text and want to share it</label>
          <div className="press-actions">
            <button type="button" className="press-primary" disabled={!ok} onClick={async () => {
              try {
                await navigator.clipboard.writeText(prompt)
                keep()
                say('Copied. Paste the answer below when you have it.')
              } catch {
                say('The browser did not allow copying. Select the text above, copy it yourself, then press “I copied it myself”.')
              }
            }}>Copy the prompt</button>
            <button type="button" disabled={!ok} onClick={() => { keep(); say('Paste the answer below when you have it.') }}>I copied it myself</button>
          </div>
        </>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  )
}

function Answer({ db, row, draft }: StudioProps) {
  const [text, set] = useState('')
  const [busy, wait] = useState(false)
  const [reading, show] = useState<Reading>()
  const [error, fail] = useState('')
  const read = async () => {
    wait(true)
    fail('')
    show(undefined)
    try {
      const request = draft.latest.current.bridge?.request
      const result = await importResponse(db, draft.latest.current, text)
      draft.edit((x) => {
        // A prompt copied while the records were being checked makes this answer an old one.
        if (x.bridge?.request !== request) return x
        return { ...x, bridge: { ...x.bridge!, proposals: result.bridge.proposals, imported: result.bridge.imported } }
      })
      show(result.reading)
      if (result.reading.proposals.length) set('')
    } catch (problem) {
      fail(said(problem))
    } finally {
      wait(false)
    }
  }
  return (
    <fieldset>
      <legend>Paste the answer</legend>
      <label>Answer from the assistant<textarea rows={6} value={text} onChange={(e) => set(e.target.value)} placeholder="{ … }" /></label>
      <button type="button" disabled={busy || !text.trim() || !row.bridge} onClick={() => void read()}>{busy ? 'Checking…' : 'Check this answer'}</button>
      {error && <p role="alert">{error}</p>}
      {reading && (
        <div role="status">
          <p>{reading.proposals.length ? (reading.proposals.length === 1 ? 'One draft is' : reading.proposals.length + ' drafts are') + ' ready for your review. Nothing has been added to the edition.' : 'None of the articles in this answer can be used.'}</p>
          {reading.changed && <p>You have written here since the prompt was made. Compare before you replace anything.</p>}
          {reading.refused.length > 0 && <><p>Refused:</p><ul>{reading.refused.map((r, i) => <li key={i}><strong>{r.name}</strong><ul>{r.reasons.map((why, n) => <li key={n}>{why}</li>)}</ul></li>)}</ul></>}
          {reading.notes && <p>The assistant added: {reading.notes}</p>}
        </div>
      )}
    </fieldset>
  )
}

function ProposalReview({ row, edit, proposal: p }: StudioProps & { proposal: Proposal }) {
  const bridge = row.bridge!
  const [text, set] = useState<Text>({ headline: p.headline, deck: p.deck, body: p.body })
  const [target, aim] = useState<Target>(() => defaultTarget(row, p))
  const [captions, take] = useState(false)
  const [error, fail] = useState('')
  const what = target.at === 'replace' ? target.what : ''
  const now = what ? currentText(row, what) : undefined
  const moved = target.at === 'replace' && seenOf(now) !== target.seen
  const by = new Map(bridge.evidence.map((e) => [e.ref, e]))
  const cited = [...new Set([...p.references, ...p.claims.map((c) => c.metric), ...p.quotes.map((q) => q.reference)])]
  const notes = review(bridge, { ...p, ...text })
  const apply = (action: () => void) => { fail(''); try { action() } catch (problem) { fail(said(problem)) } }
  return (
    <article className="st-proposal" aria-label={'External draft: ' + (p.headline || proposalLabels[p.kind])}>
      <p className="press-label">{proposalLabels[p.kind]} · {titleOf(row, p.department)} · external draft</p>
      <div className="st-sides">
        <div>
          {p.kind !== 'quote' && (
            <>
              <label>Draft headline<input maxLength={240} value={text.headline} onChange={(e) => set({ ...text, headline: e.target.value })} /></label>
              <label>Draft standfirst<input maxLength={600} value={text.deck} onChange={(e) => set({ ...text, deck: e.target.value })} /></label>
            </>
          )}
          <label>Draft text<textarea rows={10} maxLength={20000} value={text.body} onChange={(e) => set({ ...text, body: e.target.value })} /></label>
        </div>
        <div>
          <h4>Evidence it cites</h4>
          {cited.length ? (
            <ul>{cited.map((ref) => {
              const e = by.get(ref), href = e?.table && e.id ? evidenceHref({ label: e.label, table: e.table, id: e.id }) : undefined
              return <li key={ref}><small>{ref}</small> {href ? <Link to={href}>{e!.label}</Link> : e?.label}{e?.text && <blockquote>{e.text}</blockquote>}</li>
            })}</ul>
          ) : <p>None.</p>}
          <h4>What Atlas checked</h4>
          {notes.length ? <ul className="st-notes">{notes.map((n, i) => <li key={i} className={'st-' + n.level}><strong>{n.level === 'problem' ? 'Problem' : 'Look at this'}:</strong> {n.text}</li>)}</ul> : <p>Figures, references and quotations match. Whether the sentences are true is for you to judge.</p>}
          {p.uncertainty && <p><strong>The assistant is unsure:</strong> {p.uncertainty}</p>}
          {p.notes && <p><strong>Its notes:</strong> {p.notes}</p>}
          {p.photographs.length > 0 && <p>Suggests {p.photographs.length === 1 ? 'one photograph' : p.photographs.length + ' photographs'} you offered.</p>}
        </div>
      </div>
      <label>Where it goes
        <select aria-label={'Where “' + (p.headline || proposalLabels[p.kind]) + '” goes'} value={what || 'new'} onChange={(e) => aim(e.target.value === 'new' ? { at: 'new' } : { at: 'replace', what: e.target.value, seen: seenOf(currentText(row, e.target.value)) })}>
          <option value="new">A new piece</option>
          {p.kind !== 'quote' && <option value="front">{row.coverStory.trim() ? 'Replace the front page' : 'The front page'}</option>}
          {p.kind !== 'quote' && <option value="back">{row.back.trim() ? 'Replace the back page' : 'The back page'}</option>}
          {p.kind !== 'quote' && row.articles.filter((a) => !a.kind || ['article', 'brief', 'spotlight', 'milestone', 'photo', 'reflection', 'letter'].includes(a.kind)).map((a) => <option key={a.id} value={a.id}>Replace “{a.title || 'untitled'}”</option>)}
        </select>
      </label>
      {now && (now.body.trim() || now.headline || now.deck || what === 'front') && (
        <details open>
          <summary>What is there now</summary>
          {now.headline && <p><strong>{now.headline}</strong></p>}
          {now.deck && <p>{now.deck}</p>}
          <p className="st-now">{now.body || 'No story yet. The headline and subtitle above would be replaced.'}</p>
        </details>
      )}
      {moved && <p role="alert">This writing has changed since you chose it. <button type="button" onClick={() => aim({ at: 'replace', what, seen: seenOf(now) })}>I have compared it again</button></p>}
      {p.captions.length > 0 && <label className="pw-check"><input type="checkbox" checked={captions} onChange={(e) => take(e.target.checked)} />Also use its {p.captions.length === 1 ? 'caption' : p.captions.length + ' captions'}: {p.captions.map((c) => '“' + c.text + '”').join(' ')}</label>}
      {error && <p role="alert">{error}</p>}
      <div className="press-actions">
        <button type="button" className="press-primary" disabled={moved} onClick={() => apply(() => edit((x) => accept(x, p.id, text, target, { captions })))}>{what && now?.body.trim() ? 'Replace with this draft' : 'Use this draft'}</button>
        <button type="button" onClick={() => apply(() => edit((x) => reject(x, p.id)))}>Set aside</button>
      </div>
    </article>
  )
}

export default function StudioBridge(props: StudioProps) {
  const { row, edit } = props
  const problem = unavailable(row)
  const [asking, ask] = useState(!row.bridge)
  if (problem) return <p>{problem}</p>
  const all = row.bridge?.proposals ?? [], waiting = all.filter((p) => p.state === 'Waiting'), done = all.filter((p) => p.state !== 'Waiting')
  return (
    <div className="st-bridge">
      {row.bridge && !asking ? <p>A prompt was prepared on {row.bridge.prepared.slice(0, 10)}. <button type="button" onClick={() => ask(true)}>Make a new prompt</button></p> : <Ask {...props} />}
      {row.bridge && <Answer {...props} />}
      {waiting.map((p) => <ProposalReview key={p.id} {...props} proposal={p} />)}
      {done.length > 0 && (
        <details>
          <summary>Reviewed ({done.length})</summary>
          <ul className="press-list">{done.map((p) => <li key={p.id}>{p.headline || proposalLabels[p.kind]} · {p.state === 'Accepted' ? 'in the edition' : 'set aside'} {p.state === 'Rejected' && <button type="button" onClick={() => edit((x) => reconsider(x, p.id))}>Look again</button>}</li>)}</ul>
        </details>
      )}
      {row.bridge && <p><button type="button" onClick={() => { edit((x) => ({ ...x, bridge: undefined })); ask(true) }}>Forget the prompt and {all.length ? 'all external drafts' : 'its evidence'}</button> <small>Drafts already in the edition stay.</small></p>}
    </div>
  )
}
