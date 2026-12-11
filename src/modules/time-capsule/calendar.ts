export function exportOpeningDate(date: string) {
  const day = date.replaceAll('-', '')
  const timestamp = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z$/, 'Z')
  const contents = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Atlas//Time Capsule//EN',
    'BEGIN:VEVENT',
    'UID:' + crypto.randomUUID() + '@atlas.local',
    'DTSTAMP:' + timestamp,
    'DTSTART;VALUE=DATE:' + day,
    'SUMMARY:Time Capsule opening',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
  const url = URL.createObjectURL(
    new Blob([contents], { type: 'text/calendar;charset=utf-8' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = 'time-capsule-opening.ics'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}
