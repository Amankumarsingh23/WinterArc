export function matchesSearch(query: string, fields: readonly string[]) {
  const normalize = (value: string) =>
    value
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
  const haystack = normalize(fields.join(' '))
  return normalize(query)
    .trim()
    .split(/\s+/)
    .every((term) => haystack.includes(term))
}
