import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useSearchParams } from 'react-router-dom'
import { ConceptResults } from './Concepts'
import { findConcepts, stage } from './repository'
import { conceptUrl, root, type Context } from './ui'

const colors = ['#a5bdd9', '#a99acb', '#dcc18c']
const edgeNames = ['Hierarchy', 'Prerequisite', 'Related concept']
const styles = ['', '5 5', '2 5']

export default function Galaxy(props: Context) {
  const { db } = props
  const [params] = useSearchParams()
  const focus = params.get('focus') ?? ''
  const domain = params.get('domain') ?? ''
  const [tree, setTree] = useState(false)
  const [expanded, setExpanded] = useState(true)
  const [zoom, setZoom] = useState(1)
  const selection = useLiveQuery(
    async () => {
      const central = focus ? await db.rows('skills').get(focus) : undefined
      if (!central)
        return {
          central,
          neighbours: (
            await findConcepts(
              db,
              params.get('q') ?? '',
              domain,
              params.get('status') ?? '',
            )
          )
            .slice(0, 12)
            .map((row) => ({ row, edges: [0] })),
        }
      const links = new Map<string, Set<number>>()
      function connect(id: string, edge: number) {
        const edges = links.get(id) ?? new Set<number>()
        edges.add(edge)
        links.set(id, edges)
      }
      if (central.parent) connect(central.parent, 0)
      central.prerequisites.forEach((id) => connect(id, 1))
      central.related?.forEach((id) => connect(id, 2))
      const results = await Promise.all(
        ['parent', 'prerequisites', 'related'].map((index) =>
          db
            .rows('skills')
            .where(index)
            .equals(central.id)
            .limit(12)
            .primaryKeys(),
        ),
      )
      results.forEach((ids, edge) => ids.forEach((id) => connect(id, edge)))
      const ids = [...links.keys()].slice(0, 16)
      const rows = await db.rows('skills').bulkGet(ids)
      return {
        central,
        neighbours: rows.flatMap((row) =>
          row ? [{ row, edges: [...(links.get(row.id) ?? [])] }] : [],
        ),
      }
    },
    [db, String(params)],
    { central: undefined, neighbours: [] },
  )
  const items = expanded ? selection.neighbours : []
  return (
    <>
      <h1>Knowledge Galaxy</h1>
      <p>Follow connections between skills and concepts.</p>
      <div className="sku-actions">
        <button aria-pressed={tree} onClick={() => setTree(!tree)}>
          {tree ? 'Show constellation' : 'Use compact list'}
        </button>
        <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Collapse connections' : 'Expand connections'}
        </button>
        {selection.central && (
          <Link to={conceptUrl(selection.central.id)}>
            Open {selection.central.name}
          </Link>
        )}
        {focus && <Link to={root + '/galaxy'}>Clear focus</Link>}
      </div>
      <section aria-label="Concept connections">
        <h2>{selection.central?.name ?? 'Visible concepts'}</h2>
        {items.length > 0 &&
          (tree ? (
            <ul className="sku-list">
              {items.map(({ row, edges }) => (
                <li key={row.id}>
                  <Link
                    to={root + '/galaxy?focus=' + encodeURIComponent(row.id)}
                  >
                    {row.name}
                  </Link>
                  <small>
                    {stage(row)}
                    {selection.central &&
                      ' · ' + edges.map((edge) => edgeNames[edge]).join(', ')}
                  </small>
                </li>
              ))}
            </ul>
          ) : (
            <>
              <div className="sku-actions">
                <button onClick={() => setZoom(Math.max(1, zoom - 0.25))}>
                  Zoom out
                </button>
                <button onClick={() => setZoom(Math.min(2, zoom + 0.25))}>
                  Zoom in
                </button>
              </div>
              <div
                className="sku-map"
                tabIndex={0}
                aria-label="Scrollable constellation"
              >
                <svg
                  style={{ width: zoom * 100 + '%' }}
                  viewBox="0 0 640 410"
                  role="group"
                  aria-label="Concept constellation"
                >
                  <ellipse
                    cx="320"
                    cy="205"
                    rx="221"
                    ry="145"
                    fill="none"
                    stroke="#53617d"
                  />
                  <text
                    x="320"
                    y="213"
                    textAnchor="middle"
                    className="sku-node-center"
                  >
                    {selection.central
                      ? selection.central.name.slice(0, 28)
                      : 'Concept Atlas'}
                  </text>
                  {items.map(({ row, edges }, index) => {
                    const angle =
                      (index * 2 * Math.PI) / items.length - Math.PI / 2
                    const x = 320 + 210 * Math.cos(angle)
                    const y = 205 + 151 * Math.sin(angle)
                    const color =
                      stage(row) === 'Mastered' || stage(row) === 'Applied'
                        ? colors[2]
                        : stage(row) === 'Understood'
                          ? colors[1]
                          : colors[0]
                    return (
                      <g key={row.id}>
                        {edges.map((edge, i) => (
                          <path
                            key={edge}
                            d={`M${320 + i * 5} 195 L${x} ${y}`}
                            stroke={colors[edge]}
                            strokeDasharray={styles[edge]}
                            opacity=".66"
                          />
                        ))}
                        <Link
                          to={
                            root + '/galaxy?focus=' + encodeURIComponent(row.id)
                          }
                          aria-label={
                            row.name +
                            ', ' +
                            stage(row) +
                            (selection.central
                              ? ', ' +
                                edges.map((edge) => edgeNames[edge]).join(', ')
                              : '')
                          }
                        >
                          <circle cx={x} cy={y} r="9" fill={color} />
                          <text
                            x={x}
                            y={y + (y < 195 ? -15 : 22)}
                            textAnchor="middle"
                          >
                            {row.name.slice(0, 23)}
                          </text>
                        </Link>
                      </g>
                    )
                  })}
                </svg>
              </div>
              {selection.central && (
                <p>
                  Solid · Hierarchy &nbsp; Dashed · Prerequisite &nbsp; Dotted ·
                  Related concept
                </p>
              )}
            </>
          ))}
        {expanded && !items.length && <p>No connected concepts found.</p>}
      </section>
      <ConceptResults {...props} galaxy />
    </>
  )
}
