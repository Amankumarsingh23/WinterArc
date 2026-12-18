import { includesAll } from './text-search'

/**
 * Every term must appear in the fields. Shares the Unicode-aware normalisation of Atlas Discovery:
 * accents are folded for Latin-family letters only, so Devanagari virama, nukta and vowel signs keep
 * their meaning (Phase 6B; earlier releases stripped every diacritic, which merged distinct Hindi
 * spellings).
 */
export function matchesSearch(query: string, fields: readonly string[]) {
  return includesAll(query, fields)
}
