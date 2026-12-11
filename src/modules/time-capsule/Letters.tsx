import { useRef, useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { exportOpeningDate } from './calendar'
import { delivery } from '../../core/envelope'
import { stationery } from '../../core/capsule-schema'
import { newId, stampRow } from '../../core/identity'
import { Photo } from '../winter-arc/personal-ui'
import { processPhoto } from '../../core/attachments'
import {
  archive,
  attachmentId,
  changeLetter,
  dueShelf,
  pageSize,
  replyDraft,
  saveDraft,
  todayIn,
  type Filter,
  type Letter,
} from './repository'
import {
  Area,
  Choice,
  Envelopes,
  Form,
  Input,
  letterUrl,
  lines,
  optional,
  root,
  val,
  type Context,
} from './ui'

export function Archive({ db, today }: Context) {
  const [params, setParams] = useSearchParams()
  const [page, setPage] = useState(0)
  const [compact, showCompact] = useState(false)
  const ready = params.has('ready')
  const [filter, set] = useState<Filter>({})
  const rows = useLiveQuery(
    () =>
      ready ? dueShelf(db, today, false, page) : archive(db, filter, page),
    [db, filter, page, ready, today],
    [],
  )
  const arcs = useLiveQuery(
    () => db.rows('arcs').orderBy('start').reverse().toArray(),
    [db],
    [],
  )
  return (
    <>
      <h1>{ready ? 'Letters ready to open' : 'Correspondence Archive'}</h1>
      {ready ? (
        <p>
          <button
            onClick={() => {
              setPage(0)
              setParams({})
            }}
          >
            Browse full archive
          </button>
        </p>
      ) : (
        <div className="tc-grid">
          {(
            [
              ['search', 'Search correspondence'],
              ['written', 'Year written'],
              ['intended', 'Intended delivery year'],
              ['opened', 'Actual opening year'],
              ['tag', 'Tag'],
            ] as const
          ).map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                value={filter[key] ?? ''}
                onChange={(event) => {
                  set({ ...filter, [key]: event.target.value })
                  setPage(0)
                }}
              />
            </label>
          ))}
          {(
            [
              ['type', 'Letter type', ['Future self', 'Open When', 'Reply']],
              ['state', 'State', ['Drafts', 'Sealed', 'Opened', 'Archived']],
            ] as const
          ).map(([key, label, options]) => (
            <label key={key}>
              {label}
              <select
                value={filter[key] ?? ''}
                onChange={(e) => {
                  set({ ...filter, [key]: e.target.value })
                  setPage(0)
                }}
              >
                <option value="">All</option>
                {options.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
          ))}
          <label>
            Arc
            <select
              value={filter.arc ?? ''}
              onChange={(e) => {
                set({ ...filter, arc: e.target.value })
                setPage(0)
              }}
            >
              <option value="">All arcs</option>
              <option value="lifetime">Lifetime</option>
              {arcs.map((row) => (
                <option value={row.id} key={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <div className="tc-actions">
        <button aria-pressed={compact} onClick={() => showCompact(!compact)}>
          {compact ? 'Show envelopes' : 'Use compact list'}
        </button>
        <Link to={root + '/print'}>Print selected opened letters</Link>
      </div>
      {rows.length ? (
        <Envelopes
          rows={rows.slice(0, pageSize)}
          today={today}
          compact={compact}
        />
      ) : (
        <p>No letters in this view.</p>
      )}
      {
        <div className="tc-actions">
          <button disabled={!page} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span>Page {page + 1}</span>
          <button
            disabled={rows.length <= pageSize}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </div>
      }
    </>
  )
}

function draftFrom(form: FormData, original: Letter): Letter {
  return {
    ...original,
    title: val(form, 'title'),
    body: val(form, 'body'),
    occasion: val(form, 'occasion'),
    recipient: optional(form, 'recipient'),
    opening: optional(form, 'opening'),
    condition: optional(form, 'condition'),
    tags: [...new Set(lines(val(form, 'tags')))],
    stationery: val(form, 'stationery') as Letter['stationery'],
    color: val(form, 'color') as Letter['color'],
    arcId: optional(form, 'arc'),
  }
}

function Editor({ db, today, initial }: Context & { initial?: Letter }) {
  const navigate = useNavigate()
  const [base] = useState<Letter>(
    () =>
      initial ?? {
        ...stampRow(),
        title: '',
        body: '',
        occasion: '',
        color: 'Amber',
        stationery: 'Parchment',
        attachment: false,
      },
  )
  const latest = useRef(initial)
  const queue = useRef(Promise.resolve())
  const busy = useRef(false)
  const [status, setStatus] = useState('')
  const [sealing, setSealing] = useState(false)
  const [saving, setSaving] = useState(false)
  const arcs = useLiveQuery(
    () => db.rows('arcs').orderBy('start').reverse().toArray(),
    [db],
    [],
  )
  function persist(data: FormData, final = false, seal = false) {
    const content = draftFrom(data, base)
    queue.current = queue.current
      .then(async () => {
        const hasText =
          content.title ||
          content.body ||
          content.opening ||
          content.condition ||
          content.recipient ||
          content.occasion ||
          content.tags?.length
        if (!final && !latest.current && !hasText) return
        const file = data.get('photo')
        const photo =
          final && file instanceof File && file.size
            ? await processPhoto(file, attachmentId(content.id))
            : undefined
        const row = await saveDraft(
          db,
          content,
          latest.current?.updated,
          photo,
          final && data.has('remove'),
          seal ? today : undefined,
        )
        latest.current = row
        setStatus(seal ? 'Letter sealed' : 'Draft saved locally')
        if (final) navigate(letterUrl(row.id), { replace: !initial })
      })
      .catch((error) => {
        setStatus(
          error instanceof Error ? error.message : 'Draft could not be saved',
        )
      })
    return queue.current
  }

  function changed(event: FormEvent<HTMLFormElement>) {
    if (
      busy.current ||
      (event.target instanceof HTMLInputElement &&
        ['file', 'checkbox'].includes(event.target.type))
    )
      return
    void persist(new FormData(event.currentTarget))
  }

  return (
    <>
      <h1>{initial ? 'Letter draft' : 'Write a letter'}</h1>
      <form
        className={
          'tc-form tc-writing tc-paper tc-' +
          (base.stationery ?? 'Parchment').toLowerCase()
        }
        onChange={changed}
        onSubmit={async (event) => {
          event.preventDefault()
          if (busy.current) return
          busy.current = true
          setSaving(true)
          const submitted = new FormData(event.currentTarget)
          const seal =
            (event.nativeEvent as SubmitEvent).submitter?.getAttribute(
              'value',
            ) === 'seal'
          await persist(submitted, true, seal)
          busy.current = false
          setSaving(false)
        }}
      >
        <Input name="title" label="Title" value={base.title} />
        <div className="tc-grid">
          <Input name="recipient" label="To" value={base.recipient} />
          <Input
            name="opening"
            label="Intended opening date"
            type="date"
            value={base.opening}
          />
          <Input name="condition" label="Open when" value={base.condition} />
          <Input name="occasion" label="Occasion" value={base.occasion} />
        </div>
        <Area name="body" label="Letter" rows={12} value={base.body} />
        <div className="tc-grid">
          <Choice
            name="arc"
            label="Arc"
            key={arcs.length}
            value={base.arcId ?? ''}
            options={[
              { id: '', title: 'Lifetime · no arc' },
              ...arcs.map((row) => ({ id: row.id, title: row.name })),
            ]}
          />
          <Choice
            name="color"
            label="Envelope"
            value={base.color}
            options={['Amber', 'Mint', 'Glacier']}
          />
          <Choice
            name="stationery"
            label="Stationery"
            value={base.stationery ?? 'Parchment'}
            options={stationery}
          />
        </div>
        <Area
          name="tags"
          label="Tags, one per line"
          value={base.tags?.join('\n')}
        />
        <label>
          Enclose a photograph
          <input name="photo" type="file" accept="image/*" />
        </label>
        <small>
          Use Save draft or Seal letter to store a selected photograph.
        </small>
        {base.attachment && (
          <label className="tc-check">
            <input type="checkbox" name="remove" /> Remove enclosed photograph
          </label>
        )}
        <div className="tc-actions">
          <button disabled={saving}>Save draft</button>
          {!sealing ? (
            <button type="button" onClick={() => setSealing(true)}>
              Prepare to seal
            </button>
          ) : (
            <>
              <p>
                Sealing preserves this writing until you choose to open the
                envelope. Browser storage and private backups still contain
                readable contents.
              </p>
              <button value="seal" disabled={saving}>
                Seal letter
              </button>
              <button type="button" onClick={() => setSealing(false)}>
                Keep as draft
              </button>
            </>
          )}
        </div>
        <p role="status">{status}</p>
      </form>
    </>
  )
}

export function LetterView({ db, today, timeZone }: Context) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const meta = useLiveQuery(
    () => (id && id !== 'new' ? db.envelopes.get(id) : undefined),
    [db, id],
  )
  const letter = useLiveQuery(
    () => (id && id !== 'new' ? db.rows('letters').get(id) : undefined),
    [db, id],
  )
  const conversation = useLiveQuery(
    async () => {
      if (!meta) return []
      const origin = meta.conversation ?? meta.id
      const [original, replies] = await Promise.all([
        db.envelopes.get(origin),
        db.envelopes.where('conversation').equals(origin).limit(48).toArray(),
      ])
      return [...(original ? [original] : []), ...replies].sort((a, b) =>
        a.created.localeCompare(b.created),
      )
    },
    [db, meta],
    [],
  )
  if (id === 'new') return <Editor db={db} today={today} key="new" />
  if (!letter || !meta)
    return (
      <>
        <h1>Letter</h1>
        <Link to={root + '/archive'}>Return to correspondence</Link>
      </>
    )
  if (!letter.sealed)
    return <Editor db={db} today={today} key={letter.id} initial={letter} />
  const readiness = delivery(letter, today)
  const opened = readiness === 'Opened'
  return (
    <>
      <h1>{letter.title}</h1>
      <p>
        Written <time>{todayIn(timeZone, new Date(letter.created))}</time>
        {letter.opening && (
          <>
            {' '}
            · Intended opening <time>{letter.opening}</time>
          </>
        )}
        {letter.opened && (
          <>
            {' '}
            · Opened <time>{todayInOpened(letter.opened, timeZone)}</time>
          </>
        )}
      </p>
      {letter.occasion && <p>{letter.occasion}</p>}
      {letter.opening && !opened && (
        <button onClick={() => exportOpeningDate(letter.opening!)}>
          Download opening date
        </button>
      )}
      {letter.condition && <p>Open when {letter.condition}</p>}
      {readiness === 'Sealed' && (
        <p>This envelope is scheduled to become ready on {letter.opening}.</p>
      )}
      {readiness === 'Ready to open' && (
        <Form
          label="Open envelope"
          action={(data) =>
            changeLetter(db, letter, 'open', {
              today,
              conditionConfirmed: data.has('condition'),
            })
          }
        >
          {letter.condition ? (
            <label className="tc-check">
              <input required type="checkbox" name="condition" /> I’m choosing
              to open this Open When letter now
            </label>
          ) : (
            <p>Open this envelope when you are ready to read it.</p>
          )}
        </Form>
      )}
      {opened && (
        <>
          <article
            className={
              'tc-paper tc-open tc-' +
              (letter.stationery ?? 'Parchment').toLowerCase()
            }
          >
            {letter.recipient && <p>To {letter.recipient}</p>}
            <p className="tc-body">{letter.body}</p>
          </article>
          {letter.attachment && <LetterPhoto db={db} id={letter.id} />}
          <Form
            key={letter.reflection ?? ''}
            label="Save reflection"
            action={(data) =>
              changeLetter(db, letter, 'reflect', {
                reflection: val(data, 'reflection'),
              })
            }
          >
            <Area
              name="reflection"
              label="Private reflection"
              value={letter.reflection}
            />
          </Form>
          <Form
            label="Reply to this letter"
            action={async () =>
              navigate(letterUrl((await replyDraft(db, letter, newId())).id))
            }
          >
            <p>Continue the conversation in a separate envelope.</p>
          </Form>
          <Link to={root + '/print?letter=' + encodeURIComponent(letter.id)}>
            Print opened letter
          </Link>
        </>
      )}
      {(conversation.length > 1 || letter.replyTo) && (
        <section>
          <h2>Conversations Across Time</h2>
          {letter.replyTo &&
            !conversation.some((row) => row.id === letter.replyTo) && (
              <p>The earlier letter is unavailable.</p>
            )}
          <Envelopes rows={conversation} today={today} compact />
        </section>
      )}
      <details open={params.has('manage')}>
        <summary>Manage envelope</summary>
        {!opened && (
          <Form
            label="Return sealed letter to drafts"
            action={() => changeLetter(db, letter, 'cancel')}
          >
            <p>
              This cancels the current seal and makes the draft editable again.
            </p>
            <label className="tc-check">
              <input required type="checkbox" /> Confirm cancellation
            </label>
          </Form>
        )}
        <Form
          label={letter.archived ? 'Restore from archive' : 'Archive letter'}
          action={() => changeLetter(db, letter, 'archive')}
        >
          <p>The letter and its original dates are kept.</p>
        </Form>
        <Form
          label="Delete permanently"
          action={async () => {
            await changeLetter(db, letter, 'delete')
            navigate(root + '/archive')
          }}
        >
          <label className="tc-check">
            <input required type="checkbox" /> Delete this letter and its
            enclosed photograph
          </label>
        </Form>
      </details>
    </>
  )
}

function todayInOpened(timestamp: string, timeZone?: string) {
  return new Date(timestamp).toLocaleString(undefined, { timeZone })
}

function LetterPhoto({ db, id }: { db: Context['db']; id: string }) {
  const [shown, show] = useState(false)
  return shown ? (
    <Photo
      db={db}
      id={attachmentId(id)}
      alt="Photograph enclosed in the opened letter"
    />
  ) : (
    <button onClick={() => show(true)}>Show enclosed photograph</button>
  )
}
