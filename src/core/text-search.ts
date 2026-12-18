/**
 * Deterministic, Unicode-aware text matching shared by every Atlas search surface.
 *
 * Normalisation is deliberately conservative:
 * - NFKC folds compatibility forms (full-width Latin, ligatures) and makes Devanagari nukta forms
 *   consistent, so a query typed either way matches.
 * - Case is folded with the locale-independent lower-case mapping.
 * - Accents are removed only from Latin, Greek and Cyrillic letters ("café" finds "cafe"). Combining
 *   marks in every other script are kept: in Devanagari the virama, nukta and vowel signs carry
 *   meaning ("क्ष" is not "कष"), so they are never stripped.
 */
const accented = /([\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}])[\u0300-\u036f]+/gu

export function normalize(value: string) {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .normalize('NFD')
    .replace(accented, '$1')
    .normalize('NFC')
}

/** Word characters include combining marks, so Indic syllables stay inside one token. */
const separator = /[^\p{L}\p{M}\p{N}]+/u

export function tokens(value: string) {
  return normalize(value).split(separator).filter(Boolean)
}

export type Query = {
  /** Normalised terms, every one of which must match. */
  terms: string[]
  /** Normalised quoted phrases, matched as contiguous text. */
  phrases: string[]
  /** The whole normalised query, used for exact-title and phrase bonuses. */
  whole: string
}

/** Parses free text. Text in double quotes is a phrase; everything else is a term. */
export function parseQuery(input: string): Query {
  const phrases: string[] = []
  const rest = input.replace(/["“”]([^"“”]+)["“”]/g, (_, phrase: string) => {
    const value = tokens(phrase).join(' ')
    if (value) phrases.push(value)
    return ' '
  })
  const terms = [...new Set([...tokens(rest), ...phrases.flatMap((p) => p.split(' '))])]
  return { terms, phrases, whole: tokens(input).join(' ') }
}

/** The old helper kept for every world's local filters: all terms must appear somewhere. */
export function includesAll(query: string, fields: readonly string[]) {
  const haystack = normalize(fields.join(' '))
  return normalize(query)
    .trim()
    .split(/\s+/)
    .every((term) => haystack.includes(term))
}

/**
 * Ranges in `text` (original string offsets) where any of the terms match, for highlighting.
 * Matching runs on the normalised form; offsets are mapped back per character so highlighting stays
 * aligned even where normalisation changes string length.
 */
export function highlights(text: string, terms: readonly string[]) {
  if (!text || !terms.length) return []
  // Build normalised text with a map from each normalised code unit to its source offset.
  let folded = ''
  const origin: number[] = []
  let offset = 0
  for (const char of text) {
    const piece = normalize(char)
    for (let i = 0; i < piece.length; i++) origin.push(offset)
    folded += piece
    offset += char.length
  }
  origin.push(text.length)
  const ranges: [number, number][] = []
  for (const term of terms) {
    if (!term) continue
    let at = folded.indexOf(term)
    while (at >= 0) {
      ranges.push([origin[at], origin[at + term.length] ?? text.length])
      at = folded.indexOf(term, at + term.length)
    }
  }
  ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const merged: [number, number][] = []
  for (const range of ranges) {
    const last = merged[merged.length - 1]
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1])
    else merged.push([...range])
  }
  return merged
}

/** A short window of `text` around the first match, at most `size` characters. */
export function excerpt(text: string, terms: readonly string[], size = 180) {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= size) return clean
  const first = highlights(clean, terms)[0]
  if (!first) return clean.slice(0, size).trimEnd() + '…'
  const start = Math.max(0, Math.min(first[0] - Math.floor(size / 3), clean.length - size))
  return (start ? '…' : '') + clean.slice(start, start + size).trim() + (start + size < clean.length ? '…' : '')
}
