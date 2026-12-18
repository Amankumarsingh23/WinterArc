import { layouts, photo, photoIds } from './editorial-seed'

/** Eight fictional editions, one for each kind of page the press must set well. Every word is invented. */
const T = (n: number) => Array.from({ length: n }, (_, i) => [
  'The path along the shore is eleven hundred steps from the gate to the last bench. I counted them once and then had to count them again, because the first number had seemed too neat to belong to a real place.',
  'What I remember of the afternoon is mostly its order. A page, then a pause, then another page. The book did not hurry, and so for an hour neither did I.',
  'There is a kind of work that leaves nothing to point at. The notes from this week are like that: a column of small corrections, each one the width of a word.',
  'By the time the lamps came on the tide had turned, and the boats that had been leaning all day stood up again without any fuss.',
][i % 4]).join('\n\n')

export const specimens: Record<string, { paper: string; row: Record<string, unknown> }> = {
  'daily-gazette': { paper: 'A4', row: {
    purpose: 'daily', number: 'G 2031-05-11', format: 'Brief', period: { from: '2031-05-11', to: '2031-05-11' }, headline: 'A Sunday with one good film in it', subtitle: 'Twenty pages, and an evening at the pictures',
    coverStory: 'The morning went to reading and the evening to Northbound. In between there was rain, or so I remember it; Atlas only knows about the pages.',
    sections: ['editorial', 'literary', 'cinema', 'intellectual', 'coding', 'vitality', 'photographs', 'back'], back: 'Tomorrow: the other half of chapter four.',
  } },
  'sunday-edition': { paper: 'A4', row: {
    purpose: 'sunday', number: 'W 2031-05-05', period: { from: '2031-05-05', to: '2031-05-11' }, headline: 'The week the maps came out', subtitle: 'Four sittings, one screening, and a plan for the hills', byline: 'From the editor’s desk',
    coverStory: T(5), cover: 'p1', photoOrder: ['p1', 'p2'], selections: [photo('p1'), photo('p2')], captions: { [photo('p1')]: 'The shore path, early', [photo('p2')]: 'The same path, two days later' },
    sections: ['numbers', 'editorial', 'literary', 'cinema', 'intellectual', 'coding', 'vitality', 'photographs', 'back'], layout: { ...layouts.broadsheet, hero: 'Beside' },
    articles: [
      { id: 'n1', title: 'Halfway marker reached', body: 'The arc passed its midpoint on Saturday.', sensitive: false, kind: 'brief', department: 'editorial', nature: 'Fact' },
      { id: 'n2', title: 'New shelf ordered', body: 'It should hold the atlases, if the atlases agree to it.', sensitive: false, kind: 'brief', department: 'editorial', nature: 'Fact' },
      { id: 'q1', title: 'Pull quote', body: 'A queue is a promise about order.', sensitive: false, kind: 'quote', department: 'literary', attribution: 'Fictional Systems, commonplace note' },
      { id: 'r1', title: 'On going slowly', deck: 'A small defence of the twenty-page day', body: T(3), sensitive: true, kind: 'reflection', department: 'editorial', nature: 'Reflection' },
    ], back: 'Next week: the hills, weather permitting.',
  } },
  'photo-feature': { paper: 'A4', row: {
    purpose: 'travel', number: 'T 2031-05-06', period: { from: '2031-05-06', to: '2031-05-20' }, headline: 'Along the shore, and back by the same road', subtitle: 'Eight studies of one coast', coverStory: T(3), cover: 'p1', layout: layouts.journal,
    photoOrder: [...photoIds], selections: photoIds.map(photo), captions: Object.fromEntries(photoIds.map((p, i) => [photo(p), ['The shore path, early', 'Haze over the second bay', 'Low sun, long shadows', 'Green water after rain', 'The last light', 'Upright: the cliff stair', 'Upright: the old mast', 'Upright: reeds'][i]])),
    crops: { p2: { shape: 'Wide', x: 50, y: 40 } }, sections: ['editorial', 'travel', 'photographs', 'back'],
    articles: [
      { id: 'e1', title: 'Five mornings', deck: 'The same walk, from the gate to the last bench', body: 'I took these on five different mornings and put them in the order of the light, not of the calendar.', sensitive: true, kind: 'essay', department: 'photographs', nature: 'Reflection', photos: ['p2', 'p6', 'p3', 'p4', 'p7'] },
      { id: 'f1', title: 'Reeds', body: 'Nobody planted them. They arrived, and then they were the edge of the path.', sensitive: true, kind: 'photo', department: 'photographs', nature: 'Creative', photos: ['p8'] },
    ], back: 'Pack fewer shirts and one more notebook.',
  } },
  'monthly-chronicle': { paper: 'Letter', row: {
    purpose: 'monthly', kind: 'Monthly', number: 'M 2031-05', period: { from: '2031-05-01', to: '2031-05-31' }, comparison: { from: '2031-04-01', to: '2031-04-30' }, headline: 'A month that finished what it started', subtitle: 'One long book closed, three films, and a marker passed', coverStory: T(6),
    cover: 'p4', photoOrder: ['p4', 'p3', 'p5'], selections: [photo('p4'), photo('p3'), photo('p5')], captions: { [photo('p4')]: 'Green water after rain', [photo('p3')]: 'Low sun, long shadows', [photo('p5')]: 'The last light' },
    sections: ['numbers', 'editorial', 'literary', 'cinema', 'coding', 'intellectual', 'vitality', 'photographs', 'arcs', 'historical', 'back'], edits: { vitality: 'Five sessions, all before breakfast. I did not write down how they felt.' },
    articles: [
      { id: 't1', title: 'The month by date', body: '', sensitive: false, kind: 'timeline', department: 'editorial', nature: 'Fact', entries: [{ label: '4 May', text: 'First of four screenings.' }, { label: '10 May', text: 'Halfway marker.' }, { label: '27 May', text: 'Consensus marked as understood.' }, { label: '31 May', text: 'Fictional Systems finished.' }] },
      { id: 's1', title: 'Fictional Systems', deck: 'Four hundred and eighty pages about waiting your turn', body: T(2), sensitive: true, kind: 'spotlight', department: 'literary', nature: 'Reflection', evidence: [{ label: 'Fictional Systems', source: 'book:b1' }] },
      { id: 'g1', title: 'Counted in May', body: '', sensitive: false, kind: 'figures', department: 'coding', figures: ['solves', 'films', 'workouts'] },
    ], back: 'June is for the atlases.',
  } },
  'intellectual-review': { paper: 'A4', row: {
    purpose: 'intellectual', number: 'I 2031-05-01', period: { from: '2031-05-01', to: '2031-05-31' }, headline: 'What a queue knows', subtitle: 'Notes on order, waiting and agreement', byline: 'An essay', coverStory: T(11), layout: layouts.literary, credits: { front: { nature: 'Reflection' } },
    sections: ['editorial', 'literary', 'intellectual', 'coding', 'numbers', 'back'],
    articles: [
      { id: 'q1', title: 'Pull quote', body: 'A queue is a promise about order.', sensitive: false, kind: 'quote', department: 'literary', attribution: 'Commonplace, 9 May 2031' },
      { id: 'i1', title: 'Consensus, in plain words', body: T(4), sensitive: true, kind: 'article', department: 'intellectual', nature: 'Interpretation', origin: 'External draft', evidence: [{ label: 'Consensus', source: 'concept:k1' }] },
      { id: 'b1', title: 'Terms', body: '', sensitive: false, kind: 'facts', department: 'intellectual', nature: 'Fact', entries: [{ label: 'Quorum', text: 'Enough of the group to speak for it.' }, { label: 'Lease', text: 'A promise with an end date.' }] },
    ],
  } },
  'collectors-edition': { paper: 'A4', row: {
    purpose: 'era', number: 'E 2030-11-01', format: 'Collector', period: { from: '2030-11-01', to: '2031-05-31' }, headline: 'The shore years', subtitle: 'Seven months by the water, set down before they blur', coverStory: T(9), cover: 'p5', layout: layouts.collector,
    photoOrder: [...photoIds], selections: photoIds.map(photo), captions: { [photo('p5')]: 'The last light', [photo('p6')]: 'The cliff stair' },
    sections: ['editorial', 'life', 'numbers', 'photographs', 'literary', 'cinema', 'intellectual', 'coding', 'vitality', 'arcs', 'back'],
    articles: [
      { id: 'l1', title: 'To whoever reads this later', byline: 'The editor', body: T(4), sensitive: true, kind: 'letter', department: 'editorial', nature: 'Reflection' },
      { id: 'm1', title: 'Finished the first notebook', body: 'Two hundred pages, of which perhaps forty are worth reading.', sensitive: true, kind: 'milestone', department: 'life', nature: 'Fact' },
      { id: 'c1', title: 'Contact sheet', body: '', sensitive: true, kind: 'essay', department: 'photographs', photos: ['p1', 'p2', 'p3', 'p4', 'p6', 'p7', 'p8'], arrangement: 'Contact sheet' },
    ], back: T(2),
  } },
  'sparse-no-photographs': { paper: 'A4', row: {
    purpose: 'custom', number: 'D 2031-02-01', format: 'Brief', period: { from: '2031-02-01', to: '2031-02-28' }, headline: 'A quiet month', coverStory: 'Nothing was written down in February. That is all this page can honestly say.',
    sections: ['numbers', 'editorial', 'literary', 'cinema', 'coding', 'vitality', 'photographs', 'back'],
  } },
  'hindi-english': { paper: 'A3', row: {
    purpose: 'custom', number: 'D 2030-12-01', period: { from: '2030-12-01', to: '2030-12-31' }, headline: 'दिसंबर की धूप, and other small certainties', subtitle: 'एक महीना, दो किताबें और बहुत सारी चाय',
    coverStory: 'सुबह की धूप खिड़की से आकर मेज़ पर ठहर गई। मैंने किताब खोली, दो पन्ने पढ़े, और फिर बाहर देखने लगा। शहर अपनी रफ़्तार में था और मैं अपनी में।\n\nBy evening the same table held two finished books and a cold cup. I have tried to write this half in one language and half in the other, because that is how the month was spoken.\n\nनदी की चिट्ठी पढ़ते हुए लगा कि कुछ बातें केवल इसी भाषा में कही जा सकती हैं। बाकी सब बातें बाद में भी कही जा सकती थीं।\n\n' + T(2),
    sections: ['editorial', 'literary', 'numbers', 'back'], layout: { ...layouts.broadsheet, columns: 3 },
    articles: [
      { id: 'h1', title: 'नदी की चिट्ठी', deck: 'मीरा वर्मा की किताब पर कुछ पंक्तियाँ', body: 'किताब छोटी है और धीरे पढ़ने पर भी जल्दी ख़त्म हो जाती है। इसमें नदी बोलती है, पर अपने बारे में कम और किनारों के बारे में ज़्यादा।\n\nThe translation I keep attempting always loses the second half of the sentence.', sensitive: true, kind: 'reflection', department: 'literary', nature: 'Reflection' },
      { id: 'h2', title: 'Pull quote', body: 'मैं चलती हूँ, इसलिए किनारे ठहरे हुए लगते हैं।', sensitive: false, kind: 'quote', department: 'literary', attribution: 'एक काल्पनिक पंक्ति' },
    ], back: 'नया साल, वही मेज़।',
  } },
}
