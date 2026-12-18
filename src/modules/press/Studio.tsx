import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Area,
  Check,
  Choice,
  Form,
  Input,
  opt,
  val,
  type World,
} from '../../core/practice-ui'
import {
  departmentIds,
  discardedWhenExcluded,
  formats,
  modes,
  themes,
  periodSchema,
} from '../../core/press-schema'
import { newId } from '../../core/identity'
import {
  collect,
  departmentTitles,
  explicitExcerpt,
  privateChoices,
  type Edition,
  type Report,
  type Source,
} from './reporting'
import {
  issuePath,
  pressRoot,
  previousPeriod,
  removeEdition,
  reportFor,
  saveEdition,
  reportCutoff,
  sectionsFor,
} from './repository'
import { PhotoThumb } from './images'

const departments: Record<string, Report['id']> = {
  journal: 'editorial',
  brainExcerpt: 'ideas',
  lifeExcerpt: 'life',
  commonplace: 'literary',
  openedLetter: 'letters',
  photo: 'photographs',
  prediction: 'letters',
  interview: 'letters',
  review: 'cinema',
  videoTakeaway: 'cinema',
  health: 'vitality',
}
function PrivatePicker({
  db,
  row,
  today,
  add,
}: World & { row: Edition; add: (row: Source) => void }) {
  const [kind, set] = useState('journal')
  const [page, turn] = useState(0)
  const [error, fail] = useState('')
  const choices = useLiveQuery(
    () =>
      privateChoices(
        db,
        row.period,
        kind,
        row.zone,
        page,
        row.reportedThrough ?? today,
      ),
    [db, row.period, row.zone, kind, page, row.reportedThrough, today],
    [],
  )
  return (
    <details>
      <summary>Select private excerpts or historical photographs</summary>
      <p>
        Selected excerpts become part of the issue. You can edit or remove your
        copy independently. Hidden photographs are available here for deliberate
        selection.
      </p>
      <label>
        Private source type
        <select
          value={kind}
          onChange={(e) => {
            set(e.target.value)
            turn(0)
          }}
        >
          {Object.keys(departments).map((value) => (
            <option key={value} value={value}>
              {
                {
                  journal: 'Journal excerpts',
                  brainExcerpt: 'Second Brain entries',
                  lifeExcerpt: 'Life stories, milestones and objects',
                  commonplace: 'Commonplace notes',
                  openedLetter: 'Opened correspondence',
                  photo: 'All photographs',
                  prediction: 'Reviewed predictions',
                  interview: 'Interview answers',
                  review: 'Cinema reviews',
                  videoTakeaway: 'YouTube video takeaways',
                  health: 'Weight observations',
                }[value]
              }
            </option>
          ))}
        </select>
      </label>
      <ul className="press-list">
        {choices.slice(0, 20).map((source) => (
          <li key={source.key}>
            {source.kind === 'photo' && <PhotoThumb db={db} id={source.id} />}
            <span>
              {source.title}
              {source.historical ? ' · Historical context' : ''}
            </span>
            {source.detail && <p>{source.detail.slice(0, 180)}</p>}
            <button
              type="button"
              onClick={async () => {
                fail('')
                try {
                  add(await explicitExcerpt(db, source))
                } catch (error) {
                  fail(
                    error instanceof Error
                      ? error.message
                      : 'Source unavailable',
                  )
                }
              }}
            >
              Select {source.title}
            </button>
          </li>
        ))}
      </ul>
      {!choices.length && <p>No eligible records.</p>}
      <div className="press-actions">
        <button type="button" disabled={!page} onClick={() => turn(page - 1)}>
          Previous sources
        </button>
        <button
          type="button"
          disabled={choices.length <= 20}
          onClick={() => turn(page + 1)}
        >
          Next sources
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </details>
  )
}
function SourcePicker({
  db,
  report,
  row,
  change,
  selectSheet,
}: World & {
  report: Report
  row: Edition
  change: (source: Source) => void
  selectSheet: (sources: Source[]) => void
}) {
  const [page, setPage] = useState(0)
  const [query, search] = useState('')
  const sources = report.sources.filter((source) =>
    source.title.toLowerCase().includes(query.toLowerCase()),
  )
  return (
    <details>
      <summary>
        Source selection · {report.title} ({sources.length})
      </summary>
      <label>
        Find source
        <input
          value={query}
          onChange={(e) => {
            search(e.target.value)
            setPage(0)
          }}
        />
      </label>
      {report.id === 'photographs' && (
        <button
          type="button"
          onClick={() =>
            selectSheet(
              report.sources.filter((source) => source.kind === 'photo'),
            )
          }
        >
          Select eligible photos for a contact sheet (up to 60)
        </button>
      )}
      <ul className="press-list">
        {sources.slice(page * 18, (page + 1) * 18).map((source) => (
          <li key={source.key}>
            {source.kind === 'photo' && <PhotoThumb db={db} id={source.id} />}
            <label className="pw-check">
              <input
                type="checkbox"
                checked={row.selections.includes(source.key)}
                onChange={() => change(source)}
              />
              {source.title}
            </label>
            {source.detail && <small>{source.detail}</small>}
          </li>
        ))}
      </ul>
      <div className="press-actions">
        <button
          type="button"
          disabled={page === 0}
          onClick={() => setPage(page - 1)}
        >
          Previous sources
        </button>
        <button
          type="button"
          disabled={sources.length <= (page + 1) * 18}
          onClick={() => setPage(page + 1)}
        >
          Next sources
        </button>
      </div>
    </details>
  )
}
export default function Studio(props: World & { row: Edition }) {
  const { db, arcs, row, today } = props
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const correcting = params.has('correct')
  const [config, configure] = useState({ ...row, reports: reportFor(row) })
  const [revision, setRevision] = useState(0)
  const [comparison, setComparison] = useState(
    config.comparison ? 'Custom' : 'Previous month',
  )
  const [format, setFormat] = useState(config.format)
  const [previewMode, setMode] = useState(config.mode)
  const available = new Map(
    [
      ...config.reports.flatMap((report) => report.sources),
      ...config.excerpts,
    ].map((source) => [source.key, source]),
  )
  const photos = config.photoOrder.flatMap((id) =>
    available.get('photo:' + id) ? [available.get('photo:' + id)!] : [],
  )
  const edit = (patch: Partial<Edition>) =>
    configure((old) => ({ ...old, ...patch }))
  function order<T>(rows: T[], index: number, shift: number) {
    const result = [...rows]
    const [item] = result.splice(index, 1)
    result.splice(index + shift, 0, item)
    return result
  }
  function add(source: Source) {
    configure((old) => ({
      ...old,
      selections: [...new Set([...old.selections, source.key])],
      excerpts: [
        ...old.excerpts.filter((item) => item.key !== source.key),
        source,
      ],
      photoOrder:
        source.kind === 'photo'
          ? [...new Set([...old.photoOrder, source.id])].slice(0, 60)
          : old.photoOrder,
    }))
  }
  function toggle(source: Source) {
    configure((old) => {
      const checked = old.selections.includes(source.key)
      const identities =
        source.kind === 'photo' ? [source.id] : (source.photoIds ?? [])
      return {
        ...old,
        selections: checked
          ? old.selections.filter((key) => key !== source.key)
          : [...old.selections, source.key],
        photoOrder: checked
          ? old.photoOrder.filter((id) => !identities.includes(id))
          : [...new Set([...old.photoOrder, ...identities])].slice(0, 60),
      }
    })
  }
  if (row.published && !correcting)
    return (
      <>
        <h1>Editorial Studio</h1>
        <p>This issue has a published snapshot.</p>
        <Link to={issuePath(row.id)}>Read published issue</Link>
      </>
    )
  return (
    <>
      <h1>Editorial Studio</h1>
      <p>
        {row.number} · {correcting ? 'Corrected revision' : 'Draft'} ·{' '}
        {row.period.from} to {row.period.to}
      </p>
      <div className="press-actions">
        <Link to={issuePath(row.id)}>Preview saved edition</Link>
        <Link to={pressRoot + '/archive'}>Publication archive</Link>
      </div>
      <Form
        key={revision}
        label="Save draft"
        action={async (f, submitter) => {
          const action = (submitter?.getAttribute('value') ?? 'save') as
            'save' | 'refresh' | 'publish' | 'correct'
          const period = periodSchema.parse({
            from: opt(f, 'from') ?? config.period.from,
            to: opt(f, 'to') ?? config.period.to,
            arcId: opt(f, 'arc'),
          })
          const compare =
            comparison === 'None'
              ? undefined
              : comparison === 'Custom'
                ? periodSchema.parse({
                    from: val(f, 'compareFrom'),
                    to: val(f, 'compareTo'),
                    arcId: period.arcId,
                  })
                : previousPeriod(period, comparison === 'A year ago' ? 1 : 0)
          const edited = Object.fromEntries(
            departmentIds.flatMap((id) =>
              f.has('edit-' + id) && String(f.get('edit-' + id)).trim()
                ? [[id, String(f.get('edit-' + id))]]
                : [],
            ),
          )
          const photosById = await db
            .rows('memories')
            .bulkGet(photos.map((source) => source.id))
          let next: Edition = {
            ...config,
            updated: row.updated,
            period,
            comparison: compare,
            format,
            mode: previewMode,
            theme: val(f, 'theme') as Edition['theme'],
            headline: val(f, 'headline'),
            subtitle: val(f, 'subtitle'),
            coverStory: val(f, 'coverStory'),
            cover: opt(f, 'cover'),
            back: val(f, 'back'),
            charts: f.has('charts'),
            omitZero: f.has('omitZero'),
            edits: edited,
            captions: Object.fromEntries(
              photos.map((source, index) => [
                source.key,
                val(f, 'caption-' + source.id) ||
                  photosById[index]?.caption ||
                  '',
              ]),
            ),
            excerpts: config.excerpts.map((source) =>
              f.has('excerpt-' + source.key)
                ? { ...source, detail: val(f, 'excerpt-' + source.key) }
                : source,
            ),
            articles: config.articles.map((article) => ({
              ...article,
              title: val(f, 'title-' + article.id),
              body: val(f, 'body-' + article.id),
              sensitive: f.has('private-' + article.id),
            })),
            hiddenFigures: config.reports
              .flatMap((report) => report.metrics)
              .filter((metric) => !f.has('figure-' + metric.key))
              .map((metric) => metric.key),
          }
          const changesPeriod =
            JSON.stringify(next.period) !== JSON.stringify(config.period) ||
            JSON.stringify(compare) !== JSON.stringify(config.comparison)
          if (
            action === 'refresh' ||
            !next.reports.length ||
            changesPeriod ||
            (!next.reportedThrough && !correcting)
          )
            next = {
              ...next,
              reportedThrough: reportCutoff(period, today),
              // Departments that stay out unless included are not read at all until then.
              reports: await collect(db, period, row.zone, compare, today,
                departmentIds.filter((id) => !discardedWhenExcluded.includes(id) || next.sections.includes(id))),
            }
          if (correcting && action !== 'correct') {
            configure(next)
            setRevision(revision + 1)
            return
          }
          const saved = await saveEdition(
            db,
            next,
            action === 'refresh' ? 'save' : action,
          )
          configure(saved)
          setRevision(revision + 1)
          if (action === 'publish' || action === 'correct')
            navigate(issuePath(saved.id))
        }}
      >
        <fieldset>
          <legend>Front page</legend>
          <Input
            name="headline"
            label="Main headline"
            value={config.headline}
            required
          />
          <Input name="subtitle" label="Subtitle" value={config.subtitle} />
          <Area
            name="coverStory"
            label="Cover story"
            value={config.coverStory}
          />
          {config.reports
            .flatMap((report) => report.sources)
            .filter((source) => source.kind === 'milestone')
            .slice(0, 4)
            .map((source) => (
              <button
                type="button"
                key={source.key}
                onClick={(e) => {
                  const form = e.currentTarget.form
                  const input = form?.elements.namedItem('headline')
                  if (input instanceof HTMLInputElement)
                    input.value = source.title
                }}
              >
                Use milestone headline · {source.title}
              </button>
            ))}
          <Choice
            name="cover"
            label="Cover photograph"
            value={config.cover ?? ''}
            options={[
              { id: '', label: 'Use printing-house illustration' },
              ...photos.map((source) => ({
                id: source.id,
                label: source.title,
              })),
            ]}
          />
        </fieldset>
        <div className="press-filters">
          <label>
            Format
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as Edition['format'])}
            >
              {formats.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <Choice
            name="theme"
            label="Theme"
            value={config.theme}
            options={themes}
          />
          <label>
            Publication mode
            <select
              value={previewMode}
              onChange={(e) => setMode(e.target.value as Edition['mode'])}
            >
              {modes.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        </div>
        <fieldset>
          <legend>Reporting period</legend>
          {(row.kind === 'Custom' || row.kind === 'Special') && (
            <div className="press-filters">
              <Input
                name="from"
                type="date"
                label="Through from"
                value={config.period.from}
              />
              <Input
                name="to"
                type="date"
                label="Through date"
                value={config.period.to}
              />
            </div>
          )}
          <Choice
            key={arcs.length}
            name="arc"
            label="Arc filter"
            value={config.period.arcId ?? ''}
            options={[
              { id: '', label: 'All associated and unassociated activity' },
              ...arcs.map((item) => ({ id: item.id, label: item.name })),
            ]}
          />
          <label>
            Historical comparison
            <select
              value={comparison}
              onChange={(e) => setComparison(e.target.value)}
            >
              {['Previous month', 'A year ago', 'Custom', 'None'].map(
                (value) => (
                  <option key={value}>{value}</option>
                ),
              )}
            </select>
          </label>
          {comparison === 'Custom' && (
            <div className="press-filters">
              <Input
                name="compareFrom"
                type="date"
                label="Comparison from"
                value={
                  (config.comparison ?? previousPeriod(config.period)).from
                }
              />
              <Input
                name="compareTo"
                type="date"
                label="Comparison through"
                value={(config.comparison ?? previousPeriod(config.period)).to}
              />
            </div>
          )}
        </fieldset>
        <fieldset>
          <legend>Department order and visibility</legend>
          <button
            type="button"
            onClick={() => edit({ sections: sectionsFor(format) })}
          >
            Apply format defaults
          </button>
          <ol>
            {config.sections.map((id, i) => (
              <li key={id}>
                {departmentTitles[id]}{' '}
                <button
                  type="button"
                  disabled={!i}
                  onClick={() =>
                    edit({ sections: order(config.sections, i, -1) })
                  }
                >
                  Move up
                </button>{' '}
                <button
                  type="button"
                  disabled={i === config.sections.length - 1}
                  onClick={() =>
                    edit({ sections: order(config.sections, i, 1) })
                  }
                >
                  Move down
                </button>{' '}
                <button
                  type="button"
                  onClick={() =>
                    edit({
                      sections: config.sections.filter((value) => value !== id),
                    })
                  }
                >
                  Exclude
                </button>
              </li>
            ))}
          </ol>
          {departmentIds
            .filter((id) => !config.sections.includes(id))
            .map((id) => (
              <button
                type="button"
                key={id}
                onClick={() => edit({ sections: [...config.sections, id] })}
              >
                Include {departmentTitles[id]}
              </button>
            ))}
          <Check
            name="charts"
            label="Show print-safe charts"
            value={config.charts}
          />
          <Check
            name="omitZero"
            label="Hide zero-activity figures in the main layout"
            value={config.omitZero ?? true}
          />
        </fieldset>
        {config.reports.length === 0 && (
          <p>
            Gather issue records to choose sources and edit the factual
            articles.
          </p>
        )}
        {config.reports.map((report) => (
          <div key={report.id}>
            <details>
              <summary>Edit article · {report.title}</summary>
              <p>{report.prose}</p>
              <Area
                name={'edit-' + report.id}
                label="Editorial wording (blank uses generated text)"
                value={config.edits[report.id]}
              />
              <button
                type="button"
                onClick={(event) => {
                  const input = event.currentTarget.form?.elements.namedItem(
                    'edit-' + report.id,
                  )
                  if (input instanceof HTMLTextAreaElement) input.value = ''
                }}
              >
                Reset to generated
              </button>
              {report.metrics.map((metric) => (
                <Check
                  name={'figure-' + metric.key}
                  label={'Show ' + metric.label}
                  value={!config.hiddenFigures.includes(metric.key)}
                  key={metric.key}
                />
              ))}
            </details>
            {report.sources.length > 0 && (
              <SourcePicker
                {...props}
                report={report}
                row={config}
                change={toggle}
                selectSheet={(sources) => {
                  const ordered = [...sources]
                    .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''))
                    .slice(0, 60)
                  configure((old) => ({
                    ...old,
                    photoOrder: [
                      ...new Set([
                        ...old.photoOrder,
                        ...ordered.map((source) => source.id),
                      ]),
                    ].slice(0, 60),
                    selections: [
                      ...new Set([
                        ...old.selections,
                        ...ordered.map((source) => source.key),
                      ]),
                    ].slice(0, 500),
                  }))
                }}
              />
            )}
          </div>
        ))}
        <PrivatePicker {...props} row={config} add={add} />
        {!!config.excerpts.length && (
          <fieldset>
            <legend>Selected private material</legend>
            {config.excerpts.map((source) => (
              <div key={source.key}>
                <strong>{source.title}</strong>
                {source.detail !== undefined && (
                  <Area
                    name={'excerpt-' + source.key}
                    label={'Excerpt for ' + source.title}
                    value={source.detail}
                  />
                )}
                <button
                  type="button"
                  onClick={() =>
                    edit({
                      excerpts: config.excerpts.filter(
                        (item) => item.key !== source.key,
                      ),
                      selections: config.selections.filter(
                        (key) => key !== source.key,
                      ),
                      photoOrder: config.photoOrder.filter(
                        (id) => id !== source.id,
                      ),
                    })
                  }
                >
                  Remove {source.title}
                </button>
              </div>
            ))}
          </fieldset>
        )}
        {!!photos.length && (
          <fieldset>
            <legend>Photo essay order</legend>
            {photos.map((source, i) => (
              <div className="press-actions" key={source.id}>
                <PhotoThumb db={db} id={source.id} />
                <Input
                  name={'caption-' + source.id}
                  label={'Caption for ' + source.title}
                  value={config.captions[source.key]}
                />
                <button
                  type="button"
                  disabled={!i}
                  onClick={() =>
                    edit({ photoOrder: order(config.photoOrder, i, -1) })
                  }
                >
                  Move photo earlier
                </button>
                <button
                  type="button"
                  disabled={i === photos.length - 1}
                  onClick={() =>
                    edit({ photoOrder: order(config.photoOrder, i, 1) })
                  }
                >
                  Move photo later
                </button>
              </div>
            ))}
          </fieldset>
        )}
        <fieldset>
          <legend>Personal editorial articles</legend>
          {config.articles.map((article) => (
            <div key={article.id}>
              <Input
                name={'title-' + article.id}
                label="Article title"
                value={article.title}
                required
              />
              <Area
                name={'body-' + article.id}
                label="Article body"
                value={article.body}
              />
              <Check
                name={'private-' + article.id}
                label="Private article"
                value={article.sensitive}
              />
              <button
                type="button"
                onClick={() =>
                  edit({
                    articles: config.articles.filter(
                      (item) => item.id !== article.id,
                    ),
                  })
                }
              >
                Remove article
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              edit({
                articles: [
                  ...config.articles,
                  { id: newId(), title: '', body: '', sensitive: true },
                ],
              })
            }
          >
            Add authored article
          </button>
          <p>
            What mattered? What surprised you? What would you like your future
            self to remember?
          </p>
        </fieldset>
        <Area
          name="back"
          label="Back page · Looking ahead or a personal note"
          value={config.back}
        />
        <div className="press-actions">
          <button type="submit" value="refresh">
            Refresh generated reports
          </button>
          {correcting ? (
            <button type="submit" value="correct">
              Publish corrected revision
            </button>
          ) : (
            <button type="submit" value="publish">
              Publish locally
            </button>
          )}
          <button type="submit" value="save">
            Save edits
          </button>
        </div>
      </Form>
      <details>
        <summary>Delete this draft</summary>
        <Form
          label="Confirm edition deletion"
          action={async () => {
            await removeEdition(db, row.id, row.updated)
            navigate(pressRoot + '/archive')
          }}
        >
          <p>Only this issue and its editorial copies will be deleted.</p>
        </Form>
      </details>
    </>
  )
}
