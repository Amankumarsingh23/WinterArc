import type { Report, Source } from './reporting'

/** Which department prints an excerpt the owner selected, and which figures belong to which page. Shared by every layout. */
export const sectionFor: Partial<Record<Source['kind'], Report['id']>> = {
  journal: 'editorial',
  brainExcerpt: 'ideas',
  lifeExcerpt: 'life',
  commonplace: 'literary',
  openedLetter: 'letters',
  interview: 'letters',
  prediction: 'letters',
  review: 'cinema',
  videoTakeaway: 'cinema',
  health: 'vitality',
  photo: 'photographs',
}
export const overviewKeys = new Set([
  'pages',
  'books',
  'films',
  'series',
  'videos-watched',
  'solves',
  'study',
  'workouts',
  'photos',
])
export const deskKeys: Partial<Record<Report['id'], string[]>> = {
  creativity: ['creative-sessions'],
  people: ['people-moments', 'people-celebrations', 'people-shared', 'people-gratitude', 'people-heritage'],
  practical: ['practical-cases', 'practical-transitions', 'practical-checklists', 'practical-service'],
  career: ['career-achievements', 'career-credentials', 'career-projects'],
  money: ['money-records', 'money-budgets'],
  travel: ['travel-days'],
  dreams: ['dreams-fulfilled'],
  life: ['life-milestones', 'life-chapters-start', 'life-chapters-end'],
  ideas: ['brain-notes', 'brain-ideas', 'brain-decisions'],
  literary: ['reading-time', 'chapters'],
  cinema: ['screenings', 'rewatches', 'watch-time'],
  coding: ['attempts', 'legacy', 'contests'],
  intellectual: ['domains', 'mastery', 'evidence'],
  vitality: ['sports', 'activity-time'],
  photographs: ['photo-days'],
  arcs: ['arcs-start', 'arcs-close', 'milestones'],
  letters: ['letter-written', 'letter-opened'],
}
