import {
  contracts,
  limit,
  bytes,
  privateFields,
  type Input,
  type Kind,
} from './contracts'
/** Parses delimited text with a header row (shared by MoneyOS statement import). */
export function parsedTable(text: string) {
  let quoted = false,
    closed = false,
    cell = '',
    row: string[] = [],
    delimiter = ','
  const rows: string[][] = []
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch === '"') quoted = !quoted
    if (!quoted && /[\r\n,\t]/.test(ch)) {
      if (ch === '\t') delimiter = ch
      break
    }
  }
  quoted = false
  for (let i = 0; i <= text.length; i++) {
    const ch = text[i] ?? '\n'
    if (quoted) {
      if (ch !== '"') cell += ch
      else if (text[i + 1] === '"') {
        cell += '"'
        i++
      } else {
        quoted = false
        closed = true
      }
    } else if (ch === delimiter || ch === '\r' || ch === '\n') {
      row.push(cell)
      cell = ''
      closed = false
      if (row.length > 100) throw Error('Maximum 100 columns.')
      if (ch !== delimiter) {
        if (row.some((x) => x.trim())) rows.push(row)
        if (rows.length > limit + 1) throw Error('Maximum 5,000 rows.')
        row = []
        if (ch === '\r' && text[i + 1] === '\n') i++
      }
    } else if (ch === '"' && !cell && !closed) quoted = true
    else if (closed || ch === '"')
      throw Error('Misplaced quote near row ' + (rows.length + 1))
    else cell += ch
  }
  if (quoted) throw Error('Unclosed quoted field.')
  const headers = rows.shift()?.map((x) => x.trim()) ?? []
  if (headers.some((x) => !x) || new Set(headers).size !== headers.length)
    throw Error('Headers must be unique and nonempty.')
  const escaped = headers.at(-1) === '_atlasEscaping'
  return rows.map((values, i) => {
    if (values.length !== headers.length)
      throw Error('Wrong column count at row ' + (i + 2))
    return Object.fromEntries(
      (escaped ? headers.slice(0, -1) : headers).map((h, i) => [
        h,
        escaped && values.at(-1) === 'apostrophe-v1'
          ? values[i].replace(/^'(?='|\s*[=+@-]|[\t\r\n])/, '')
          : values[i],
      ]),
    )
  })
}
export function parse(text: string, k: Kind): Input[] {
  if (new Blob([text]).size > bytes) throw Error('Maximum 10 MiB.')
  text = text.replace(/^\uFEFF/, '').trimStart()
  let data: unknown
  if (/^[{[]/.test(text)) {
    const json = JSON.parse(text)
    if (Array.isArray(json)) data = json
    else {
      if (json.version !== 1 || json.dataset !== k)
        throw Error('Expected version 1 and dataset ' + k)
      data = json.records
    }
  } else data = parsedTable(text)
  if (
    !Array.isArray(data) ||
    !data.length ||
    data.length > limit ||
    data.some((row) => !row || typeof row !== 'object' || Array.isArray(row))
  )
    throw Error('Supply 1–5,000 record objects.')
  if (new Set(data.flatMap(Object.keys)).size > 100)
    throw Error('Maximum 100 columns.')
  return data
}
export function mapRows(rows: Input[], mapping: Record<string, string>) {
  const pairs = Object.entries(mapping).filter(([, v]) => v)
  if (!pairs.length || new Set(pairs.map(([, v]) => v)).size !== pairs.length)
    throw Error('Choose unique destination columns.')
  return rows.map((row) =>
    Object.fromEntries(pairs.map(([a, b]) => [b, row[a]])),
  )
}
function cell(value: unknown) {
  const s =
    typeof value === 'object' ? JSON.stringify(value) : String(value ?? '')
  return (
    '"' +
    s.replace(/^(?='|\s*[=+@-]|[\t\r\n])/, "'").replaceAll('"', '""') +
    '"'
  )
}
export function encode(
  k: Kind,
  rows: Input[],
  csv: boolean,
  include = false,
  template = false,
) {
  const columns = contracts[k].columns.filter(
    (key) =>
      template ||
      include ||
      !privateFields.has(key) ||
      (key === 'review' && k === 'problems'),
  )
  if (csv)
    return [
      template ? columns : [...columns, '_atlasEscaping'],
      ...rows.map((row) => [
        ...columns.map((key) => row[key]),
        'apostrophe-v1',
      ]),
    ]
      .map((row) => row.map(cell).join(','))
      .join('\r\n')
  const records = (template ? [{} as Input] : rows).map((row) =>
    Object.fromEntries(columns.map((key) => [key, template ? '' : row[key]])),
  )
  return JSON.stringify({ version: 1, dataset: k, records }, null, 2)
}
