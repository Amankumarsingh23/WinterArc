import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { stampRow } from '../../core/identity'
import type { WinterDB } from '../../core/database'
import { SubmitForm } from './Forms'
import { previewYoutube, type Preview } from './smart-import'
import { saveYoutubeBatch, statuses, type Title } from './repository'

export default function SmartImport({
  db,
  edit,
  done,
}: {
  db: WinterDB
  edit: (value: Partial<Title>) => void
  done: (id: string) => void
}) {
  const [text, setText] = useState('')
  const [previews, setPreviews] = useState<Preview[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const request = useRef(0)

  async function fetchDetails() {
    const lines = text.trim().split(/\s+/).filter(Boolean)
    if (lines.length > 20) {
      setError('Paste up to 20 links at a time.')
      return
    }
    const current = ++request.current
    setBusy(true)
    setPreviews([])
    setError('')
    try {
      const rows = await previewYoutube(db, lines)
      if (current === request.current) setPreviews(rows)
    } catch {
      if (current === request.current)
        setError('Could not check this workspace. Try again.')
    } finally {
      if (current === request.current) setBusy(false)
    }
  }

  return (
    <section className="cin-smart">
      <h3>Paste link</h3>
      <label>
        YouTube links
        <textarea
          rows={3}
          value={text}
          onChange={(event) => {
            ++request.current
            setText(event.target.value)
            setPreviews([])
            setError('')
            setBusy(false)
          }}
          placeholder="https://youtu.be/?"
          disabled={busy}
        />
      </label>
      <p>
        Fetch sends the video links to YouTube. Review the details before
        saving.
      </p>
      <button
        className="cin-primary"
        type="button"
        onClick={() => void fetchDetails()}
        disabled={busy || !text.trim()}
      >
        {busy ? 'Fetching details?' : 'Fetch details'}
      </button>
      {error && <p role="alert">{error}</p>}
      {!!previews.length && (
        <div aria-label="Import preview">
          <h4>Import preview</h4>
          <ul>
            {previews.map((item, index) => (
              <li key={index}>
                <span>{item.input}</span> <span>{item.notice}</span>
                {item.duplicate && (
                  <Link
                    to={
                      '/atlas/cinema/title/' +
                      encodeURIComponent(item.duplicate.id)
                    }
                  >
                    Open {item.duplicate.title}
                  </Link>
                )}
              </li>
            ))}
          </ul>
          {previews.length === 1 && previews[0].draft ? (
            <button type="button" onClick={() => edit(previews[0].draft!)}>
              Review in title editor
            </button>
          ) : (
            previews.some((item) => item.draft) && (
              <SubmitForm
                label="Save selected titles"
                save={async (form) => {
                  const rows = previews.flatMap(({ draft }, i): Title[] => {
                    if (!draft || !form.has('include-' + i)) return []
                    const field = (key: string) =>
                      String(form.get(key + '-' + i) ?? '').trim()
                    if (!field('title'))
                      throw Error('Enter a title for each selected video.')
                    return [
                      {
                        ...stampRow(),
                        type: 'YouTube Video',
                        title: field('title'),
                        creator: field('creator') || undefined,
                        reference: field('reference'),
                        status: field('status') as Title['status'],
                        image: form.has('remove-' + i)
                          ? undefined
                          : draft.image,
                      },
                    ]
                  })
                  await saveYoutubeBatch(db, rows)
                  done(rows[0].id)
                }}
              >
                {previews.map(
                  ({ draft, id }, i) =>
                    draft && (
                      <fieldset key={id}>
                        <legend>Video {i + 1}</legend>
                        <label className="cin-check">
                          <input
                            type="checkbox"
                            name={'include-' + i}
                            defaultChecked={!!draft.title}
                          />
                          Include video {i + 1}
                        </label>
                        {draft.image && (
                          <img
                            className="cin-import-thumb"
                            src={draft.image}
                            alt=""
                          />
                        )}
                        {draft.image && (
                          <label className="cin-check">
                            <input type="checkbox" name={'remove-' + i} />
                            Remove thumbnail
                          </label>
                        )}
                        <label>
                          Title
                          <input
                            name={'title-' + i}
                            defaultValue={draft.title}
                          />
                        </label>
                        <label>
                          Channel or creator
                          <input
                            name={'creator-' + i}
                            defaultValue={draft.creator}
                          />
                        </label>
                        <label>
                          Reference URL
                          <input
                            name={'reference-' + i}
                            defaultValue={draft.reference}
                          />
                        </label>
                        <label>
                          Status
                          <select name={'status-' + i} defaultValue="Watchlist">
                            {statuses.map((value) => (
                              <option key={value}>{value}</option>
                            ))}
                          </select>
                        </label>
                        <button type="button" onClick={() => edit(draft)}>
                          Review video {i + 1} in title editor
                        </button>
                      </fieldset>
                    ),
                )}
              </SubmitForm>
            )
          )}
        </div>
      )}
    </section>
  )
}
