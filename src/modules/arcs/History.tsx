import { DayLink } from '../../core/DayLink'
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Link,
  Route,
  Routes,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom'
import {
  arcOptions,
  Area,
  Choice,
  Form,
  Input,
  Pager,
  Picker,
  arcsRoot,
  lines,
  opt,
  selected,
  stamp,
  val,
  type World,
} from '../../core/practice-ui'
import { saveJournal } from './repository'

const path = arcsRoot + '/journal'
function Journal({ db, arcs }: World) {
  const [params, setParams] = useSearchParams()
  const arc = params.get('arc') ?? ''
  const [kind, setKind] = useState<'journal' | 'activities'>('journal')
  const [page, set] = useState(0)
  const rows = useLiveQuery(
    () =>
      db
        .rows(kind)
        .orderBy('date')
        .reverse()
        .filter((row) =>
          arc === 'lifetime' ? !row.arcId : !arc || row.arcId === arc,
        )
        .offset(page * 24)
        .limit(25)
        .toArray(),
    [db, arc, page, kind],
    [],
  )
  return (
    <>
      <h1>{arc && arc !== 'lifetime' ? 'Arc journal' : 'Lifetime journal'}</h1>
      <div className="pw-actions">
        <Link
          to={
            path +
            '/' +
            kind +
            '/new' +
            (arc && arc !== 'lifetime' ? '?arc=' + encodeURIComponent(arc) : '')
          }
        >
          {kind === 'journal' ? 'Write journal entry' : 'Log activity'}
        </Link>
        <button
          onClick={() => {
            setKind(kind === 'journal' ? 'activities' : 'journal')
            set(0)
          }}
        >
          {kind === 'journal' ? 'View activities' : 'View journal'}
        </button>
      </div>
      <label>
        Association
        <select
          value={arc}
          onChange={(e) => {
            setParams(e.target.value ? { arc: e.target.value } : {})
            set(0)
          }}
        >
          <option value="">All records</option>
          <option value="lifetime">Outside arcs</option>
          {arcs.map((row) => (
            <option key={row.id} value={row.id}>
              {row.name}
            </option>
          ))}
        </select>
      </label>
      <ul className="pw-list">
        {rows.slice(0, 24).map((row) => (
          <li key={row.id}>
            <Link to={path + '/' + kind + '/' + encodeURIComponent(row.id)}>
              {row.date} ·{' '}
              {'title' in row ? row.title : row.moment || 'Journal entry'}
            </Link>
            <small>
              {arcs.find((arc) => arc.id === row.arcId)?.name ?? 'Lifetime'}
            </small>
          </li>
        ))}
      </ul>
      <Pager page={page} set={set} more={rows.length > 24} />
    </>
  )
}

function Entry({ db, today, arcs }: World) {
  const params = useParams()
  const [search] = useSearchParams()
  const navigate = useNavigate()
  const kind = params.kind === 'activities' ? 'activities' : 'journal'
  const id = params.id
  const row = useLiveQuery(
    () => (id && id !== 'new' ? db.rows(kind).get(id) : undefined),
    [db, kind, id],
  )
  if (id !== 'new' && !row) return <h1>Record unavailable</h1>
  return (
    <>
      <h1>{kind === 'activities' ? 'Activity record' : 'Journal entry'}</h1>
      {row && <p><DayLink date={row.date} /></p>}
      <Form
        key={id}
        action={async (f) => {
          const links = (
            ['books', 'media', 'memories', 'skills', 'problems'] as const
          ).flatMap((kind) => selected(f, kind).map((id) => ({ kind, id })))
          const common = {
            ...stamp(row),
            date: val(f, 'date'),
            arcId: opt(f, 'arc'),
            notes: opt(f, 'notes'),
            tags: lines(val(f, 'tags')),
            reflection: opt(f, 'reflection'),
            links,
          }
          if (kind === 'activities')
            await saveJournal(db, 'activities', {
              ...common,
              title: val(f, 'title'),
            })
          else
            await saveJournal(db, 'journal', {
              ...common,
              mood: val(f, 'mood') as
                'Bright' | 'Calm' | 'Neutral' | 'Low' | 'Heavy' | '',
              moment: opt(f, 'title'),
            })
          navigate(
            path +
              (common.arcId ? '?arc=' + encodeURIComponent(common.arcId) : ''),
          )
        }}
      >
        <Input
          name="date"
          label="Date"
          type="date"
          value={row?.date ?? today}
          required
        />
        <Choice
          name="arc"
          label="Arc"
          value={row?.arcId ?? search.get('arc') ?? ''}
          options={arcOptions(arcs)}
        />
        <Input
          name="title"
          label={kind === 'journal' ? 'Moment' : 'Activity title'}
          value={row && ('title' in row ? row.title : row.moment)}
          required={kind === 'activities'}
        />
        {kind === 'journal' && (
          <Choice
            name="mood"
            label="Mood"
            value={row && 'mood' in row ? row.mood : ''}
            options={[
              { id: '', label: 'Unspecified' },
              'Bright',
              'Calm',
              'Neutral',
              'Low',
              'Heavy',
            ]}
          />
        )}
        <Area name="notes" label="Private notes" value={row?.notes} />
        <Area name="reflection" label="Reflection" value={row?.reflection} />
        <Area
          name="tags"
          label="Tags, one per line"
          value={row?.tags?.join('\n')}
        />
        <details>
          <summary>Link existing records</summary>
          {(['books', 'media', 'memories', 'skills', 'problems'] as const).map(
            (table) => (
              <Picker
                key={table}
                db={db}
                table={table}
                name={table}
                label={
                  {
                    books: 'Books',
                    media: 'Film and television',
                    memories: 'Photographs',
                    skills: 'Concepts',
                    problems: 'Problems',
                  }[table]
                }
                initial={row?.links
                  ?.filter((link) => link.kind === table)
                  .map((link) => link.id)}
              />
            ),
          )}
        </details>
      </Form>
      {row && (
        <details>
          <summary>Remove this record</summary>
          <Form
            label="Confirm deletion"
            action={async () => {
              await db.rows(kind).delete(row.id)
              navigate(path)
            }}
          >
            <p>Delete this record from the journal.</p>
          </Form>
        </details>
      )}
    </>
  )
}
export default function History(props: World) {
  return (
    <Routes>
      <Route index element={<Journal {...props} />} />
      <Route path=":kind/:id" element={<Entry {...props} />} />
    </Routes>
  )
}
