import { schemas, type WinterDB } from '../../core/database'
import { stampRow } from '../../core/identity'
import { months, syllabus } from './syllabus'
import type { Goal } from './repository'

async function loadCover(number: number) {
  const response = await fetch(
    import.meta.env.BASE_URL + 'reading-2027/' + number + '.jpg',
  )
  const blob = await response.blob()
  if (!response.ok || !blob.type.startsWith('image/'))
    throw Error('Could not load the book covers. Try again when connected.')
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

export async function importPlan(db: WinterDB, cover = loadCover) {
  const images = await Promise.all(syllabus.map((_, i) => cover(i + 1)))
  const books = syllabus.map((book, i) => {
    const month = i < 18 ? Math.floor(i / 3) : 6 + Math.floor((i - 18) / 2)
    const number = String(i + 1).padStart(2, '0')
    return schemas.books.parse({
      ...stampRow('expansion-2027-book-' + number),
      ...book,
      start: '2027-' + String(month + 1).padStart(2, '0') + '-01',
      total: 0,
      current: 0,
      starting: 0,
      status: 'Planned',
      tags: [
        '2027',
        months[month].title.split(' — ')[0],
        'Reading order ' + number,
      ],
      image: images[i],
    })
  })
  const goals: Goal[] = []
  function goal(
    key: string,
    title: string,
    kind: Goal['kind'],
    target: number,
    start = '2027-01-01',
    end = '2027-12-31',
  ) {
    goals.push(
      schemas.readingGoals.parse({
        ...stampRow('expansion-2027-' + key + '-' + kind),
        title,
        kind,
        target,
        start,
        end,
      }),
    )
  }
  goal('year', '2027 — The Year of Intellectual Expansion', 'books', 30)
  goal('year', '2027 — The 9,000 Page Journey', 'pages', 9000)
  goal('year', '2027 — The Consistent Reader', 'days', 300)
  goal('year', '2027 — Time Invested in Knowledge', 'minutes', 15000)
  const quarters = [
    'Building the Foundations',
    'Preparing for the Real World',
    'Thinking Like a Builder',
    'Becoming a Wiser Human',
  ]
  quarters.forEach((title, i) =>
    goal(
      'q' + (i + 1),
      'Q' + (i + 1) + ' — ' + title,
      'books',
      i < 2 ? 9 : 6,
      '2027-' + ['01', '04', '07', '10'][i] + '-01',
      '2027-' + ['03-31', '06-30', '09-30', '12-31'][i],
    ),
  )
  months.forEach(({ title, last }, i) => {
    const month = '2027-' + String(i + 1).padStart(2, '0')
    const count = i < 6 ? 3 : 2
    goal(month, title, 'books', count, month + '-01', month + '-' + last)
    goal(
      month,
      title + ' · Pages',
      'pages',
      count * 300,
      month + '-01',
      month + '-' + last,
    )
  })
  const shelf = db.rows('books')
  const targets = db.rows('readingGoals')
  const normalize = (value: string) =>
    value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  await db.transaction('rw', [shelf, targets], async () => {
    const existing = await shelf.toArray()
    const saved = await targets.toArray()
    await shelf.bulkAdd(
      books.filter(
        (book) =>
          !existing.some(
            (row) =>
              row.id === book.id ||
              (normalize(row.title) === normalize(book.title) &&
                (!row.author ||
                  normalize(row.author) === normalize(book.author))),
          ),
      ),
    )
    await targets.bulkAdd(
      goals.filter(
        (goal) =>
          !saved.some(
            (row) =>
              row.id === goal.id ||
              (row.kind === goal.kind &&
                row.start === goal.start &&
                row.end === goal.end &&
                normalize(row.title) === normalize(goal.title)),
          ),
      ),
    )
  })
}
