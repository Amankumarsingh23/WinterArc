/**
 * Recognises a date typed into the command palette so it can open the Day Machine directly.
 * Accepted: 2025-12-18, 18/12/2025 (day first, as written in India), 18 Dec 2025, December 18 2025,
 * "18 December", today, yesterday, tomorrow, "last year" and "N years ago". Everything else is
 * ignored. Relative words use the browser's local date.
 */
const months = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
]
const pad = (value: number, size = 2) => String(value).padStart(size, '0')

function valid(year: number, month: number, day: number) {
  if (!(year >= 1 && year <= 9999 && month >= 1 && month <= 12 && day >= 1))
    return undefined
  const text = pad(year, 4) + '-' + pad(month) + '-' + pad(day)
  const date = new Date(Date.UTC(2000, month - 1, day))
  date.setUTCFullYear(year)
  return date.toISOString().slice(0, 10) === text ? text : undefined
}

export const localToday = (now = new Date()) =>
  pad(now.getFullYear(), 4) + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate())

function shiftYears(day: string, years: number) {
  const year = Number(day.slice(0, 4)) - years
  return valid(year, Number(day.slice(5, 7)), Number(day.slice(8))) ??
    valid(year, Number(day.slice(5, 7)), Number(day.slice(8)) - 1)
}

export function parseDateQuery(query: string, today = localToday()) {
  const text = query.trim().toLowerCase().replace(/,/g, ' ').replace(/\s+/g, ' ')
  if (!text) return undefined
  if (text === 'today') return today
  if (text === 'yesterday' || text === 'tomorrow') {
    const date = new Date(today + 'T12:00:00Z')
    date.setUTCDate(date.getUTCDate() + (text === 'yesterday' ? -1 : 1))
    return date.toISOString().slice(0, 10)
  }
  if (text === 'last year' || text === 'a year ago') return shiftYears(today, 1)
  const ago = /^(\d{1,3}) years? ago$/.exec(text)
  if (ago) return shiftYears(today, Number(ago[1]))
  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text)
  if (match) return valid(+match[1], +match[2], +match[3])
  match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(text)
  if (match) return valid(+match[3], +match[2], +match[1])
  const month = (word: string) =>
    word.length >= 3 ? months.findIndex((name) => word.startsWith(name)) + 1 : 0
  match = /^(\d{1,2})(?:st|nd|rd|th)? ([a-z]+)(?: (\d{4}))?$/.exec(text)
  if (match && month(match[2]))
    return valid(match[3] ? +match[3] : +today.slice(0, 4), month(match[2]), +match[1])
  match = /^([a-z]+) (\d{1,2})(?:st|nd|rd|th)?(?: (\d{4}))?$/.exec(text)
  if (match && month(match[1]))
    return valid(match[3] ? +match[3] : +today.slice(0, 4), month(match[1]), +match[2])
  return undefined
}
