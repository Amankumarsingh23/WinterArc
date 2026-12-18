import type { WinterDB } from '../../core/database'
import { collect, type Report } from '../press/reporting'
import { metricForPress, metricRef } from '../evidence/catalogue'
import type { Range } from './dates'

/**
 * Deterministic daily (or range) summary built from Atlas Press reporting, so every figure has
 * one canonical definition shared with the newspaper. Values are:
 * - a number: recorded, including a recorded zero;
 * - `null`: the activity was recorded but this measurement was not (pages not entered, say);
 * - absent from `figures`: the department recorded nothing in the range;
 * - listed in `unavailable`: the department could not be read.
 *
 * Health values and money amounts are not part of this summary. They require an explicit reveal
 * (see `details.ts`). Legacy aggregate DSA counts are a separate figure from identified solves and
 * are never added to them.
 */
export type Figure = {
  department: Report['id']
  key: string
  label: string
  value: number | null
  /** Canonical provenance: the Press department and metric key that produced the value. */
  provenance: string
  /** The shared catalogue definition and its version, such as `library.pages@1`. */
  definition: string
}
export type Summary = {
  version: 1
  range: Range
  figures: Figure[]
  unavailable: string[]
}

/** The non-sensitive metrics shown in the Day Machine, in display order. */
export const dailyMetrics: [Report['id'], string, string?][] = [
  ['literary', 'pages'],
  ['literary', 'reads'],
  ['literary', 'books'],
  ['literary', 'reading-time'],
  ['cinema', 'screenings'],
  ['cinema', 'titles'],
  ['cinema', 'video-viewings'],
  ['cinema', 'watch-time'],
  ['coding', 'solves', 'Identified problems solved'],
  ['coding', 'attempts'],
  ['coding', 'legacy', 'Legacy aggregate problems (separate count)'],
  ['coding', 'named-legacy'],
  ['coding', 'contests'],
  ['intellectual', 'study'],
  ['intellectual', 'concepts-studied'],
  ['intellectual', 'reviews'],
  ['intellectual', 'evidence'],
  ['photographs', 'photos', 'Photographs'],
  ['vitality', 'workouts'],
  ['vitality', 'sports'],
  ['vitality', 'activity-time'],
  ['creativity', 'creative-sessions'],
  ['ideas', 'brain-notes'],
  ['ideas', 'brain-ideas'],
  ['life', 'life-milestones'],
  ['editorial', 'journal'],
  ['letters', 'letter-written'],
  ['letters', 'letter-opened'],
  ['travel', 'travel-days'],
  ['dreams', 'dreams-fulfilled'],
]

// A measurement is meaningful only when its underlying activity was recorded in the range.
const measures = new Map([
  ['pages', 'reads'],
  ['reading-time', 'reads'],
  ['watch-time', 'screenings'],
  ['activity-time', ''],
])

export async function summarize(
  db: WinterDB,
  range: Range,
  zone: string,
): Promise<Summary> {
  const reports = await collect(db, range, zone, undefined, undefined, [...new Set(dailyMetrics.map(([department]) => department))])
  const byId = new Map(reports.map((report) => [report.id, report]))
  const figures: Figure[] = []
  for (const [department, key, label] of dailyMetrics) {
    const report = byId.get(department)
    if (report?.status !== 'recorded') continue
    const metric = report.metrics.find((row) => row.key === key)
    if (!metric) continue
    // Counts of zero mean "nothing of this kind" and are omitted. Measurements (pages, minutes)
    // keep a recorded zero, and `null` when the activity exists but the measure was not entered.
    if (metric.value === 0 && !measures.has(key)) continue
    const base = measures.get(key)
    if (base && !report.metrics.find((row) => row.key === base)?.value) continue
    figures.push({
      department,
      key,
      label: label ?? metric.label,
      value: metric.value,
      provenance: 'press:' + department + ':' + key,
      definition: metricRef(metricForPress(key)!),
    })
  }
  return {
    version: 1,
    range,
    figures,
    unavailable: reports
      .filter((report) => report.status === 'unavailable')
      .map((report) => report.title),
  }
}
