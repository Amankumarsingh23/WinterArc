import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Picker } from '../../core/practice-ui'
import { videoCategories } from '../../core/youtube'
import { localPoster } from './poster'
import { stampRow } from '../../core/identity'
import type { Row, WinterDB } from '../../core/database'
import {
  isSeries,
  mediaTypes,
  saveScreening,
  saveTitle,
  statuses,
  type Screening,
  type Title,
} from './repository'

const string = (data: FormData, key: string) =>
  String(data.get(key) ?? '').trim() || undefined
const number = (data: FormData, key: string) => {
  const value = string(data, key)
  return value === undefined ? undefined : Number(value)
}
function input(
  label: string,
  name: string,
  value?: string | number,
  type = 'text',
  required = false,
) {
  return (
    <label key={name}>
      {label}
      <input
        name={name}
        type={type}
        defaultValue={value}
        required={required}
        step={type === 'number' ? 'any' : undefined}
      />
    </label>
  )
}
function textArea(label: string, name: string, value?: string) {
  return (
    <label key={name}>
      {label}
      <textarea name={name} defaultValue={value} />
    </label>
  )
}
export function SubmitForm({
  children,
  save,
  label,
}: {
  children: ReactNode
  save: (data: FormData) => Promise<void>
  label: string
}) {
  const lock = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError('')
    try {
      await save(new FormData(event.currentTarget))
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save.')
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return (
    <form className="cin-form" onSubmit={submit}>
      {children}
      {error && <p role="alert">{error}</p>}
      <button className="cin-primary" disabled={busy}>
        {busy ? 'Saving…' : label}
      </button>
    </form>
  )
}
export function TitleForm({
  db,
  row: existing,
  prefill,
  today,
  done,
}: {
  db: WinterDB
  row?: Title
  prefill?: Partial<Title>
  today: string
  done: (id: string) => void
}) {
  const row = existing ?? prefill
  const [type, setType] = useState<Title['type']>(row?.type ?? 'Movie')
  return (
    <SubmitForm
      label="Save title"
      save={async (data) => {
        const upload = data.get('poster')
        const status = string(data, 'status') as Title['status']
        const totals = string(data, 'seasonTotals')
          ?.split(',')
          .map((token) => token.trim().split(':'))
        const next: Title = {
          ...row,
          ...stampRow(row?.id, row?.created),
          title: string(data, 'title')!,
          type,
          status,
          image: data.has('removePoster')
            ? undefined
            : upload instanceof File && upload.size
              ? await localPoster(upload)
              : row?.image,
          completed:
            status === 'Completed'
              ? (string(data, 'completed') ?? today)
              : string(data, 'completed'),
          seasonTotals: totals?.length
            ? Object.fromEntries(
                totals.map(([key, value]) => [key, Number(value)]),
              )
            : undefined,
          year: number(data, 'year'),
          runtime: number(data, 'runtime'),
          rating: number(data, 'rating'),
          total: number(data, 'total'),
          season: number(data, 'season'),
          seasons: number(data, 'seasons'),
          episode: number(data, 'episode'),
          priority: number(data, 'priority'),
          favorite: data.has('favorite'),
          spoilers: data.has('spoilers'),
          genre: string(data, 'genre'),
          language: string(data, 'language'),
          country: string(data, 'country'),
          creator: string(data, 'creator'),
          ...(type === 'YouTube Video'
            ? {
                videoCategory: string(
                  data,
                  'videoCategory',
                ) as Title['videoCategory'],
                resumeSeconds: number(data, 'resumeSeconds'),
                videoDurationSeconds: number(data, 'videoDurationSeconds'),
                videoReleaseDate: string(data, 'videoReleaseDate'),
                takeaways: string(data, 'takeaways'),
                conceptIds: data.getAll('conceptIds').map(String),
                expeditionIds: data.getAll('expeditionIds').map(String),
              }
            : existing?.type === 'YouTube Video'
              ? {
                  videoCategory: undefined,
                  resumeSeconds: undefined,
                  takeaways: undefined,
                  videoDurationSeconds: undefined,
                  videoReleaseDate: undefined,
                  conceptIds: undefined,
                  expeditionIds: undefined,
                }
              : {}),
          reference: string(data, 'reference'),
          tags: string(data, 'tags')
            ?.split(',')
            .map((tag) => tag.trim())
            .filter(Boolean),
          review: string(data, 'review'),
          reflection: string(data, 'reflection'),
          characters: string(data, 'characters'),
          scenes: string(data, 'scenes'),
          quote: string(data, 'quote'),
        }
        await saveTitle(db, next)
        done(next.id)
      }}
    >
      {input('Title', 'title', row?.title, 'text', true)}
      <div className="cin-fields">
        <label>
          Media type
          <select
            value={type}
            onChange={(event) => setType(event.target.value as Title['type'])}
          >
            {mediaTypes.map((type) => (
              <option key={type}>{type}</option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select name="status" defaultValue={row?.status ?? 'Watchlist'}>
            {statuses.map((status) => (
              <option value={status} key={status}>
                {status === 'Watchlist' ? 'Want to watch' : status}
              </option>
            ))}
          </select>
        </label>
        {input('Release year', 'year', row?.year, 'number')}
        {input('Runtime in minutes', 'runtime', row?.runtime, 'number')}
        {input('Genre', 'genre', row?.genre)}
        {input('Language', 'language', row?.language)}
        {input('Country', 'country', row?.country)}
        {input('Director or creator', 'creator', row?.creator)}
        {input('Personal rating (0–10)', 'rating', row?.rating, 'number')}
        <label>
          Watchlist priority
          <select name="priority" defaultValue={row?.priority ?? 0}>
            <option value="0">None</option>
            <option value="1">Low</option>
            <option value="2">Medium</option>
            <option value="3">High</option>
          </select>
        </label>
        {input('Completion date', 'completed', row?.completed, 'date')}
        {input('Reference URL', 'reference', row?.reference, 'url')}
      </div>
      {type === 'YouTube Video' && (
        <fieldset>
          <legend>YouTube tracking</legend>
          <label>
            Video category
            <select
              name="videoCategory"
              defaultValue={row?.videoCategory ?? ''}
            >
              <option value="">Uncategorized</option>
              {videoCategories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
          </label>
          {input(
            'Resume position in seconds',
            'resumeSeconds',
            row?.resumeSeconds,
            'number',
          )}
          {input(
            'Video duration in seconds',
            'videoDurationSeconds',
            row?.videoDurationSeconds,
            'number',
          )}
          {input(
            'Video release date',
            'videoReleaseDate',
            row?.videoReleaseDate,
            'date',
          )}
          {textArea('Key takeaways', 'takeaways', row?.takeaways)}
          <Picker
            db={db}
            table="skills"
            name="conceptIds"
            label="Related concepts"
            initial={row?.conceptIds}
          />
          <Picker
            db={db}
            table="expeditions"
            name="expeditionIds"
            label="Related expeditions"
            initial={row?.expeditionIds}
          />
        </fieldset>
      )}
      {isSeries({ type } as Title) && (
        <fieldset>
          <legend>Series progress</legend>
          <div className="cin-fields">
            {input('Number of seasons', 'seasons', row?.seasons, 'number')}
            {input('Total episodes', 'total', row?.total, 'number')}
            {input('Current season', 'season', row?.season, 'number')}
            {input('Current episode', 'episode', row?.episode, 'number')}
            {input(
              'Season totals (season:episodes)',
              'seasonTotals',
              Object.entries(row?.seasonTotals ?? {})
                .map(([key, value]) => key + ':' + value)
                .join(', '),
            )}
          </div>
        </fieldset>
      )}
      {input('Tags (comma separated)', 'tags', row?.tags?.join(', '))}
      <label>
        Poster
        <input name="poster" type="file" accept="image/*" />
      </label>
      {row?.image && (
        <img
          className="cin-import-thumb"
          src={row.image}
          alt="Poster preview"
        />
      )}
      {row?.image && (
        <label className="cin-check">
          <input type="checkbox" name="removePoster" />
          Remove poster
        </label>
      )}
      <label className="cin-check">
        <input type="checkbox" name="favorite" defaultChecked={row?.favorite} />
        Favourite
      </label>
      {textArea('Short review', 'review', row?.review)}
      {textArea('Personal reflection', 'reflection', row?.reflection)}
      {textArea('Favourite characters', 'characters', row?.characters)}
      {textArea('Memorable scenes', 'scenes', row?.scenes)}
      {textArea('Quotation or observation', 'quote', row?.quote)}
      <label className="cin-check">
        <input type="checkbox" name="spoilers" defaultChecked={row?.spoilers} />
        Contains spoilers
      </label>
    </SubmitForm>
  )
}

export function ScreeningForm({
  db,
  row,
  titles,
  titleId,
  arcs,
  active,
  today,
  done,
}: {
  db: WinterDB
  row?: Screening
  titles: Title[]
  titleId?: string
  arcs: Row<'arcs'>[]
  active?: string
  today: string
  done: () => void
}) {
  const [selected, select] = useState(
    row?.mediaId ??
      titleId ??
      titles.find((title) => title.status === 'Watching')?.id ??
      titles[0]?.id ??
      '',
  )
  const title = titles.find((title) => title.id === selected)
  return (
    <SubmitForm
      label="Save screening"
      save={async (data) => {
        const episodeIds = string(data, 'episodeIds')
          ?.split(',')
          .map((value) => Number(value.trim()))
        await saveScreening(db, {
          ...row,
          ...stampRow(row?.id, row?.created),
          mediaId: selected,
          date: string(data, 'date')!,
          arcId: string(data, 'arc'),
          minutes: number(data, 'minutes'),
          episodes: number(data, 'episodes'),
          season: number(data, 'season'),
          episodeIds: episodeIds?.length ? [...new Set(episodeIds)] : undefined,
          outcome: string(data, 'outcome') as Screening['outcome'],
          rewatch: data.has('rewatch'),
          notes: string(data, 'notes'),
          spoilers: data.has('spoilers'),
        })
        done()
      }}
    >
      <label>
        Title
        <select
          required
          value={selected}
          onChange={(event) => select(event.target.value)}
        >
          <option value="">Choose a title</option>
          {titles.map((item) => (
            <option value={item.id} key={item.id}>
              {item.title}
              {item.year ? ' (' + item.year + ')' : ''}
            </option>
          ))}
        </select>
      </label>
      <div className="cin-fields">
        {input('Screening date', 'date', row?.date ?? today, 'date', true)}
        {input('Minutes watched', 'minutes', row?.minutes, 'number')}
        <label>
          Arc
          <select
            name="arc"
            defaultValue={row ? (row.arcId ?? '') : (active ?? '')}
          >
            <option value="">Outside an arc</option>
            {arcs.map((arc) => (
              <option value={arc.id} key={arc.id}>
                {arc.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Viewing outcome
          <select name="outcome" defaultValue={row?.outcome ?? 'watched'}>
            <option value="watched">Watched</option>
            <option value="partial">Partial viewing</option>
            {title && isSeries(title) && (
              <option value="season">Completed season</option>
            )}
            <option value="completed">Completed viewing cycle</option>
          </select>
        </label>
        {title && (isSeries(title) || row?.episodes !== undefined) && (
          <>
            {input('Season', 'season', row?.season, 'number')}
            {input('Episode count', 'episodes', row?.episodes, 'number')}
            {input(
              'Episode numbers (comma separated)',
              'episodeIds',
              row?.episodeIds?.join(', '),
            )}
          </>
        )}
      </div>
      <label className="cin-check">
        <input type="checkbox" name="rewatch" defaultChecked={row?.rewatch} />
        Rewatch
      </label>
      {textArea('Screening notes', 'notes', row?.notes)}
      <label className="cin-check">
        <input type="checkbox" name="spoilers" defaultChecked={row?.spoilers} />
        Contains spoilers
      </label>
    </SubmitForm>
  )
}
