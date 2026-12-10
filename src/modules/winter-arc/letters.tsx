import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LockKeyhole, Mail, MailOpen, PenLine, Plus } from 'lucide-react'
import { Dialog } from './forms'
import {
  distance,
  formatDay,
  newId,
  schemas,
  shift,
  stampRow,
  type Row,
} from './model'
import { letterStage } from './personal-data'
import { pictureKey } from '../../core/attachment-record'
import { processPhoto } from '../../core/attachments'
import { Photo, useAction, type PersonalProps } from './personal-ui'
import { PageHead } from './screens'

type Letter = Row<'letters'>
const stages = ['Drafts', 'Sealed', 'Ready to open', 'Opened'] as const
const attachmentId = (id: string) => pictureKey('letter', id)
const countdown = (today: string, opening: string) => {
  const days = distance(today, opening)
  return 'Opens in ' + days + (days === 1 ? ' day' : ' days')
}

export function Letters(props: PersonalProps) {
  const { db, data, today, saved } = props
  const [params] = useSearchParams()
  const [stage, setStage] = useState<(typeof stages)[number]>(
    params.has('ready') ? 'Ready to open' : 'Drafts',
  )
  const [draft, setDraft] = useState<Letter | 'new'>()
  const [selected, select] = useState<string>()
  const [animation, animate] = useState<'closing' | 'opening'>()
  const action = useAction()
  const reading = data.letters.find((r) => r.id === selected)
  const rows = [...data.letters].sort((a, b) =>
    a.opening.localeCompare(b.opening),
  )
  async function change(
    row: Letter,
    transform: (latest: Letter) => Letter | undefined,
  ) {
    await db.transaction('rw', db.tables, async () => {
      const latest = await db.rows('letters').get(row.id)
      if (!latest || latest.updated !== row.updated)
        throw Error('This letter changed in another tab.')
      const next = transform(latest)
      if (next)
        await db
          .rows('letters')
          .put(
            schemas.letters.parse({
              ...next,
              ...stampRow(row.id, row.created),
            }),
          )
      else {
        await db.rows('letters').delete(row.id)
        await db.pictures.delete(attachmentId(row.id))
      }
    })
  }
  return (
    <>
      <PageHead
        eyebrow="Personal space"
        title="Time Capsule"
        description="Write a letter today. Give it an opening date of its own."
        action={
          <button className="primary" onClick={() => setDraft('new')}>
            <Plus size={17} /> Write a letter
          </button>
        }
      />
      <p className="letter-privacy">
        <LockKeyhole size={18} /> Sealing hides the letter in Winter Arc. Its
        contents are readable in browser storage and backups, and the opening
        date follows your device clock.
      </p>
      <div className="actions envelope-tabs" aria-label="Letter views">
        {stages.map((value) => (
          <button
            key={value}
            className={stage === value ? 'primary' : 'secondary'}
            aria-pressed={stage === value}
            onClick={() => setStage(value)}
          >
            {value} ·{' '}
            {rows.filter((row) => letterStage(row, today) === value).length}
          </button>
        ))}
      </div>
      <div className="envelopes">
        {rows
          .filter((row) => letterStage(row, today) === stage)
          .map((row) => (
            <button
              key={row.id}
              className={'envelope envelope-' + row.color.toLowerCase()}
              onClick={() =>
                stage === 'Drafts' ? setDraft(row) : select(row.id)
              }
            >
              <span className="envelope-flap" />
              <span className="wax">
                {stage === 'Drafts' ? (
                  <PenLine size={20} />
                ) : stage === 'Opened' ? (
                  <MailOpen size={20} />
                ) : (
                  <Mail size={20} />
                )}
              </span>
              <strong>{row.title}</strong>
              <small>
                {row.occasion || formatDay(row.opening, { dateStyle: 'long' })}
              </small>
              {stage === 'Sealed' && (
                <small>{countdown(today, row.opening)}</small>
              )}
            </button>
          ))}
      </div>
      {!rows.some((row) => letterStage(row, today) === stage) && (
        <section className="panel personal-empty">
          <Mail size={30} />
          <h2>
            {stage === 'Drafts'
              ? 'A blank page for your future self'
              : 'No letters in this view'}
          </h2>
          <p>
            {stage === 'Drafts'
              ? 'Give yourself something to open on a day that matters.'
              : 'Choose another view to see your letters.'}
          </p>
        </section>
      )}
      {animation === 'closing' && (
        <AnimatedEnvelope phase="closing" done={() => animate(undefined)} />
      )}
      {draft && (
        <LetterEditor
          {...props}
          initial={draft === 'new' ? undefined : draft}
          close={() => setDraft(undefined)}
          onSave={(seal) => {
            setDraft(undefined)
            setStage(seal ? 'Sealed' : 'Drafts')
            if (seal) animate('closing')
          }}
        />
      )}
      {reading && (
        <Dialog
          title={reading.title}
          close={() => {
            select(undefined)
            animate(undefined)
          }}
        >
          {animation === 'opening' && (
            <AnimatedEnvelope phase="opening" done={() => animate(undefined)} />
          )}
          <div className="form">
            <p className="hint">
              Written {new Date(reading.created).toLocaleDateString()} · Opening
              date {formatDay(reading.opening, { dateStyle: 'long' })}
            </p>
            {reading.occasion && <p>{reading.occasion}</p>}
            {letterStage(reading, today) === 'Ready to open' && (
              <button
                className="primary"
                disabled={action.busy}
                onClick={() =>
                  void action.run(async () => {
                    await change(reading, (latest) => {
                      if (letterStage(latest, today) !== 'Ready to open')
                        throw Error('This letter is not ready to open.')
                      return { ...latest, opened: new Date().toISOString() }
                    })
                    animate('opening')
                    setStage('Opened')
                    await saved('Letter opened')
                  })
                }
              >
                Open envelope
              </button>
            )}
            {letterStage(reading, today) === 'Sealed' && (
              <p>
                <LockKeyhole size={16} /> {countdown(today, reading.opening)}.
              </p>
            )}
            {reading.opened && animation !== 'opening' && (
              <>
                <div className="letter-paper">{reading.body}</div>
                {reading.attachment && (
                  <div className="letter-attachment">
                    <Photo
                      db={db}
                      id={attachmentId(reading.id)}
                      alt="Photograph enclosed with this letter"
                    />
                  </div>
                )}
                <form
                  className="form"
                  onSubmit={(e) => {
                    e.preventDefault()
                    const reflection = String(
                      new FormData(e.currentTarget).get('reflection'),
                    )
                    void action.run(async () => {
                      await change(reading, (latest) => ({
                        ...latest,
                        reflection,
                      }))
                      await saved('Reflection saved')
                    })
                  }}
                >
                  <label>
                    Your reflection
                    <textarea
                      name="reflection"
                      maxLength={20000}
                      rows={5}
                      defaultValue={reading.reflection}
                    />
                  </label>
                  <button className="primary" disabled={action.busy}>
                    Save reflection
                  </button>
                </form>
              </>
            )}
            {action.error}
            <button
              className="danger"
              disabled={action.busy}
              onClick={() => {
                if (
                  !window.confirm(
                    'Permanently delete this letter and any reflection?',
                  )
                )
                  return
                void action.run(async () => {
                  await change(reading, () => undefined)
                  select(undefined)
                  await saved('Letter deleted')
                })
              }}
            >
              Delete letter
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}

function AnimatedEnvelope({
  phase,
  done,
}: {
  phase: 'closing' | 'opening'
  done: () => void
}) {
  return (
    <div
      className={'letter-animation ' + phase}
      aria-hidden="true"
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) done()
      }}
    >
      <span className="animated-sheet" />
      <span className="animated-fold" />
      <span className="animated-flap" />
    </div>
  )
}

function LetterEditor({
  db,
  arcId,
  today,
  initial,
  close,
  onSave,
  saved,
}: PersonalProps & {
  initial?: Letter
  close: () => void
  onSave: (seal: boolean) => void
}) {
  const nextYear = new Date(today + 'T12:00:00Z')
  nextYear.setUTCFullYear(nextYear.getUTCFullYear() + 1)
  const [opening, setOpening] = useState(
    initial?.opening ?? nextYear.toISOString().slice(0, 10),
  )
  const action = useAction()
  return (
    <Dialog
      title={initial ? 'Edit letter draft' : 'Write to your future self'}
      close={close}
    >
      <form
        className="form letter-editor"
        onSubmit={(e) => {
          e.preventDefault()
          const seal =
            (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') ===
            'seal'
          const f = new FormData(e.currentTarget)
          void action.run(async () => {
            if (seal && opening <= today)
              throw Error(
                'Choose an opening date after today to seal this letter.',
              )
            const id = initial?.id ?? newId()
            const file = f.get('photo')
            const picture =
              file instanceof File && file.size
                ? await processPhoto(file, attachmentId(id))
                : undefined
            const remove = f.has('remove') && !picture
            const letter = schemas.letters.parse({
              ...stampRow(id, initial?.created),
              arcId,
              title: f.get('title'),
              body: f.get('body'),
              occasion: f.get('occasion'),
              opening,
              color: f.get('color'),
              attachment: Boolean(picture || (initial?.attachment && !remove)),
              sealed: seal ? new Date().toISOString() : undefined,
            })
            await db.transaction('rw', db.tables, async () => {
              const latest = await db.rows('letters').get(id)
              if (latest?.sealed || latest?.updated !== initial?.updated)
                throw Error('This draft has changed. Reopen it before saving.')
              await db.rows('letters').put(letter)
              if (picture) await db.pictures.put(picture)
              else if (remove) await db.pictures.delete(attachmentId(id))
            })
            onSave(seal)
            await saved(seal ? 'Letter sealed' : 'Draft saved')
          })
        }}
      >
        <label>
          Title
          <input
            name="title"
            defaultValue={initial?.title}
            required
            maxLength={160}
          />
        </label>
        <div className="personal-fields">
          <label>
            Opens on
            <input
              type="date"
              min={initial ? undefined : shift(today, 1)}
              required
              value={opening}
              onChange={(e) => setOpening(e.target.value)}
            />
          </label>
          <label>
            Occasion
            <input
              name="occasion"
              list="occasions"
              defaultValue={initial?.occasion}
              maxLength={160}
            />
          </label>
          <datalist id="occasions">
            {[
              'First day at a new job',
              'First salary',
              'Graduation',
              'Birthday',
              'End of winter',
              'One year from today',
            ].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </datalist>
          <label>
            Envelope
            <select name="color" defaultValue={initial?.color || 'Amber'}>
              {['Amber', 'Mint', 'Glacier'].map((color) => (
                <option key={color}>{color}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Letter
          <textarea
            name="body"
            rows={11}
            required
            maxLength={20000}
            placeholder="Dear future me,"
            defaultValue={initial?.body}
          />
        </label>
        <label>
          Enclose a photograph
          <input name="photo" type="file" accept="image/*" />
        </label>
        {initial?.attachment && (
          <label className="check">
            <input name="remove" type="checkbox" /> Remove current attachment
          </label>
        )}
        {action.error}
        <div className="actions">
          <button className="secondary" value="draft" disabled={action.busy}>
            Save draft
          </button>
          <button className="primary" value="seal" disabled={action.busy}>
            <LockKeyhole size={16} /> Seal letter
          </button>
          {initial && (
            <button
              className="danger"
              type="button"
              disabled={action.busy}
              onClick={() => {
                if (!window.confirm('Permanently delete this draft?')) return
                void action.run(async () => {
                  await db.transaction('rw', db.tables, async () => {
                    const latest = await db.rows('letters').get(initial.id)
                    if (latest?.sealed || latest?.updated !== initial.updated)
                      throw Error('This draft has changed.')
                    await db.rows('letters').delete(initial.id)
                    await db.pictures.delete(attachmentId(initial.id))
                  })
                  close()
                  await saved('Draft deleted')
                })
              }}
            >
              Delete draft
            </button>
          )}
        </div>
      </form>
    </Dialog>
  )
}
