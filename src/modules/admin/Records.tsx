import { ConnectionsPanel } from '../../core/ConnectionsPanel'
import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import Dexie from 'dexie'
import { newId } from '../../core/identity'
import {
  acquisitions, appointmentKinds, appointmentStatuses, bases, caseCategories, caseStatuses, conditions, deadlines, departed, documentCategories, documentStatuses,
  emergencyKinds, handbookKinds, inboxStatuses, lifecycleKinds, membershipKinds, membershipStatuses, ownership, possessionCategories, priorities, renewalCadences,
  residenceKinds, serviceKinds, serviceStatuses, templateKinds, utilityKinds, vehicleTypes, warrantyKinds, warrantyStatuses, words, type AdminKey, type AdminRefTable,
} from '../../core/admin-schema'
import {
  collections, Conflict, convert, conversions, dateOf, defaultLead, extendWarranty, instantiate, label, progress, remove, renewDocument, renewMembership, save, saveService,
  setReminder, usageDue, when, type Admin, type Conversion, type Doc, type Possession, type Slug, type Template,
} from './repository'
import {
  Area, Badge, Empty, Flag, href, List as Words, Mask, message, MoneyLinks, Num, OnePick, PeoplePick, Pick, Problem, RecordPick, Refs, Text, Thumb, Ticks, useAdmin, When,
  type Ref, type Tick,
} from './ui'
import { liveParams } from '../../core/live-params'

const size = 30
const filters: Partial<Record<AdminKey, readonly string[]>> = {
  adminInbox: inboxStatuses, adminDocuments: documentCategories, adminCases: caseStatuses, adminAppointments: appointmentStatuses, adminPossessions: possessionCategories,
  adminWarranties: warrantyStatuses, adminService: serviceStatuses, adminResidences: residenceKinds, adminMemberships: membershipStatuses, adminTemplates: templateKinds,
  adminHandbook: handbookKinds, adminEmergency: emergencyKinds,
}
const ledes: Partial<Record<AdminKey, string>> = {
  adminInbox: 'Capture practical things quickly; sort them later into documents, cases, appointments, maintenance or a checklist. Only real deadlines are marked as such.',
  adminDocuments: 'A locator, not a vault: what you hold, who issued it, when it expires and where it is kept. Never scans, full numbers, passwords or codes.',
  adminCases: 'Applications, requests, claims and complaints, with their timeline. Atlas never contacts anyone or submits anything.',
  adminAppointments: 'Appointments and deadlines you record yourself, with what to bring. Link an existing Life Calendar event instead of creating a second one.',
  adminPossessions: 'Meaningful possessions and how you have owned, used and cared for them. What they cost belongs in MoneyOS.',
  adminWarranties: 'Warranty periods, extensions and claims. A recorded warranty is a note of the terms you were given, not a guarantee of coverage.',
  adminService: 'Repairs, servicing and maintenance, with links to what MoneyOS recorded.',
  adminResidences: 'Homes, leases, deposits, services and responsibilities. A general area only, never a full address.',
  adminMemberships: 'Memberships and service arrangements. Payments and costs stay in MoneyOS; Atlas never renews or cancels anything.',
  adminTemplates: 'Reusable procedures. Editing a template never changes checklists already started from it.',
  adminHandbook: 'Your own guide to the practical things you have learned. Personal experience and official requirements are labelled apart.',
  adminEmergency: 'Where things are and whom to call. Never passwords, recovery codes, PINs or full numbers. Local storage may be unavailable if this device is lost.',
}
const prints: Partial<Record<AdminKey, [string, string]>> = {
  adminPossessions: ['print/inventory', 'Print the household inventory'], adminHandbook: ['print/handbook', 'Make a Steward’s Handbook'], adminEmergency: ['print/emergency', 'Prepare an emergency reference sheet'],
}
const meta = (key: AdminKey, r: Record<string, unknown>) => [r.kind, r.category, key === 'adminInbox' && r.deadline !== 'None' ? r.deadline : '', r.private ? 'Private' : ''].filter(Boolean).join(' · ')

export function Collection({ slug }: { slug: Slug }) {
  const { db, layout, today } = useAdmin()
  const { key, label: title, one } = collections[slug]
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? '', kind = params.get('kind') ?? '', archived = params.get('archived') === '1'
  const page = Number(params.get('page') ?? 0)
  const update = (patch: Record<string, string>) => setParams(() => { const p = liveParams(); for (const [k, v] of Object.entries(patch)) if (v) p.set(k, v); else p.delete(k); if (!('page' in patch)) p.delete('page'); return p }, { replace: true })
  const result = useLiveQuery(async () => {
    const t = db.rows(key)
    const term = words(q)
    const indexed = ['adminInbox', 'adminDocuments', 'adminCases', 'adminPossessions', 'adminHandbook'].includes(key) && term.length > 0
    let c = indexed ? t.where('terms').startsWith(term[0]).distinct() : key === 'adminEmergency' ? t.orderBy('order') : t.orderBy('updated').reverse()
    const needle = q.trim().toLowerCase()
    c = c.filter((r) => {
      const x = r as unknown as Record<string, unknown>
      const status = String(x.status ?? '')
      const matchesKind = kind === 'all' || (!kind ? key !== 'adminInbox' || ['Open', 'Waiting'].includes(status) : x.kind === kind || x.status === kind || x.category === kind)
      return Boolean(x.archived) === archived && matchesKind && (!needle || (indexed ? term.every((w) => (x.terms as string[]).some((y) => y.startsWith(w))) : label(key, r as Admin).toLowerCase().includes(needle)))
    })
    const rows = await c.offset(page * size).limit(size + 1).toArray()
    return { rows: rows.slice(0, size), more: rows.length > size }
  }, [db, key, q, kind, archived, page])
  const options = filters[key]
  return (
    <div className="la-collection">
      <header className="la-head"><div><p className="la-kicker">Life Admin</p><h1>{title}</h1></div><Link className="la-primary" to={href(slug + '/new')}>＋ New {one}</Link></header>
      {ledes[key] && <p className="la-lede">{ledes[key]}</p>}
      <div className="la-filters" role="search">
        <input aria-label={'Search ' + title} placeholder="Search" value={q} onChange={(e) => update({ q: e.target.value })} />
        {options && <select aria-label="Filter" value={kind} onChange={(e) => update({ kind: e.target.value })}><option value="">{key === 'adminInbox' ? 'Open and waiting' : 'All'}</option>{key === 'adminInbox' && <option value="all">Everything</option>}{options.map((o) => <option key={o}>{o}</option>)}</select>}
        <label className="la-check"><input type="checkbox" checked={archived} onChange={(e) => update({ archived: e.target.checked ? '1' : '' })} /> Archived</label>
        {prints[key] && <Link to={href(prints[key]![0])}>{prints[key]![1]}</Link>}
      </div>
      {!result ? <p role="status">Opening…</p> : !result.rows.length ? <Empty>{q || kind || archived ? 'Nothing matches.' : 'Nothing recorded here yet.'}</Empty> : (
        <ul className={'la-list' + (layout === 'Compact' ? ' la-dense' : '')}>
          {result.rows.map((r) => {
            const x = r as unknown as Record<string, unknown>
            const date = dateOf(key, r as Admin)
            return <li key={r.id}><Link to={href(slug + '/' + r.id)}><small>{[date, meta(key, x)].filter(Boolean).join(' · ') || ' '}</small><strong>{label(key, r as Admin)}</strong></Link>{typeof x.status === 'string' && <Badge status={key === 'adminDocuments' && x.status === 'Active' && x.expiry && String(x.expiry) < today ? 'Expired' : String(x.status)} />}</li>
          })}
        </ul>
      )}
      <nav className="la-pager" aria-label="Pages">{page > 0 && <button type="button" onClick={() => update({ page: String(page - 1) })}>Previous</button>}{result?.more && <button type="button" onClick={() => update({ page: String(page + 1) })}>More</button>}</nav>
    </div>
  )
}

/** Records that show the cross-world Connections panel (Phase 6B). */
const connected = new Set<string>(['adminPossessions', 'adminHandbook', 'adminTemplates', 'adminRuns'])
export function Record({ slug, id }: { slug: Slug; id: string }) {
  const { db } = useAdmin()
  const key = collections[slug].key
  const result = useLiveQuery(async () => ({ id, row: id === 'new' ? null : ((await db.rows(key).get(id)) ?? (false as const)) }), [db, key, id])
  const stored = result?.id === id ? result.row : undefined
  if (stored === undefined) return <p role="status">Opening…</p>
  if (stored === false) return <><h1>Record unavailable</h1><Link to={href(slug)}>Back to {collections[slug].label}</Link></>
  return (
    <>
      <Editor key={slug + id + (stored ? (stored as Admin).updated : '')} slug={slug} row={(stored as Admin | null) ?? undefined} />
      {stored && connected.has(key) && <ConnectionsPanel table={key} id={(stored as { id: string }).id} />}
    </>
  )
}

const blank: Partial<Record<AdminKey, (p: URLSearchParams) => Record<string, unknown>>> = {
  adminInbox: () => ({ title: '', deadline: 'None', priority: 'Normal', status: 'Open' }),
  adminDocuments: () => ({ name: '', category: 'Identity', status: 'Active' }),
  adminCases: () => ({ title: '', category: 'Other', status: 'Planned' }),
  adminAppointments: () => ({ purpose: '', kind: 'Appointment', status: 'Planned' }),
  adminPossessions: () => ({ name: '', category: 'Electronics', acquisition: 'Purchased', status: 'In use' }),
  adminWarranties: (p) => ({ title: '', kind: 'Manufacturer warranty', status: 'Active', possessionId: p.get('possession') ?? undefined }),
  adminService: (p) => ({ title: '', kind: 'Maintenance', status: 'Done', possessionId: p.get('possession') ?? undefined, residenceId: p.get('residence') ?? undefined, scheduleId: p.get('schedule') ?? undefined }),
  adminResidences: () => ({ title: '', kind: 'Rented' }),
  adminMemberships: () => ({ organization: '', kind: 'Membership', cadence: 'Yearly', status: 'Active' }),
  adminTemplates: () => ({ title: '', kind: 'Checklist', sections: [{ id: newId(), title: '', items: [] }] }),
  adminHandbook: () => ({ title: '', kind: 'Procedure', basis: 'Personal experience' }),
  adminEmergency: () => ({ title: '', kind: 'Contact reference', sensitive: true }),
}

type SetK = (k: string) => (v: unknown) => void
type P = { d: Record<string, unknown>; s: (k: string) => string; b: (k: string) => boolean; a: <T>(k: string) => T[]; set: SetK; row?: Admin }

function Editor({ slug, row }: { slug: Slug; row?: Admin }) {
  const { db } = useAdmin()
  const go = useNavigate()
  const [params] = useSearchParams()
  const { key, one } = collections[slug]
  const [d, setD] = useState<Record<string, unknown>>(() => (row ? structuredClone(row) as Record<string, unknown> : { ...blank[key]?.(params) }))
  const [error, setError] = useState('')
  const location = useLocation()
  const [saved, setSaved] = useState((location.state as { saved?: boolean } | null)?.saved ? 'Saved' : '')
  const [confirm, setConfirm] = useState(false)
  const s = (k: string) => (d[k] as string | undefined) ?? ''
  const b = (k: string) => Boolean(d[k])
  const a = <T,>(k: string) => (d[k] as T[] | undefined) ?? []
  const set: SetK = (k) => (v) => setD((x) => ({ ...x, [k]: v }))
  const props: P = { d, s, b, a, set, row }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(''); setSaved('')
    try {
      const next = key === 'adminService' ? await saveService(db, d, row as never) : await save(db, key, d, row as never, row ? 'Edited' : 'Created')
      if (!row) go(href(slug + '/' + next.id), { replace: true, state: { saved: true } })
      else go(location.pathname, { replace: true, state: { saved: true } })
    } catch (err) { setError(err instanceof Conflict ? err.message : message(err)) }
  }
  async function archive() {
    if (!row) return
    const was = (row as { archived: boolean }).archived
    try { await save(db, key, { archived: !was }, row as never, was ? 'Restored from archive' : 'Archived') } catch (err) { setError(message(err)) }
  }
  const body = (() => {
    switch (key) {
      case 'adminInbox': return <InboxForm {...props} />
      case 'adminDocuments': return <DocumentForm {...props} />
      case 'adminCases': return <CaseForm {...props} />
      case 'adminAppointments': return <AppointmentForm {...props} />
      case 'adminPossessions': return <PossessionForm {...props} />
      case 'adminWarranties': return <WarrantyForm {...props} />
      case 'adminService': return <ServiceForm {...props} />
      case 'adminResidences': return <ResidenceForm {...props} />
      case 'adminMemberships': return <MembershipForm {...props} />
      case 'adminTemplates': return <TemplateForm {...props} />
      case 'adminHandbook': return <HandbookForm {...props} />
      case 'adminEmergency': return <EmergencyForm {...props} />
    }
    return null
  })()
  const title = row ? label(key, row) : 'New ' + one
  return (
    <div className="la-record">
      {row && key === 'adminPossessions' && <PossessionStory p={row as Possession} />}
      <form className="la-editor" onSubmit={submit} aria-label={(row ? 'Edit ' : 'New ') + one}>
        <header className="la-head"><div><p className="la-kicker"><Link to={href(slug)}>{collections[slug].label}</Link></p><h1 dir="auto">{title}</h1></div><button className="la-primary">Save {one}</button></header>
        {body}
        <Problem error={error} />
        {saved && <p role="status" className="la-saved">{saved}</p>}
        <footer className="la-actions">
          <button className="la-primary">Save {one}</button>
          {row && <button type="button" onClick={archive}>{(row as { archived: boolean }).archived ? 'Restore from archive' : 'Archive'}</button>}
          {row && (confirm ? <button type="button" className="la-danger" onClick={async () => { await remove(db, key, row.id); go(href(slug)) }}>Confirm permanent deletion</button> : <button type="button" onClick={() => setConfirm(true)}>Delete…</button>)}
        </footer>
        {confirm && <p className="la-note">Deleting removes only this Life Admin record. Linked MoneyOS transactions, photographs, people and records elsewhere stay exactly as they are. Archiving keeps its history.</p>}
      </form>
      {row && <Extras keyOf={key} row={row} />}
      {row && 'history' in row && row.history.length > 0 && <details className="la-history"><summary>Earlier versions ({row.history.length})</summary><ol>{[...row.history].reverse().map((h) => <li key={h.at}><time>{h.at.slice(0, 16).replace('T', ' ')}</time> · {h.note}</li>)}</ol></details>}
    </div>
  )
}

/** Panels that act on a saved record: conversion, renewal, extension, reminders, related records. */
function Extras({ keyOf: key, row }: { keyOf: AdminKey; row: Admin }) {
  const reminder = (['adminDocuments', 'adminWarranties', 'adminMemberships', 'adminResidences', 'adminPossessions'] as AdminRefTable[]).includes(key as AdminRefTable)
  return <>
    {key === 'adminInbox' && <Convert item={row as Admin<'adminInbox'>} />}
    {key === 'adminDocuments' && <Renew doc={row as Doc} />}
    {key === 'adminMemberships' && <MembershipRenewal m={row as Admin<'adminMemberships'>} />}
    {key === 'adminWarranties' && <Extend w={row as Admin<'adminWarranties'>} />}
    {key === 'adminCases' && <CaseTimeline c={row as Admin<'adminCases'>} />}
    {key === 'adminTemplates' && <StartFrom t={row as Template} />}
    {(key === 'adminPossessions' || key === 'adminResidences') && <Related keyOf={key} row={row} />}
    {reminder && <Reminder table={key as AdminRefTable} id={row.id} />}
  </>
}

function InboxForm({ s, a, set }: P) {
  const status = s('status') || 'Open'
  return <>
    <Text label="What needs doing" required value={s('title')} onChange={set('title')} />
    <Area label="Details (optional)" value={s('description')} onChange={set('description')} />
    <div className="la-grid">
      <Text label="Category (optional)" value={s('category')} onChange={set('category')} placeholder="Leave empty to sort later" />
      <When exact label="By when (optional)" value={s('due')} onChange={set('due')} />
      <Pick label="Kind of date" value={(s('deadline') || 'None') as never} options={deadlines} onChange={set('deadline')} hint="Only a hard deadline is treated as one. A soft target is an intention." />
      <Pick label="Priority" value={(s('priority') || 'Normal') as never} options={priorities} onChange={set('priority')} />
      <Pick label="Status" value={status as never} options={status === 'Converted' ? inboxStatuses : inboxStatuses.filter((x) => x !== 'Converted')} onChange={set('status')} />
      <When exact label="Follow up on (optional)" value={s('followUp')} onChange={set('followUp')} />
    </div>
    <Ticks legend="Checklist (optional)" value={a<Tick>('checklist')} onChange={set('checklist')} />
    {(status === 'Done' || status === 'Cancelled') && <div className="la-grid"><Area label="Completion notes" value={s('completion')} onChange={set('completion')} /><When exact label="Completed on" value={s('completed')} onChange={set('completed')} /></div>}
    <Refs value={a<Ref>('refs')} onChange={set('refs')} tables={['adminDocuments', 'adminPossessions', 'adminCases', 'circlePeople', 'adminResidences', 'moneyPolicies', 'careerCredentials', 'calendarEvents']} legend="Related records" />
  </>
}

function Convert({ item }: { item: Admin<'adminInbox'> }) {
  const { db } = useAdmin()
  const go = useNavigate()
  const [to, setTo] = useState<Conversion>('case')
  const [runId, setRunId] = useState<string[]>([]), [possessionId, setPossession] = useState<string[]>([])
  const [error, setError] = useState('')
  const became = useLiveQuery(async () => (item.convertedTo ? { ref: item.convertedTo, row: await db.table(item.convertedTo.table).get(item.convertedTo.id) } : null), [db, item.convertedTo?.id])
  if (item.status === 'Converted')
    return <section className="la-card"><h2>Sorted</h2><p>This item became {became?.row ? <Link to={href({ adminDocuments: 'documents', adminCases: 'cases', adminService: 'service', adminAppointments: 'appointments', adminRuns: 'runs' }[item.convertedTo!.table as string] + '/' + item.convertedTo!.id)}>{label(item.convertedTo!.table as AdminKey, became.row as Admin)}</Link> : 'a record that is no longer available'}. The original words travel with it.</p></section>
  return (
    <section className="la-card" aria-label="Sort this item">
      <h2>Sort this item</h2>
      <p className="la-note">Turn it into one structured record. The original words are kept with it, and this item records what it became, so nothing is duplicated.</p>
      <div className="la-grid"><label className="la-field">Make it<select value={to} onChange={(e) => setTo(e.target.value as Conversion)}>{Object.entries(conversions).map(([k, c]) => <option key={k} value={k}>{c.label}</option>)}</select></label></div>
      {to === 'run' && <RecordPick label="Checklist or transition kit" store="adminRuns" value={runId} onChange={setRunId} multi={false} filter={(r) => (r as Admin<'adminRuns'>).status === 'Active'} />}
      {to === 'service' && <RecordPick label="Possession (optional)" store="adminPossessions" value={possessionId} onChange={setPossession} multi={false} />}
      <Problem error={error} />
      <button type="button" className="la-primary" onClick={async () => {
        setError('')
        try { const ref = await convert(db, item.id, to, { runId: runId[0], possessionId: possessionId[0] }); go(href({ adminDocuments: 'documents', adminCases: 'cases', adminService: 'service', adminAppointments: 'appointments', adminRuns: 'runs' }[ref.table as string] + '/' + ref.id)) } catch (e) { setError(message(e)) }
      }}>Convert</button>
    </section>
  )
}

function DocumentForm({ s, b, a, set, d }: P) {
  const { today } = useAdmin()
  const expiry = s('expiry')
  return <>
    <Text label="Document name" required value={s('name')} onChange={set('name')} placeholder="Passport, degree certificate, rental agreement…" />
    <div className="la-grid">
      <Pick label="Category" value={(s('category') || 'Other') as never} options={documentCategories} onChange={set('category')} />
      {s('category') === 'Other' && <Text label="Your category" value={s('customCategory')} onChange={set('customCategory')} />}
      <Text label="Issuing organization" value={s('issuer')} onChange={set('issuer')} />
      <Pick label="Status" value={(s('status') || 'Active') as never} options={documentStatuses} onChange={set('status')} hint="Changed only by you. Atlas never marks an application approved or a document renewed." />
    </div>
    <div className="la-grid">
      <When label="Issued" value={s('issued')} onChange={set('issued')} />
      {!b('noExpiry') && <When label="Expires" value={s('expires')} onChange={set('expires')} hint="Leave empty if you do not know. Approximate dates remind you from their earliest possible day." />}
    </div>
    <Flag label="This document does not expire" value={b('noExpiry')} onChange={(v) => { set('noExpiry')(v); if (v) set('expires')('') }} />
    {s('status') === 'Active' && expiry && expiry < today && <p className="la-note">The recorded expiry date has passed. Update the status once you have checked the document.</p>}
    <Text label="General storage location" value={s('location')} onChange={set('location')} placeholder="Document folder at home, with my parents, approved cloud storage…" hint="Where it is kept, never the document itself." privacy />
    <Mask value={s('mask')} onChange={set('mask')} />
    <Area label="How to renew or replace it" value={s('renewal')} onChange={set('renewal')} hint="Your own notes. Check official sources: procedures change." />
    <PeoplePick label="Related person" value={a('people')} onChange={set('people')} />
    <RecordPick label="Related administrative cases" store="adminCases" value={a('caseIds')} onChange={set('caseIds')} />
    <Area label="Notes" value={s('notes')} onChange={set('notes')} privacy />
    <Refs value={a<Ref>('refs')} onChange={set('refs')} tables={['moneyPolicies', 'careerCredentials', 'adminResidences', 'adminPossessions', 'circlePeople', 'lifeEntries', 'brainEntries']} />
    {d.origin !== undefined && <Origin d={d} />}
  </>
}
const Origin = ({ d }: { d: Record<string, unknown> }) => { const o = d.origin as { at: string; text: string }; return <details className="la-origin"><summary>From the inbox · captured {o.at.slice(0, 10)}</summary><p dir="auto">{o.text}</p></details> }

function Renew({ doc }: { doc: Doc }) {
  const { db } = useAdmin()
  const [issued, setIssued] = useState(''), [expires, setExpires] = useState(''), [none, setNone] = useState(false), [mask, setMask] = useState(''), [note, setNote] = useState('')
  const [caseId, setCase] = useState<string[]>([])
  const [sure, setSure] = useState(false), [error, setError] = useState(''), [done, setDone] = useState('')
  return (
    <section className="la-card" aria-label="Renewal history">
      <h2>Renewal history</h2>
      {doc.versions.length ? <table className="la-table"><thead><tr><th>Issued</th><th>Expired or expires</th><th>Status</th><th>Recorded</th></tr></thead><tbody>
        {[...doc.versions].reverse().map((v) => <tr key={v.id}><td>{v.issued || 'Not recorded'}</td><td>{v.expires || 'Not recorded'}</td><td>{v.status}</td><td>{v.recorded.slice(0, 10)}{v.note ? ' · ' + v.note : ''}</td></tr>)}
      </tbody></table> : <p className="la-note">Earlier versions appear here when you record a renewal. Their dates are never overwritten.</p>}
      <details><summary>Record a renewal or replacement</summary>
        <div className="la-grid"><When label="New issue date" value={issued} onChange={setIssued} />{!none && <When label="New expiry date" value={expires} onChange={setExpires} />}<Mask label="New last four characters (optional)" value={mask} onChange={setMask} /></div>
        <Flag label="The new document does not expire" value={none} onChange={setNone} />
        <Text label="Renewal note (optional)" value={note} onChange={setNote} />
        <RecordPick label="Renewal case (optional)" store="adminCases" value={caseId} onChange={setCase} multi={false} />
        <Flag label="I have received the renewed document" value={sure} onChange={setSure} />
        <Problem error={error} />
        {done && <p role="status" className="la-saved">{done}</p>}
        <button type="button" disabled={!sure} onClick={async () => {
          setError('')
          try { await renewDocument(db, doc, { issued, expires, noExpiry: none, mask, note, caseId: caseId[0] }); setDone('Renewal recorded') } catch (e) { setError(message(e)) }
        }}>Record renewal</button>
      </details>
    </section>
  )
}

function CaseForm({ s, a, set, d }: P) {
  const status = s('status') || 'Planned'
  return <>
    <Text label="Case" required value={s('title')} onChange={set('title')} placeholder="Address update at the bank, laptop warranty claim…" />
    <div className="la-grid">
      <Pick label="Category" value={(s('category') || 'Other') as never} options={caseCategories} onChange={set('category')} />
      <Text label="Organization" value={s('organization')} onChange={set('organization')} />
      <When label="Opened" value={s('opened')} onChange={set('opened')} />
      <Pick label="Status" value={status as never} options={caseStatuses} onChange={set('status')} hint="Only you change this. Nothing is assumed approved." />
      <Mask label="Reference number: last four (optional)" value={s('mask')} onChange={set('mask')} />
      <Text label="Contact reference (optional)" value={s('contact')} onChange={set('contact')} placeholder="Branch help desk, ward office…" privacy />
      <When exact label="Expected response" value={s('expected')} onChange={set('expected')} />
      <When exact label="Follow up on" value={s('followUp')} onChange={set('followUp')} />
    </div>
    <PeoplePick label="People helping" value={a('people')} onChange={set('people')} />
    <RecordPick label="Related documents" store="adminDocuments" value={a('documentIds')} onChange={set('documentIds')} />
    <RecordPick label="Warranty (for a claim)" store="adminWarranties" value={s('warrantyId') ? [s('warrantyId')] : []} onChange={(v) => set('warrantyId')(v[0] ?? null)} multi={false} />
    <Ticks legend="Required actions" value={a<Tick>('actions')} onChange={set('actions')} />
    {(status === 'Resolved' || status === 'Cancelled') && <div className="la-grid"><Area label="Outcome" value={s('outcome')} onChange={set('outcome')} /><When exact label="Completion date" value={s('closed')} onChange={set('closed')} /></div>}
    <Area label="Lessons for next time" value={s('lessons')} onChange={set('lessons')} privacy />
    <Refs value={a<Ref>('refs')} onChange={set('refs')} tables={['adminPossessions', 'adminResidences', 'moneyTransactions', 'circlePeople', 'careerExperiences', 'adminHandbook']} />
    <p className="la-note">Atlas never contacts organizations, submits forms or makes claims for you.</p>
    {d.origin !== undefined && <Origin d={d} />}
  </>
}
function CaseTimeline({ c }: { c: Admin<'adminCases'> }) {
  const { db, today } = useAdmin()
  const [date, setDate] = useState(today), [note, setNote] = useState(''), [status, setStatus] = useState(''), [error, setError] = useState('')
  return (
    <section className="la-card" aria-label="Case timeline">
      <h2>Timeline</h2>
      {c.updates.length ? <ol className="la-timeline-list">{[...c.updates].sort((x, y) => y.date.localeCompare(x.date)).map((u) => <li key={u.id}><time>{u.date}</time> {u.status && <Badge status={u.status} />} <span dir="auto">{u.note}</span></li>)}</ol> : <p className="la-note">No updates yet.</p>}
      <div className="la-grid"><When exact label="Update date" value={date} onChange={setDate} /><Text label="What happened" value={note} onChange={setNote} /><label className="la-field">New status (optional)<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Unchanged</option>{caseStatuses.map((x) => <option key={x}>{x}</option>)}</select></label></div>
      <Problem error={error} />
      <button type="button" onClick={async () => {
        setError('')
        try { await save(db, 'adminCases', { updates: [...c.updates, { id: newId(), date, note, status: status || undefined }], ...(status ? { status } : {}), ...(status === 'Resolved' && !c.closed ? { closed: date } : {}) }, c, 'Update added'); setNote(''); setStatus('') } catch (e) { setError(message(e)) }
      }}>Add update</button>
    </section>
  )
}

function AppointmentForm({ s, a, set, d }: P) {
  return <>
    <Text label="Purpose" required value={s('purpose')} onChange={set('purpose')} />
    <div className="la-grid">
      <Pick label="Kind" value={(s('kind') || 'Appointment') as never} options={appointmentKinds} onChange={set('kind')} />
      <When exact label="Date" value={s('date')} onChange={set('date')} />
      <Text label="Time (optional)" type="time" value={s('time')} onChange={(v) => set('time')(v || null)} />
      <Text label="General location" value={s('location')} onChange={set('location')} placeholder="Passport office, Kanpur" privacy />
      <Pick label="Status" value={(s('status') || 'Planned') as never} options={appointmentStatuses} onChange={set('status')} />
      <When exact label="Follow up on" value={s('followUp')} onChange={set('followUp')} />
    </div>
    <OnePick legend="Life Calendar event (optional)" table="calendarEvents" value={s('eventId') || undefined} onChange={set('eventId')} />
    <p className="la-note">If this appointment is already in your Life Calendar, link it: the calendar then shows it once. Otherwise Life Calendar shows a generic “Appointment” on this date.</p>
    <RecordPick label="Related case" store="adminCases" value={s('caseId') ? [s('caseId')] : []} onChange={(v) => set('caseId')(v[0] ?? null)} multi={false} />
    <RecordPick label="Related document" store="adminDocuments" value={s('documentId') ? [s('documentId')] : []} onChange={(v) => set('documentId')(v[0] ?? null)} multi={false} />
    <Ticks legend="Preparation" value={a<Tick>('preparation')} onChange={set('preparation')} />
    <Words label="Materials to bring" value={a('materials')} onChange={set('materials')} />
    <Area label="Outcome" value={s('outcome')} onChange={set('outcome')} />
    <Refs value={a<Ref>('refs')} onChange={set('refs')} tables={['circlePeople', 'adminPossessions', 'adminResidences', 'careerExperiences']} />
    <p className="la-note">Atlas does not book appointments or contact anyone.</p>
    {d.origin !== undefined && <Origin d={d} />}
  </>
}

type Event = Possession['events'][number]
type Schedule = Possession['schedules'][number]
function PossessionForm({ s, a, set, d }: P) {
  const events = a<Event>('events'), schedules = a<Schedule>('schedules')
  const vehicle = d.vehicle as NonNullable<Possession['vehicle']> | undefined
  const v = (patch: Partial<NonNullable<Possession['vehicle']>>) => set('vehicle')({ ...vehicle, ...patch })
  const [ev, setEv] = useState<{ date: string; kind: Event['kind']; condition: string; note: string }>({ date: '', kind: 'In use', condition: '', note: '' })
  const [reading, setReading] = useState<{ date: string; value?: number; unit: string }>({ date: '', unit: 'km' })
  const sc = (i: number, patch: Partial<Schedule>) => set('schedules')(schedules.map((x, j) => (i === j ? { ...x, ...patch } : x)))
  return <>
    <Text label="Possession" required value={s('name')} onChange={set('name')} placeholder="First laptop, motorcycle, tanpura…" />
    <div className="la-grid">
      <Pick label="Category" value={(s('category') || 'Other') as never} options={possessionCategories} onChange={set('category')} />
      {s('category') === 'Other' && <Text label="Your category" value={s('customCategory')} onChange={set('customCategory')} />}
      <Text label="Brand" value={s('brand')} onChange={set('brand')} />
      <Text label="Model" value={s('model')} onChange={set('model')} />
      <When label="Acquired" value={s('acquired')} onChange={set('acquired')} />
      <Pick label="How it came to you" value={(s('acquisition') || 'Purchased') as never} options={acquisitions} onChange={set('acquisition')} />
      <Pick label="Ownership status" value={(s('status') || 'In use') as never} options={ownership} onChange={set('status')} />
      <Pick label="Condition" value={(s('condition') || '') as never} options={conditions} onChange={set('condition')} />
      <Text label="General location" value={s('location')} onChange={set('location')} placeholder="Bedroom, parents’ home…" privacy />
      <Mask label="Serial: last four (optional)" value={s('mask')} onChange={set('mask')} />
    </div>
    {['Gifted', 'Inherited', 'Borrowed'].includes(s('acquisition')) && <PeoplePick label={s('acquisition') === 'Borrowed' ? 'Borrowed from' : s('acquisition') + ' by'} value={a('people')} onChange={set('people')} />}
    <OnePick legend="Photograph from Memory Lane (optional)" table="memories" value={s('photoId') || undefined} onChange={set('photoId')} />
    <RecordPick label="Kept at residence (optional)" store="adminResidences" value={s('residenceId') ? [s('residenceId')] : []} onChange={(x) => set('residenceId')(x[0] ?? null)} multi={false} />
    <MoneyLinks legend="Purchase, repairs and sale in MoneyOS" value={a('transactions')} onChange={set('transactions')} note="MoneyOS records what it cost and what it sold for. Atlas assigns no value here." />
    <fieldset className="la-rows"><legend>Ownership history <small>dated lifecycle events and condition changes</small></legend>
      {events.length > 0 && <ol className="la-timeline-list">{[...events].sort((x, y) => (x.date || '9').localeCompare(y.date || '9')).map((e) => <li key={e.id}><time>{e.date || 'Undated'}</time> <strong>{e.kind}</strong>{e.condition ? ' · ' + e.condition : ''} <span dir="auto">{e.note}</span><button type="button" aria-label={'Remove ' + e.kind + ' event'} onClick={() => set('events')(events.filter((x) => x.id !== e.id))}>×</button></li>)}</ol>}
      <div className="la-grid">
        <When label="Event date" value={ev.date} onChange={(x) => setEv({ ...ev, date: x })} />
        <label className="la-field">Event<select value={ev.kind} onChange={(e) => setEv({ ...ev, kind: e.target.value as Event['kind'] })}>{lifecycleKinds.map((k) => <option key={k}>{k}</option>)}</select></label>
        {ev.kind === 'Condition change' && <label className="la-field">New condition<select value={ev.condition} onChange={(e) => setEv({ ...ev, condition: e.target.value })}>{conditions.map((c) => <option key={c} value={c}>{c || '—'}</option>)}</select></label>}
        <Text label="Event note" value={ev.note} onChange={(x) => setEv({ ...ev, note: x })} />
      </div>
      <button type="button" onClick={() => {
        setD_events(set, events, ev)
        if ((ownership as readonly string[]).includes(ev.kind)) set('status')(ev.kind)
        if (ev.kind === 'Condition change' && ev.condition) set('condition')(ev.condition)
        setEv({ date: '', kind: 'In use', condition: '', note: '' })
      }}>Add to history</button>
      <p className="la-note">Adding an ownership event also sets the current status. Earlier events are kept.</p>
    </fieldset>
    <fieldset className="la-rows"><legend>Maintenance schedules <small>by time, by use, or both</small></legend>
      {schedules.map((x, i) => <div key={x.id} className="la-grid la-sub">
        <Text label="Schedule" value={x.title} onChange={(t) => sc(i, { title: t })} />
        <Num label="Every … months" min={1} max={240} value={x.everyMonths} onChange={(n) => sc(i, { everyMonths: n })} />
        <Num label="Or every … units of use" min={1} value={x.everyUsage} onChange={(n) => sc(i, { everyUsage: n })} />
        <Text label="Unit" value={x.unit} onChange={(t) => sc(i, { unit: t })} placeholder="km, hours" />
        <When exact label="Last done" value={x.last} onChange={(t) => sc(i, { last: t })} />
        <Num label="Reading when last done" min={0} value={x.lastUsage} onChange={(n) => sc(i, { lastUsage: n })} />
        <p className="la-note">{x.next ? 'Next by date: ' + x.next : x.everyMonths ? 'Next date appears once a last service or an exact acquisition date is recorded.' : 'By use only: no date is invented.'}</p>
        <Flag label="Active" value={x.active} onChange={(t) => sc(i, { active: t })} />
        <button type="button" onClick={() => set('schedules')(schedules.filter((_, j) => j !== i))}>Remove schedule</button>
      </div>)}
      <button type="button" onClick={() => set('schedules')([...schedules, { id: newId(), title: 'Service', unit: '', last: '', next: '', active: true, everyMonths: 6 }])}>＋ Add a schedule</button>
    </fieldset>
    <Flag label="This is a vehicle" value={Boolean(vehicle)} onChange={(on) => set('vehicle')(on ? { type: s('category') === 'Bicycle' ? 'Bicycle' : 'Motorcycle', description: '', readings: [] } : null)} />
    {vehicle && <fieldset className="la-rows"><legend>Vehicle</legend>
      <div className="la-grid"><Pick label="Vehicle type" value={vehicle.type} options={vehicleTypes} onChange={(t) => v({ type: t })} /><Text label="General description" value={vehicle.description} onChange={(t) => v({ description: t })} placeholder="Blue 150 cc motorcycle" /></div>
      <RecordPick label="Registration document" store="adminDocuments" value={vehicle.registrationDoc ? [vehicle.registrationDoc] : []} onChange={(x) => v({ registrationDoc: x[0] })} multi={false} />
      <RecordPick label="Pollution certificate" store="adminDocuments" value={vehicle.pucDoc ? [vehicle.pucDoc] : []} onChange={(x) => v({ pucDoc: x[0] })} multi={false} />
      <RecordPick label="Driving licence" store="adminDocuments" value={vehicle.licenceDoc ? [vehicle.licenceDoc] : []} onChange={(x) => v({ licenceDoc: x[0] })} multi={false} />
      <OnePick legend="Insurance policy in MoneyOS" table="moneyPolicies" value={vehicle.insurancePolicy} onChange={(x) => v({ insurancePolicy: x ?? undefined })} />
      <p className="la-note">Registration and licence numbers are not stored: link the documents, which keep at most the last four characters.</p>
      <h3>Odometer readings</h3>
      {vehicle.readings.length > 0 && <ul>{[...vehicle.readings].sort((x, y) => y.date.localeCompare(x.date)).map((r) => <li key={r.id}>{r.date} · {r.value} {r.unit}<button type="button" aria-label="Remove reading" onClick={() => v({ readings: vehicle.readings.filter((x) => x.id !== r.id) })}>×</button></li>)}</ul>}
      <div className="la-grid"><When exact label="Reading date" value={reading.date} onChange={(x) => setReading({ ...reading, date: x })} /><Num label="Reading" min={0} value={reading.value} onChange={(x) => setReading({ ...reading, value: x })} /><Text label="Reading unit" value={reading.unit} onChange={(x) => setReading({ ...reading, unit: x })} /></div>
      <button type="button" onClick={() => { if (reading.date && reading.value !== undefined) { v({ readings: [...vehicle.readings, { id: newId(), date: reading.date, value: reading.value, unit: reading.unit || 'km' }] }); setReading({ date: '', unit: reading.unit }) } }}>Add reading</button>
      <p className="la-note">Readings are only what you write down. Atlas never estimates distance or tracks a vehicle.</p>
    </fieldset>}
    <Area label="Notes" value={s('notes')} onChange={set('notes')} privacy />
    <Refs value={a<Ref>('refs')} onChange={set('refs')} tables={['memories', 'photoCollections', 'lifeEntries', 'journeys', 'creativeProjects', 'hobbies', 'brainEntries', 'adminHandbook', 'circlePeople']} legend="Memories, journeys and projects" />
  </>
}
function setD_events(set: SetK, events: Event[], ev: { date: string; kind: Event['kind']; condition: string; note: string }) {
  set('events')([...events, { id: newId(), date: ev.date, kind: ev.kind, condition: ev.kind === 'Condition change' && ev.condition ? ev.condition : undefined, note: ev.note, people: [] }])
}

/** The Story of My Possessions: one object's life in date order, from its own history and linked records. */
function PossessionStory({ p }: { p: Possession }) {
  const { db, today } = useAdmin()
  const data = useLiveQuery(async () => {
    const [service, warranties] = await Promise.all([
      db.rows('adminService').where('[possessionId+date]').between([p.id, Dexie.minKey], [p.id, Dexie.maxKey]).filter((x) => !x.archived).toArray(),
      db.rows('adminWarranties').where('possessionId').equals(p.id).filter((x) => !x.archived).toArray(),
    ])
    return { service, warranties }
  }, [db, p.id])
  const usage = usageDue(p)
  const lines = [
    ...(p.acquired ? [{ date: p.acquired, text: p.acquisition === 'Purchased' ? 'Acquired' : p.acquisition, href: '' }] : []),
    ...p.events.map((e) => ({ date: e.date, text: e.kind + (e.condition ? ' · ' + e.condition : '') + (e.note ? ' — ' + e.note : ''), href: '' })),
    ...(data?.service ?? []).map((x) => ({ date: x.date, text: x.kind + ': ' + x.title + (x.status !== 'Done' ? ' (' + x.status.toLowerCase() + ')' : ''), href: href('service/' + x.id) })),
    ...(data?.warranties ?? []).flatMap((w) => [...(w.start ? [{ date: w.start, text: w.kind + ' begins', href: href('warranties/' + w.id) }] : []), ...(w.end ? [{ date: w.end, text: w.kind + ' ends', href: href('warranties/' + w.id) }] : [])]),
  ].sort((x, y) => (x.date || '9999').localeCompare(y.date || '9999'))
  return (
    <section className="la-card la-story" aria-label="The story of this possession">
      <div className="la-story-head">{p.photoId && <Thumb id={p.photoId} alt={'Photograph of ' + p.name} />}<div><p className="la-kicker">The Story of My Possessions</p><h2 dir="auto">{p.name}</h2><p>{[p.brand, p.model, p.category].filter(Boolean).join(' · ')} <Badge status={p.status} /></p>{departed.has(p.status) && <p className="la-note">No longer held. Its history stays here.</p>}</div></div>
      {lines.length ? <ol className="la-timeline-list">{lines.map((l, i) => <li key={i}><time>{l.date || 'Undated'}</time> {l.href ? <Link to={l.href}>{l.text}</Link> : <span dir="auto">{l.text}</span>}</li>)}</ol> : <p className="la-note">Its story begins when you add dates, events or service records.</p>}
      {p.due && <p>Next maintenance by date: <strong>{p.due}</strong> · {when(p.due, today)}</p>}
      {usage.map((u) => <p key={u.schedule.id}>{u.schedule.title}: {u.known ? (u.remaining <= 0 ? 'due by use (reading ' + u.reading.value + ' ' + u.unit + ')' : u.remaining + ' ' + u.unit + ' until due, by your last reading') : 'record a reading and the reading at the last service to follow this schedule'}</p>)}
    </section>
  )
}

function Related({ keyOf: key, row }: { keyOf: AdminKey; row: Admin }) {
  const { db } = useAdmin()
  const field = key === 'adminPossessions' ? 'possessionId' : 'residenceId'
  const rows = useLiveQuery(() => db.rows('adminService').where(field).equals(row.id).reverse().sortBy('date'), [db, row.id])
  const schedules = key === 'adminPossessions' ? (row as Possession).schedules : []
  return (
    <section className="la-card" aria-label="Maintenance and repairs">
      <h2>Maintenance and repairs</h2>
      {rows?.length ? <ul>{rows.slice(0, 50).map((x) => <li key={x.id}><Link to={href('service/' + x.id)}>{x.title}</Link> <small>{x.date || 'Undated'} · {x.kind}</small> <Badge status={x.status} /></li>)}</ul> : <p className="la-note">No service records yet.</p>}
      <p className="la-row">
        <Link to={href('service/new?' + (key === 'adminPossessions' ? 'possession' : 'residence') + '=' + row.id)}>Record maintenance or a repair</Link>
        {schedules.filter((x) => x.active).map((x) => <Link key={x.id} to={href('service/new?possession=' + row.id + '&schedule=' + x.id)}>Record “{x.title}”</Link>)}
        {key === 'adminPossessions' && <Link to={href('warranties/new?possession=' + row.id)}>Add a warranty</Link>}
      </p>
    </section>
  )
}

function WarrantyForm({ s, a, set }: P) {
  type Claim = Admin<'adminWarranties'>['claims'][number]
  const claims = a<Claim>('claims')
  const [claim, setClaim] = useState({ date: '', description: '', outcome: '' })
  return <>
    <Text label="Warranty" required value={s('title')} onChange={set('title')} placeholder="Laptop manufacturer warranty" />
    <RecordPick label="Possession" store="adminPossessions" value={s('possessionId') ? [s('possessionId')] : []} onChange={(v) => set('possessionId')(v[0] ?? null)} multi={false} />
    <div className="la-grid">
      <Pick label="Kind" value={(s('kind') || 'Manufacturer warranty') as never} options={warrantyKinds} onChange={set('kind')} />
      <Text label="Provider" value={s('provider')} onChange={set('provider')} />
      <When label="Starts" value={s('start')} onChange={set('start')} />
      <When exact label="Ends" value={s('end')} onChange={set('end')} hint="Leave empty if unknown." />
      <Pick label="Status" value={(s('status') || 'Active') as never} options={warrantyStatuses} onChange={set('status')} />
      <Text label="Where the warranty card or terms are" value={s('location')} onChange={set('location')} privacy />
      <Text label="Service contact reference" value={s('contact')} onChange={set('contact')} placeholder="Brand service centre, Kanpur" privacy />
    </div>
    <Area label="Coverage, as written in the terms" value={s('coverage')} onChange={set('coverage')} hint="Recording it here does not guarantee coverage or eligibility." />
    <fieldset className="la-rows"><legend>Claims</legend>
      {claims.length > 0 && <ul>{claims.map((c) => <li key={c.id}>{c.date} · <span dir="auto">{c.description}</span>{c.outcome ? ' → ' + c.outcome : ''}<button type="button" aria-label="Remove claim" onClick={() => set('claims')(claims.filter((x) => x.id !== c.id))}>×</button></li>)}</ul>}
      <div className="la-grid"><When exact label="Claim date" value={claim.date} onChange={(v) => setClaim({ ...claim, date: v })} /><Text label="What was claimed" value={claim.description} onChange={(v) => setClaim({ ...claim, description: v })} /><Text label="Claim outcome" value={claim.outcome} onChange={(v) => setClaim({ ...claim, outcome: v })} /></div>
      <button type="button" onClick={() => { if (claim.date && claim.description) { set('claims')([...claims, { id: newId(), ...claim }]); setClaim({ date: '', description: '', outcome: '' }) } }}>Add claim</button>
    </fieldset>
    <MoneyLinks legend="Extended warranty or plan purchase in MoneyOS" value={a('transactions')} onChange={set('transactions')} />
    <Area label="Notes" value={s('notes')} onChange={set('notes')} privacy />
    <Refs value={a<Ref>('refs')} onChange={set('refs')} tables={['adminCases', 'adminDocuments', 'moneyPolicies']} />
  </>
}
function Extend({ w }: { w: Admin<'adminWarranties'> }) {
  const { db, today } = useAdmin()
  const [to, setTo] = useState(''), [note, setNote] = useState(''), [error, setError] = useState('')
  return (
    <section className="la-card" aria-label="Extensions">
      <h2>Extensions</h2>
      {w.extensions.length ? <ul>{w.extensions.map((x) => <li key={x.id}>{x.recorded}: {x.from || 'unknown'} → {x.to}{x.note ? ' · ' + x.note : ''}</li>)}</ul> : <p className="la-note">No extensions recorded.</p>}
      <div className="la-grid"><When exact label="Extended to" value={to} onChange={setTo} /><Text label="Extension note" value={note} onChange={setNote} /></div>
      <Problem error={error} />
      <button type="button" onClick={async () => { setError(''); try { await extendWarranty(db, w, to, today, note) } catch (e) { setError(message(e)) } }}>Record extension</button>
    </section>
  )
}

function ServiceForm({ s, a, set, d }: P) {
  const { db } = useAdmin()
  const possession = useLiveQuery(async () => (s('possessionId') ? (await db.rows('adminPossessions').get(s('possessionId'))) ?? null : null), [db, s('possessionId')])
  return <>
    <Text label="What was done" required value={s('title')} onChange={set('title')} placeholder="Oil change, screen replaced, AC serviced…" />
    <RecordPick label="Possession" store="adminPossessions" value={s('possessionId') ? [s('possessionId')] : []} onChange={(v) => { set('possessionId')(v[0] ?? null); set('scheduleId')(null) }} multi={false} />
    {possession && possession.schedules.length > 0 && <label className="la-field">Schedule this fulfils<select value={s('scheduleId')} onChange={(e) => set('scheduleId')(e.target.value || null)}><option value="">None</option>{possession.schedules.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select></label>}
    <RecordPick label="Residence (for household maintenance)" store="adminResidences" value={s('residenceId') ? [s('residenceId')] : []} onChange={(v) => set('residenceId')(v[0] ?? null)} multi={false} />
    <div className="la-grid">
      <Pick label="Kind" value={(s('kind') || 'Maintenance') as never} options={serviceKinds} onChange={set('kind')} />
      <Pick label="Status" value={(s('status') || 'Done') as never} options={serviceStatuses} onChange={set('status')} />
      <When label="Service date" value={s('date')} onChange={set('date')} />
      <Text label="Service provider" value={s('provider')} onChange={set('provider')} />
      <Num label="Reading at service (optional)" min={0} value={d.usage as number | undefined} onChange={(v) => set('usage')(v ?? null)} />
      <When label="Next recommended service" value={s('nextRecommended')} onChange={set('nextRecommended')} />
    </div>
    <Area label="Outcome" value={s('outcome')} onChange={set('outcome')} />
    <MoneyLinks legend="Linked expenditure in MoneyOS" value={a('transactions')} onChange={set('transactions')} />
    <RecordPick label="Under warranty" store="adminWarranties" value={s('warrantyId') ? [s('warrantyId')] : []} onChange={(v) => set('warrantyId')(v[0] ?? null)} multi={false} />
    <RecordPick label="Related case" store="adminCases" value={s('caseId') ? [s('caseId')] : []} onChange={(v) => set('caseId')(v[0] ?? null)} multi={false} />
    <Area label="Notes" value={s('notes')} onChange={set('notes')} privacy />
    <Refs value={a<Ref>('refs')} onChange={set('refs')} tables={['creativeProjects', 'memories', 'adminHandbook', 'journeys']} legend="DIY projects, photographs and guides" />
    {d.origin !== undefined && <Origin d={d} />}
  </>
}

function ResidenceForm({ s, a, set }: P) {
  type Svc = Admin<'adminResidences'>['services'][number]
  type Duty = Admin<'adminResidences'>['responsibilities'][number]
  const services = a<Svc>('services'), duties = a<Duty>('responsibilities')
  const sv = (i: number, patch: Partial<Svc>) => set('services')(services.map((x, j) => (i === j ? { ...x, ...patch } : x)))
  const du = (i: number, patch: Partial<Duty>) => set('responsibilities')(duties.map((x, j) => (i === j ? { ...x, ...patch } : x)))
  return <>
    <Text label="Name for this home" required value={s('title')} onChange={set('title')} placeholder="Hall 5 room, first flat in Pune…" />
    <div className="la-grid">
      <Pick label="Kind" value={(s('kind') || 'Rented') as never} options={residenceKinds} onChange={set('kind')} />
      <Text label="General area" value={s('area')} onChange={set('area')} placeholder="Neighbourhood, city" hint="Never a full address." privacy />
      <When label="Lived here from" value={s('start')} onChange={set('start')} />
      <When label="Until (empty if current)" value={s('end')} onChange={set('end')} />
      <When exact label="Lease starts" value={s('leaseStart')} onChange={set('leaseStart')} />
      <When exact label="Lease ends" value={s('leaseEnd')} onChange={set('leaseEnd')} />
    </div>
    <OnePick legend="Life in Chapters entry" table="lifeEntries" value={s('lifeEntryId') || undefined} onChange={set('lifeEntryId')} />
    <OnePick legend="Explorer place" table="places" value={s('placeId') || undefined} onChange={set('placeId')} />
    <p className="la-note">Link the home you already keep in Life in Chapters or Explorer, so it is not recorded twice.</p>
    <RecordPick label="Rental agreement" store="adminDocuments" value={s('agreementDoc') ? [s('agreementDoc')] : []} onChange={(v) => set('agreementDoc')(v[0] ?? null)} multi={false} />
    <MoneyLinks legend="Deposit in MoneyOS" value={a('deposits')} onChange={set('deposits')} note="Rent, deposits and utility payments stay in MoneyOS. Link them; balances are never copied." />
    <Text label="Deposit note" value={s('depositNote')} onChange={set('depositNote')} placeholder="Refundable on handover" />
    <fieldset className="la-rows"><legend>Household services</legend>
      {services.map((x, i) => <div key={x.id} className="la-grid la-sub">
        <Text label="Service" value={x.name} onChange={(v) => sv(i, { name: v })} />
        <Pick label="Service kind" value={x.kind} options={utilityKinds} onChange={(v) => sv(i, { kind: v })} />
        <Text label="Provider" value={x.provider} onChange={(v) => sv(i, { provider: v })} />
        <Mask label="Account: last four" value={x.mask} onChange={(v) => sv(i, { mask: v })} />
        <Pick label="Service status" value={x.status} options={['Planned', 'Active', 'Ended'] as const} onChange={(v) => sv(i, { status: v })} />
        <When exact label="Set up on" value={x.started} onChange={(v) => sv(i, { started: v })} />
        <button type="button" onClick={() => set('services')(services.filter((_, j) => j !== i))}>Remove service</button>
      </div>)}
      <button type="button" onClick={() => set('services')([...services, { id: newId(), name: '', kind: 'Electricity', provider: '', mask: '', started: '', ended: '', status: 'Active', note: '' }])}>＋ Add a service</button>
    </fieldset>
    <fieldset className="la-rows"><legend>Responsibilities</legend>
      {duties.map((x, i) => <div key={x.id} className="la-grid la-sub">
        <Text label="Responsibility" value={x.text} onChange={(v) => du(i, { text: v })} />
        <Text label="Who" value={x.owner} onChange={(v) => du(i, { owner: v })} placeholder="Me, landlord, shared" />
        <Text label="How often" value={x.cadence} onChange={(v) => du(i, { cadence: v })} />
        <button type="button" onClick={() => set('responsibilities')(duties.filter((_, j) => j !== i))}>Remove</button>
      </div>)}
      <button type="button" onClick={() => set('responsibilities')([...duties, { id: newId(), text: 'Responsibility', owner: '', cadence: '' }])}>＋ Add a responsibility</button>
    </fieldset>
    <RecordPick label="Move-in and move-out checklists" store="adminRuns" value={a('runs')} onChange={set('runs')} />
    <RecordPick label="Related cases" store="adminCases" value={a('caseIds')} onChange={set('caseIds')} />
    <Area label="Notes" value={s('notes')} onChange={set('notes')} privacy />
    <Refs value={a<Ref>('refs')} onChange={set('refs')} tables={['memories', 'photoCollections', 'journeys', 'circlePeople', 'adminHandbook']} />
  </>
}

function MembershipForm({ s, a, set }: P) {
  return <>
    <Text label="Organization or service" required value={s('organization')} onChange={set('organization')} />
    <div className="la-grid">
      <Pick label="Kind" value={(s('kind') || 'Membership') as never} options={membershipKinds} onChange={set('kind')} />
      <Text label="Membership type" value={s('type')} onChange={set('type')} />
      <When label="Member since" value={s('start')} onChange={set('start')} />
      <When exact label="Next renewal" value={s('renewal')} onChange={set('renewal')} hint="Leave empty if unknown." />
      <Pick label="Renews" value={(s('cadence') || 'Yearly') as never} options={renewalCadences} onChange={set('cadence')} />
      <Pick label="Status" value={(s('status') || 'Active') as never} options={membershipStatuses} onChange={set('status')} />
      <When exact label="Ended on" value={s('ended')} onChange={set('ended')} />
      <Text label="Where the card or confirmation is" value={s('location')} onChange={set('location')} privacy />
      <Mask label="Member number: last four" value={s('mask')} onChange={set('mask')} />
    </div>
    <OnePick legend="MoneyOS recurring payment" table="moneyRecurring" value={s('recurringId') || undefined} onChange={set('recurringId')} />
    <p className="la-note">MoneyOS is the record of what it costs and what you paid. Linking it keeps one entry in the Renewal Observatory.</p>
    <Area label="How to cancel" value={s('cancellation')} onChange={set('cancellation')} />
    <Area label="Notes" value={s('notes')} onChange={set('notes')} privacy />
    <Refs value={a<Ref>('refs')} onChange={set('refs')} tables={['adminDocuments', 'careerCredentials', 'hobbies']} />
  </>
}
function MembershipRenewal({ m }: { m: Admin<'adminMemberships'> }) {
  const { db, today } = useAdmin()
  const [note, setNote] = useState(''), [error, setError] = useState('')
  return (
    <section className="la-card" aria-label="Renewals">
      <h2>Renewals</h2>
      {m.renewals.length ? <ul>{[...m.renewals].reverse().map((r) => <li key={r.id}>{r.recorded}: {r.from || 'unknown'} → {r.to}{r.note ? ' · ' + r.note : ''}</li>)}</ul> : <p className="la-note">Atlas never renews anything. When you have renewed, record it here and the next date moves on by one period.</p>}
      <Text label="Renewal note" value={note} onChange={setNote} />
      <Problem error={error} />
      <button type="button" onClick={async () => { setError(''); try { await renewMembership(db, m, today, note); setNote('') } catch (e) { setError(message(e)) } }}>I have renewed it</button>
    </section>
  )
}

type TItem = Template['sections'][number]['items'][number]
function TemplateForm({ s, a, set, row }: P) {
  type Sec = Template['sections'][number]
  const sections = a<Sec>('sections')
  const all = sections.flatMap((x) => x.items)
  const put = (i: number, next: Sec) => set('sections')(sections.map((x, j) => (i === j ? next : x)))
  const item = (si: number, ii: number, patch: Partial<TItem>) => put(si, { ...sections[si], items: sections[si].items.map((x, j) => (j === ii ? { ...x, ...patch } : x)) })
  return <>
    <Text label="Template" required value={s('title')} onChange={set('title')} />
    <div className="la-grid"><Pick label="Kind" value={(s('kind') || 'Checklist') as never} options={templateKinds} onChange={set('kind')} />{row && <p className="la-note">Revision {(row as Template).revision}. Checklists already started keep the revision they began with.</p>}</div>
    <Area label="Purpose" value={s('purpose')} onChange={set('purpose')} />
    {sections.map((sec, si) => <fieldset key={sec.id} className="la-rows"><legend>Section {si + 1}</legend>
      <Text label={'Section ' + (si + 1) + ' title'} value={sec.title} onChange={(v) => put(si, { ...sec, title: v })} />
      {sec.items.map((it, ii) => <div key={it.id} className="la-sub">
        <Text label={'Item ' + (si + 1) + '.' + (ii + 1)} value={it.text} onChange={(v) => item(si, ii, { text: v })} />
        <Area label="Explanation (optional)" rows={2} value={it.explanation} onChange={(v) => item(si, ii, { explanation: v })} />
        <div className="la-grid">
          <Words label="Materials" value={it.materials} onChange={(v) => item(si, ii, { materials: v })} />
          <label className="la-field">Comes after<select multiple value={it.dependsOn} onChange={(e) => item(si, ii, { dependsOn: [...e.target.selectedOptions].map((o) => o.value) })}>{all.filter((x) => x.id !== it.id).map((x) => <option key={x.id} value={x.id}>{x.text}</option>)}</select></label>
        </div>
        <div className="la-row">
          {ii > 0 && <button type="button" onClick={() => { const items = [...sec.items];[items[ii - 1], items[ii]] = [items[ii], items[ii - 1]]; put(si, { ...sec, items }) }}>Move up</button>}
          <button type="button" onClick={() => put(si, { ...sec, items: sec.items.filter((_, j) => j !== ii) })}>Remove item</button>
        </div>
      </div>)}
      <button type="button" onClick={() => put(si, { ...sec, items: [...sec.items, { id: newId(), text: 'New item', explanation: '', materials: [], dependsOn: [], category: '' }] })}>＋ Add item</button>
      {sections.length > 1 && <button type="button" onClick={() => set('sections')(sections.filter((_, j) => j !== si))}>Remove section</button>}
    </fieldset>)}
    <button type="button" onClick={() => set('sections')([...sections, { id: newId(), title: '', items: [] }])}>＋ Add section</button>
    <Area label="Notes" value={s('notes')} onChange={set('notes')} />
    <Refs value={a<Ref>('refs')} onChange={set('refs')} tables={['brainEntries', 'adminHandbook', 'lifeEntries']} legend="Related notes and guides" />
  </>
}
function StartFrom({ t }: { t: Template }) {
  const { db } = useAdmin()
  const go = useNavigate()
  const [title, setTitle] = useState(t.title), [target, setTarget] = useState(''), [error, setError] = useState('')
  const runs = useLiveQuery(() => db.rows('adminRuns').where('templateId').equals(t.id).toArray(), [db, t.id])
  return (
    <section className="la-card" aria-label="Start a checklist">
      <h2>Use this template</h2>
      <div className="la-grid"><Text label="Checklist name" value={title} onChange={setTitle} /><When exact label="Target date (optional)" value={target} onChange={setTarget} /></div>
      <Problem error={error} />
      <button type="button" className="la-primary" onClick={async () => { setError(''); try { const r = await instantiate(db, t.id, { title, target }); go(href('runs/' + r.id)) } catch (e) { setError(message(e)) } }}>Start a checklist</button>
      {runs && runs.length > 0 && <><h3>Started from this template</h3><ul>{runs.map((r) => { const p = progress(r); return <li key={r.id}><Link to={href('runs/' + r.id)}>{r.title}</Link> <small>revision {r.templateRevision} · {p.done} of {p.of}</small> <Badge status={r.status} /></li> })}</ul></>}
    </section>
  )
}

function HandbookForm({ s, b, a, set }: P) {
  type L = Admin<'adminHandbook'>['links'][number]
  const links = a<L>('links')
  const [steps, setSteps] = useState(a<string>('steps').join('\n'))
  return <>
    <Text label="Title" required value={s('title')} onChange={set('title')} placeholder="How I move apartments" />
    <div className="la-grid">
      <Pick label="Kind" value={(s('kind') || 'Procedure') as never} options={handbookKinds} onChange={set('kind')} />
      <Pick label="Based on" value={(s('basis') || 'Personal experience') as never} options={bases} onChange={set('basis')} hint="Personal experience is labelled apart from official requirements." />
      <Text label="Official source" value={s('source')} onChange={set('source')} placeholder="Name or link of the official source" />
      <When exact label="Last verified" value={s('verified')} onChange={set('verified')} hint="Procedures change. Note when you last checked." />
      <Text label="Language" value={s('language')} onChange={set('language')} placeholder="English, हिंदी…" />
    </div>
    <Area label="Guide" rows={8} value={s('body')} onChange={set('body')} hint="Write in any language or script." />
    <Area label="Steps, one per line" rows={6} value={steps} onChange={(v) => { setSteps(v); set('steps')(v.split('\n').map((x) => x.trim()).filter(Boolean)) }} />
    <fieldset className="la-rows"><legend>Reference links</legend>
      {links.map((l, i) => <div key={l.id} className="la-grid"><Text label="Link label" value={l.label} onChange={(v) => set('links')(links.map((x, j) => (i === j ? { ...x, label: v } : x)))} /><Text label="Address" type="url" value={l.url} onChange={(v) => set('links')(links.map((x, j) => (i === j ? { ...x, url: v } : x)))} /><button type="button" onClick={() => set('links')(links.filter((_, j) => j !== i))}>Remove link</button></div>)}
      <button type="button" onClick={() => set('links')([...links, { id: newId(), label: '', url: 'https://' }])}>＋ Add a link</button>
    </fieldset>
    <RecordPick label="Related checklists" store="adminTemplates" value={a('templateIds')} onChange={set('templateIds')} />
    <Flag label="Private (left out of the Steward’s Handbook unless included)" value={b('private')} onChange={set('private')} />
    <Refs value={a<Ref>('refs')} onChange={set('refs')} tables={['brainEntries', 'adminPossessions', 'adminResidences', 'lifeEntries', 'journeys']} legend="Second Brain notes and related records" />
    <p className="la-note">Atlas makes no legal, tax or regulatory determinations. Check official sources for requirements.</p>
  </>
}

function EmergencyForm({ s, b, a, set, d }: P) {
  return <>
    <Text label="Reference" required value={s('title')} onChange={set('title')} placeholder="Who to call first, where the documents are…" />
    <div className="la-grid"><Pick label="Kind" value={(s('kind') || 'Contact reference') as never} options={emergencyKinds} onChange={set('kind')} /><Num label="Order" min={0} max={10000} value={(d.order as number | undefined) ?? 0} onChange={(v) => set('order')(v ?? 0)} /></div>
    <Area label="Details" rows={4} value={s('body')} onChange={set('body')} hint="Never passwords, recovery codes, PINs, private keys or full numbers. Keep those in a password manager or a sealed physical place." />
    <PeoplePick label="Contact references from Inner Circle" value={a('people')} onChange={set('people')} />
    <RecordPick label="Document locations" store="adminDocuments" value={a('documentIds')} onChange={set('documentIds')} />
    <Flag label="Sensitive: print only when I select it" value={b('sensitive')} onChange={set('sensitive')} />
    <p className="la-note">This collection lives in this browser. It may be unavailable if the device is lost, damaged or locked, and it is not guaranteed emergency access. Keep a printed sheet and a backup somewhere safe.</p>
  </>
}

/** Reminder preferences beside the canonical date. The date itself is never copied or changed. */
export function Reminder({ table, id }: { table: AdminRefTable; id: string }) {
  const { db } = useAdmin()
  const pref = useLiveQuery(async () => (await db.rows('adminReminders').where('key').equals(table + '|' + id).first()) ?? null, [db, table, id])
  const [lead, setLead] = useState<number | undefined>(), [on, setOn] = useState<string | undefined>(), [muted, setMuted] = useState<boolean | undefined>(), [done, setDone] = useState(''), [error, setError] = useState('')
  if (pref === undefined) return null
  const l = lead ?? pref?.leadDays, o = on ?? pref?.remindOn ?? '', m = muted ?? pref?.muted ?? false
  return (
    <section className="la-card" aria-label="Reminder">
      <h2>Reminder</h2>
      <p className="la-note">Shown in the Steward’s Office when you open Atlas. Atlas cannot notify you while it is closed. The reminder date is yours; the actual date stays on the record.</p>
      <div className="la-grid"><Num label="Remind me this many days before" min={0} max={730} value={l} onChange={setLead} hint={'Default ' + (defaultLead[table] ?? 30) + ' days.'} /><When exact label="Or remind me on" value={o} onChange={setOn} /></div>
      <Flag label="Mute in Needs attention" value={m} onChange={setMuted} />
      <Problem error={error} />
      {done && <p role="status" className="la-saved">{done}</p>}
      <button type="button" onClick={async () => { setError(''); try { await setReminder(db, table, id, { leadDays: l ?? null, remindOn: o, muted: m }); setDone('Reminder saved') } catch (e) { setError(message(e)) } }}>Save reminder</button>
    </section>
  )
}
