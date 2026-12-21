import { mix } from '../keepsakes/lines'
import type { Tones } from './style'

/** The cloth a book is bound in: on its cover, and on its spine in the cabinet. */
export const clothOf = (t: Tones, seed: number) => mix([t.line, t.seasons.Monsoon, t.seasons.Winter, t.seasons.Autumn][seed % 4], '#15131a', 0.34)
