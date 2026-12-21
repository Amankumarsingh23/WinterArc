import type { DestinationId } from './destinations'
// Each row defines the native inks and three editions of one world.
export const editions: Record<DestinationId, string[]> = {
  winter: [
    '18364d 467594 b6d5da ffce83',
    'First snow',
    'Polar lights',
    'Blue summit',
  ],
  library: [
    '253d35 895743 d9a65d ffe6ae',
    'Rare volumes',
    'The stacks',
    'Botanical shelf',
  ],
  cinema: [
    '271c34 842e38 de7848 ffda89',
    'Picture palace',
    'Midnight screening',
    'Matinee',
  ],
  memories: [
    '503448 a95c59 edac77 ffe4bd',
    'Contact sheet',
    'Darkroom',
    'Holiday prints',
  ],
  skills: [
    '101e3c 3b5090 87aedd ffd780',
    'Spiral galaxy',
    'Binary stars',
    'Orbital atlas',
  ],
  letters: [
    '3b3948 a34b36 e0ae70 fff0cd',
    'Air mail',
    'Sorting office',
    'Express post',
  ],
  village: [
    '203447 497677 b98955 ffe9b6',
    'Market lane',
    'Hill hamlet',
    'Festival lights',
  ],
  arcs: [
    '2d2943 805269 d39167 fddda1',
    'Hall of arches',
    'Long colonnade',
    'Sun court',
  ],
  dsa: [
    '152c37 237274 6fbea4 fbd478',
    'Branching tree',
    'Search paths',
    'Network',
  ],
  body: [
    '163e37 397959 91b882 fbe1a4',
    'Fern garden',
    'Wildflowers',
    'Seed heads',
  ],
  admin: [
    '263e46 537774 c99b5e ffe4b7',
    'Card catalogue',
    'Records office',
    'Index drawers',
  ],
  circle: ['292649 695083 e59686 ffdb9f', 'Family tree', 'Orchard', 'Blossom'],
  career: [
    '233753 426788 c5905e fbe2a9',
    'Blueprint',
    'City of work',
    'New foundations',
  ],
  money: [
    '113d39 296854 c1944c f9dda0',
    'Mint',
    'The reserve',
    'Treasury vault',
  ],
  playground: [
    '463558 ac4c51 f09b51 ffe3a3',
    'Colour study',
    'Cut paper',
    'Studio abstracts',
  ],
  explorer: [
    '143e54 347c82 9ebd86 fde3ab',
    'Island passage',
    'Archipelago',
    'Coastal survey',
  ],
  'before-30': [
    '513655 b0565e f6a35e ffe7ad',
    'Balloon festival',
    'High flight',
    'Cloud parade',
  ],
  'life-calendar': [
    '252844 495a87 a88863 f5deac',
    'Solar year',
    'Lunar dial',
    'Equinox',
  ],
  life: [
    '482c36 995249 d69561 fde5bc',
    'First edition',
    'Chapter leaves',
    'Endpapers',
  ],
  brain: [
    '1a3742 397777 a8b587 ffdb94',
    'Idea garden',
    'Linked notes',
    'Mind map',
  ],
  press: [
    '262a30 8b3932 c89462 fbe8c5',
    'Morning edition',
    'Broadsheet',
    'Sunday supplement',
  ],
  timeline: [
    '17344b 3b7284 9bcbba f4ce81',
    'River of days',
    'Meanders',
    'Delta',
  ],
}
export type Design = {
  edition: number
  tone: number
  turn: number
  light: number
  original: boolean
}
export const initial: Design = {
  edition: -1,
  tone: 0,
  turn: 0,
  light: 0,
  original: false,
}
export function loadDesign(id: DestinationId): Design {
  try {
    const d = JSON.parse(localStorage.getItem('atlas.mural.' + id) || 'null')
    if (
      [-1, 0, 1, 2].includes(d.edition) &&
      [0, 1, 2, 3].includes(d.tone) &&
      Number.isSafeInteger(d.turn) &&
      d.turn >= 0 &&
      typeof d.original === 'boolean'
    )
      return { ...d, light: [0, 1, 2, 3].includes(d.light) ? d.light : 0 }
  } catch {
    /* use defaults */
  }
  return initial
}
export function composition(id: DestinationId, day: number, d: Design) {
  const seed = day + d.turn + Object.keys(editions).indexOf(id) * 37
  const mod = (v: number, n: number) => ((v % n) + n) % n
  return {
    seed,
    edition: d.edition < 0 ? mod(seed + Math.floor(seed / 4), 3) : d.edition,
    flip: mod(Math.floor(seed / 3), 2) === 1,
    accent: mod(Math.floor(seed / 7), 4),
  }
}
