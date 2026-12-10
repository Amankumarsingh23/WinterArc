type DatedRecord = { date: string; created: string }

export const newestFirst = (a: DatedRecord, b: DatedRecord) =>
  b.date.localeCompare(a.date) || b.created.localeCompare(a.created)
