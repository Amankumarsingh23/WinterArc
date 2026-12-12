import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Form, type World } from '../../core/practice-ui'
import { localDay } from '../../core/date-label'
import {
  departmentTitles,
  sourceHref,
  type Edition,
  type Report,
  type Source,
} from './reporting'
import {
  issuePath,
  pressRoot,
  publishableSources,
  removeEdition,
  reportFor,
  saveEdition,
  sourceDisplay,
  studioPath,
  visibleFigures,
} from './repository'
import { CatalogueArtwork, Image } from './images'
import { PressArt } from './Press'
const sectionFor: Partial<Record<Source['kind'], Report['id']>> = {
  journal: 'editorial',
  commonplace: 'literary',
  openedLetter: 'letters',
  interview: 'letters',
  prediction: 'letters',
  review: 'cinema',
  videoTakeaway: 'cinema',
  health: 'vitality',
  photo: 'photographs',
}

function Sources({
  sources,
  row,
  shareable,
  print,
  db,
}: {
  sources: Source[]
  row: Edition
  shareable: boolean
  print: boolean
  db: World['db']
}) {
  const [expanded, set] = useState(false)
  const list = print || expanded ? sources : sources.slice(0, 18)
  return (
    <>
      <ul className="press-records">
        {list.map((source) => {
          const href = sourceHref(source)
          return (
            <li key={source.key}>
              {source.kind === 'photo' ? (
                <Image
                  db={db}
                  id={source.id}
                  caption={sourceDisplay(row, source, false)}
                  eager={print}
                />
              ) : (
                <>
                  <strong>
                    {href ? (
                      <Link to={href}>
                        {sourceDisplay(row, source, shareable)}
                      </Link>
                    ) : (
                      sourceDisplay(row, source, shareable)
                    )}
                  </strong>
                  {!shareable &&
                    row.selections.includes(source.key) &&
                    ['book', 'film', 'video'].includes(source.kind) && (
                      <CatalogueArtwork
                        db={db}
                        table={source.kind === 'book' ? 'books' : 'media'}
                        id={source.id}
                        title={source.title}
                      />
                    )}
                  {source.date && <time>{source.date}</time>}
                  {source.detail && <p>{source.detail}</p>}
                </>
              )}
              {source.historical && <small>Historical context</small>}
            </li>
          )
        })}
      </ul>
      {!print && sources.length > 18 && (
        <button className="press-no-print" onClick={() => set(!expanded)}>
          {expanded
            ? 'Show fewer records'
            : 'Show all ' + sources.length + ' records'}
        </button>
      )}
    </>
  )
}
function ComparisonChart({
  current,
  history,
}: {
  current: ReturnType<typeof visibleFigures>
  history: Report['metrics']
}) {
  const pairs = history.flatMap((earlier) => {
    const latest = current.find(
      (item) => 'comparison-' + item.key === earlier.key,
    )
    return latest?.value == null || earlier.value == null
      ? []
      : [
          {
            key: latest.key,
            label: latest.label,
            current: latest.value,
            earlier: earlier.value,
          },
        ]
  })
  if (!pairs.length) return null
  return (
    <div className="press-comparison" aria-label="Matched historical figures">
      {pairs.map((pair) => (
        <div key={pair.key}>
          <h3>{pair.label}</h3>
          {(
            [
              ['Current period', pair.current],
              ['Earlier period', pair.earlier],
            ] as const
          ).map(([label, value]) => (
            <label key={label}>
              {label} <strong>{value}</strong>
              <meter
                min={0}
                max={Math.max(1, pair.current, pair.earlier)}
                value={value}
              />
            </label>
          ))}
        </div>
      ))}
    </div>
  )
}

function Numbers({
  figures,
  charts,
}: {
  figures: ReturnType<typeof visibleFigures>
  charts: boolean
}) {
  return figures.length ? (
    <dl className={'press-figures' + (charts ? ' press-charts' : '')}>
      {figures.map((metric) => (
        <div key={metric.key}>
          <dt>{metric.label}</dt>
          <dd>
            {metric.value === null
              ? 'Unrecorded'
              : new Intl.NumberFormat().format(metric.value)}
          </dd>
        </div>
      ))}
    </dl>
  ) : (
    <p>No figures selected for this edition.</p>
  )
}
export default function Reading({
  db,
  row,
  print = false,
}: World & { row: Edition; print?: boolean }) {
  const [share, setShare] = useState(row.mode === 'Shareable')
  const [paper, setPaper] = useState('A4')
  const [opening, setOpening] = useState(false)
  const navigate = useNavigate()
  const reports = reportFor(row)
  const reportBy = new Map(reports.map((report) => [report.id, report]))
  const sourceBy = new Map(
    [...reports.flatMap((report) => report.sources), ...row.excerpts].map(
      (source) => [source.key, source],
    ),
  )
  const photoRows = share
    ? []
    : row.photoOrder.flatMap((id) =>
        sourceBy.get('photo:' + id) ? [sourceBy.get('photo:' + id)!] : [],
      )
  const excerpts = share
    ? []
    : row.excerpts.filter((source) => row.selections.includes(source.key))
  const hasSensitive = !!(
    photoRows.length ||
    excerpts.length ||
    row.cover ||
    row.articles.some((article) => article.sensitive) ||
    row.back ||
    row.coverStory
  )
  const figures = visibleFigures(
    row,
    reports.filter((report) => row.sections.includes(report.id)),
  )
  const current = localDay(row.zone)
  const inProgress =
    row.kind === 'Monthly' &&
    row.period.from <= current &&
    row.period.to > current
  const names = row.sections
    .filter(
      (id) => row.format !== 'Brief' || reportBy.get(id)?.status !== 'empty',
    )
    .map((id) => [id, departmentTitles[id]] as const)
  return (
    <>
      <div className="press-edition-controls press-no-print">
        <Link to={pressRoot + '/archive'}>Publication archive</Link>
        {print ? (
          <Link to={issuePath(row.id)}>Return to reading view</Link>
        ) : (
          <Link to={issuePath(row.id) + '/print'}>Open print preview</Link>
        )}
        {!print && (
          <Link to={studioPath(row.id) + (row.published ? '?correct=1' : '')}>
            {row.published ? 'Create corrected revision' : 'Edit draft'}
          </Link>
        )}
        <label className="pw-check">
          <input
            type="checkbox"
            checked={share}
            onChange={(e) => setShare(e.target.checked)}
          />{' '}
          Show shareable view
        </label>
        {print && (
          <>
            <label>
              Paper size
              <select value={paper} onChange={(e) => setPaper(e.target.value)}>
                <option>A4</option>
                <option>Letter</option>
                <option>A3</option>
              </select>
            </label>
            <button
              onClick={async () => {
                setOpening(true)
                await document.fonts.ready
                await Promise.all(
                  [
                    ...document.querySelectorAll<HTMLImageElement>(
                      '.press-newspaper img',
                    ),
                  ].map((img) => img.decode().catch(() => {})),
                )
                window.print()
                setOpening(false)
              }}
              disabled={opening}
            >
              {opening ? 'Preparing print…' : 'Print or Save as PDF'}
            </button>
            <p>
              {share
                ? 'Shareable preview excludes private photographs and excerpts.'
                : hasSensitive
                  ? 'Private preview includes selected personal material.'
                  : 'Private preview has no selected photographs or excerpts.'}{' '}
              Exported files may contain personal information.
            </p>
          </>
        )}
      </div>
      {print && (
        <style>
          {'@page { size:' +
            paper +
            '; margin: 15mm 15mm 17mm; @bottom-center { content: counter(page); font-size: 9pt; color: #786C59; } }'}
        </style>
      )}
      <article
        className={
          'press-newspaper ' +
          (row.theme === 'Illustrated'
            ? 'press-illustrated'
            : 'press-broadsheet') +
          ' press-' +
          row.format.toLowerCase()
        }
      >
        <header className="press-masthead">
          <p className="press-issue-line">
            <span>{row.number}</span>
            <span>{row.kind} edition</span>
            <span>
              {row.published
                ? localDay(row.zone, new Date(row.published))
                : 'Unpublished draft'}
            </span>
          </p>
          <div className="press-name">The Aman Times</div>
          <p className="press-tagline">A chronicle of a life in progress.</p>
          <p className="press-period">
            <time>{row.period.from}</time> to <time>{row.period.to}</time>
            {inProgress ? ' · Month in progress' : ''}
            {row.period.arcId ? ' · Explicit arc associations' : ''}
            {row.corrected ? ' · Correction ' + row.revision : ''}
          </p>
        </header>
        <section className="press-front" aria-label="Front page">
          <div>
            <h1>{row.headline}</h1>
            {row.subtitle && <p className="press-deck">{row.subtitle}</p>}
            {!share && row.coverStory && (
              <p className="press-prose press-drop">{row.coverStory}</p>
            )}
            {!row.coverStory &&
              reports.some((report) => report.status === 'recorded') && (
                <p className="press-prose">
                  This edition records activity from{' '}
                  {
                    reports.filter(
                      (report) =>
                        report.status === 'recorded' &&
                        report.id !== 'historical',
                    ).length
                  }{' '}
                  departments.
                </p>
              )}
            {!!row.selections.length && (
              <ul className="press-front-picks">
                {[...sourceBy.values()]
                  .filter(
                    (source) =>
                      row.selections.includes(source.key) &&
                      ['milestone', 'book', 'film', 'video'].includes(
                        source.kind,
                      ),
                  )
                  .slice(0, 4)
                  .map((source) => (
                    <li key={source.key}>
                      {sourceDisplay(row, source, share)}
                    </li>
                  ))}
              </ul>
            )}
          </div>
          {!share && row.cover ? (
            <Image
              db={db}
              id={row.cover}
              caption={
                row.captions['photo:' + row.cover] ||
                'Selected cover photograph'
              }
              eager={print}
            />
          ) : (
            <PressArt className="press-cover-art" />
          )}
        </section>
        {!print && (
          <nav
            className="press-contents press-no-print"
            aria-label="Issue contents"
          >
            {names.map(([id, name]) => (
              <a
                key={id}
                href={'#press-section-' + id}
                onClick={(event) => {
                  event.preventDefault()
                  const node = document.getElementById('press-section-' + id)
                  node?.scrollIntoView()
                  node?.focus()
                }}
              >
                {name}
              </a>
            ))}
          </nav>
        )}
        <div className="press-departments">
          {names.map(([id, name]) => {
            const report = reportBy.get(id)
            const sources = report ? publishableSources(row, report, share) : []
            const selectedExcerpts = excerpts.filter(
              (source) =>
                sectionFor[source.kind] === id && source.kind !== 'photo',
            )
            const sectionSources =
              id === 'photographs'
                ? [
                    ...photoRows,
                    ...sources.filter((source) => source.kind !== 'photo'),
                  ]
                : [
                    ...selectedExcerpts,
                    ...sources.filter(
                      (source) =>
                        !selectedExcerpts.some(
                          (item) => item.key === source.key,
                        ) && source.kind !== 'openedLetter',
                    ),
                  ]
            if (id === 'back' && (!row.back || share)) return null
            return (
              <section
                key={id}
                className={
                  'press-department ' +
                  (id === 'photographs' ? 'press-photo-department' : '')
                }
                id={'press-section-' + id}
                tabIndex={-1}
              >
                <h2>{name}</h2>
                {id === 'numbers' ? (
                  <>
                    <Numbers figures={figures} charts={row.charts} />
                    {reports.some((item) => item.status === 'unavailable') && (
                      <small>
                        Some departments could not be prepared. Their figures
                        are absent.
                      </small>
                    )}
                  </>
                ) : null}
                {report && (
                  <>
                    <p className="press-prose">
                      {share ? report.prose : row.edits[id] || report.prose}
                    </p>
                    {id !== 'numbers' && id !== 'editorial' && (
                      <Numbers
                        figures={report.metrics.filter(
                          (metric) => !row.hiddenFigures.includes(metric.key),
                        )}
                        charts={false}
                      />
                    )}
                    {id === 'historical' && row.charts && (
                      <ComparisonChart
                        current={reports
                          .filter(
                            (item) =>
                              item.id !== 'historical' &&
                              item.status === 'recorded',
                          )
                          .flatMap((item) => item.metrics)
                          .filter(
                            (item) => !row.hiddenFigures.includes(item.key),
                          )}
                        history={report.metrics.filter(
                          (item) => !row.hiddenFigures.includes(item.key),
                        )}
                      />
                    )}
                    {report.note && <p className="press-note">{report.note}</p>}
                  </>
                )}
                {id === 'editorial' &&
                  row.articles
                    .filter((article) => !share || !article.sensitive)
                    .map((article) => (
                      <article className="press-authored" key={article.id}>
                        <small>Personal editorial</small>
                        <h3>{article.title}</h3>
                        <p className="press-prose">{article.body}</p>
                      </article>
                    ))}
                {id === 'back' && <p className="press-prose">{row.back}</p>}
                {!!sectionSources.length && (
                  <Sources
                    db={db}
                    sources={sectionSources}
                    row={row}
                    shareable={share}
                    print={print}
                  />
                )}
              </section>
            )
          })}
        </div>
        <footer className="press-footer">The Atlas Press · {row.number}</footer>
      </article>
      {!print && (
        <details className="press-no-print">
          <summary>Manage edition</summary>
          <Form
            label={
              row.state === 'Archived' ? 'Restore edition' : 'Archive edition'
            }
            action={() => saveEdition(db, row, 'archive')}
          >
            <p>Keep the edition in your archive.</p>
          </Form>
          <Form
            label="Remove selected private material"
            action={async () => {
              await saveEdition(db, row, 'redact')
              setShare(true)
            }}
          >
            <p>
              Remove selected photos, excerpt copies, and articles marked
              private from the stored issue. Review your headline, cover story
              and edited prose separately.
            </p>
            <label className="pw-check">
              <input type="checkbox" required /> Confirm removal from the issue
            </label>
          </Form>
          <Form
            label="Delete edition"
            action={async () => {
              await removeEdition(db, row.id, row.updated)
              navigate(pressRoot + '/archive')
            }}
          >
            <label className="pw-check">
              <input type="checkbox" required /> Confirm deletion of this issue
              and its editorial copies
            </label>
          </Form>
        </details>
      )}
    </>
  )
}
