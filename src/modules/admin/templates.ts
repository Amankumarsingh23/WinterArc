/**
 * Built-in starting points for the Transition Desk and checklist library. They are generic
 * suggestions, not legal, immigration or employment requirements: every item can be edited,
 * removed or marked not applicable, and nothing here names an employer, a bank or a person.
 */
type Item = { text: string; explanation?: string; materials?: string[]; dependsOn?: number[]; category?: string }
type Kit = { key: string; title: string; kind: 'Transition kit' | 'Checklist' | 'Emergency'; purpose: string; sections: { title: string; items: Item[] }[] }

export const builtInNote = 'A starting point to adapt. Requirements differ by institution, employer, city and country: check official sources for anything that matters.'

const kits: Kit[] = [
  {
    key: 'graduation', title: 'University graduation', kind: 'Transition kit',
    purpose: 'Close out university life tidily and keep the records you will be asked for later.',
    sections: [
      { title: 'Academic records', items: [
        { text: 'Collect degree and academic documents', explanation: 'Provisional certificate, final transcript or grade card, and the degree when issued.', category: 'Academic' },
        { text: 'Note where each academic document is kept', dependsOn: [0], category: 'Academic' },
        { text: 'Request any character, migration or no-dues certificates you may need', explanation: 'Only if your next step asks for them.' },
      ] },
      { title: 'Leaving campus', items: [
        { text: 'Settle hostel, library and department clearances' },
        { text: 'Return borrowed equipment and books' },
        { text: 'Update your correspondence address where it matters', dependsOn: [0] },
      ] },
      { title: 'Afterwards', items: [
        { text: 'Keep a personal copy of key coursework and project reports' },
        { text: 'Record contact references for referees and mentors', explanation: 'Link the people from Inner Circle rather than copying their details.' },
      ] },
    ],
  },
  {
    key: 'first-job', title: 'Joining a first job', kind: 'Transition kit',
    purpose: 'From offer to first payday without scrambling for paperwork.',
    sections: [
      { title: 'Before joining', items: [
        { text: 'Review joining instructions', explanation: 'Read what the employer actually asks for; do not assume a list.' },
        { text: 'Prepare permitted employment documents', explanation: 'Bring only what the employer requests, through the channel they specify.', dependsOn: [0], category: 'Employment' },
        { text: 'Note where the signed offer and agreement are kept', category: 'Employment' },
        { text: 'Arrange accommodation' },
        { text: 'Plan relocation and transportation', dependsOn: [3] },
      ] },
      { title: 'Money and paperwork', items: [
        { text: 'Prepare an initial household budget', explanation: 'Build it in MoneyOS and link the goal here.' },
        { text: 'Review banking and insurance requirements', explanation: 'Record policies in MoneyOS; keep only references here.' },
        { text: 'Understand payslip and tax declarations at a high level', explanation: 'Use official guidance or a qualified adviser for decisions.' },
      ] },
      { title: 'Settling in', items: [
        { text: 'Set up essential household services' },
        { text: 'Record emergency contact references', explanation: 'Point to people in Inner Circle.' },
        { text: 'Complete personal backup and device preparation', explanation: 'Export a fresh Atlas backup and keep it somewhere safe.' },
      ] },
    ],
  },
  {
    key: 'change-employer', title: 'Changing employers', kind: 'Transition kit',
    purpose: 'Leave one role cleanly and start the next one organised.',
    sections: [
      { title: 'Leaving', items: [
        { text: 'Note the notice period and last working day from your own agreement' },
        { text: 'Collect relieving and experience letters when issued', category: 'Employment' },
        { text: 'Return employer equipment and record the handover' },
        { text: 'Note how retirement savings and insurance continue', explanation: 'Record the details in MoneyOS.' },
      ] },
      { title: 'Joining', items: [
        { text: 'Review the new joining instructions' },
        { text: 'Update Career Chronicle with the new chapter' },
      ] },
    ],
  },
  {
    key: 'move-city', title: 'Moving to another city', kind: 'Transition kit',
    purpose: 'Relocation without losing documents, deposits or services along the way.',
    sections: [
      { title: 'Planning', items: [
        { text: 'Set a target moving date' },
        { text: 'Decide what to move, sell, donate or store', explanation: 'Update the Household Registry as you go.' },
        { text: 'Book transport for belongings', dependsOn: [1] },
      ] },
      { title: 'Paperwork', items: [
        { text: 'Request address updates where needed', explanation: 'Track each as an administrative case.' },
        { text: 'Check vehicle and document implications of the move', explanation: 'Rules vary by state; confirm with official sources.' },
        { text: 'Recover deposits from the previous home', explanation: 'Record the refund in MoneyOS when it arrives.' },
      ] },
      { title: 'Arriving', items: [
        { text: 'Set up utilities and internet' },
        { text: 'Note nearby essential services' },
      ] },
    ],
  },
  {
    key: 'new-apartment', title: 'Moving into a new apartment', kind: 'Transition kit',
    purpose: 'A calm move-in, with the condition of the home recorded on day one.',
    sections: [
      { title: 'Agreement', items: [
        { text: 'Read the rental agreement before signing', category: 'Housing' },
        { text: 'Note where the signed agreement is kept', dependsOn: [0], category: 'Housing' },
        { text: 'Record the deposit in MoneyOS and link it here' },
      ] },
      { title: 'Move-in', items: [
        { text: 'Photograph the condition of each room', explanation: 'Keep the photographs in Memory Lane and link them.' },
        { text: 'Note meter readings on the first day' },
        { text: 'Collect and count keys' },
        { text: 'Agree who handles which repairs', explanation: 'Record responsibilities on the residence.' },
      ] },
    ],
  },
  {
    key: 'travel', title: 'International travel preparation', kind: 'Transition kit',
    purpose: 'Documents, money and backups ready before you leave.',
    sections: [
      { title: 'Documents', items: [
        { text: 'Check passport validity against the destination’s rules', explanation: 'Look up the official rule for each country.', category: 'Travel' },
        { text: 'Apply for any visa or permit required', dependsOn: [0], category: 'Travel' },
        { text: 'Note where travel documents will be carried and where copies are kept', category: 'Travel' },
      ] },
      { title: 'Money and insurance', items: [
        { text: 'Plan payment methods and a little local currency' },
        { text: 'Review travel insurance', explanation: 'Record the policy in MoneyOS.' },
      ] },
      { title: 'Before leaving', items: [
        { text: 'Share the itinerary with a trusted person' },
        { text: 'Back up your phone and Atlas' },
      ] },
    ],
  },
  {
    key: 'vehicle', title: 'Purchasing a vehicle', kind: 'Transition kit',
    purpose: 'From choosing a vehicle to the first service, with every document located.',
    sections: [
      { title: 'Buying', items: [
        { text: 'Compare options and total running costs', explanation: 'Plan the purchase as a MoneyOS goal.' },
        { text: 'Inspect the vehicle and its papers before paying', explanation: 'Especially for a second-hand vehicle.' },
        { text: 'Arrange insurance before riding or driving', explanation: 'Record the policy in MoneyOS.', dependsOn: [1] },
      ] },
      { title: 'Documents', items: [
        { text: 'Note where the registration document is kept', category: 'Vehicle' },
        { text: 'Note pollution certificate dates where applicable', category: 'Vehicle' },
        { text: 'Keep your driving licence reference', category: 'Vehicle' },
      ] },
      { title: 'Ownership', items: [
        { text: 'Add the vehicle to the Household Registry' },
        { text: 'Set a maintenance schedule' },
      ] },
    ],
  },
  {
    key: 'household', title: 'Establishing a household', kind: 'Transition kit',
    purpose: 'The first home of your own: services, essentials and routines.',
    sections: [
      { title: 'Services', items: [
        { text: 'Electricity, water and gas connections' },
        { text: 'Internet and mobile' },
        { text: 'Building maintenance contacts' },
      ] },
      { title: 'Essentials', items: [
        { text: 'Basic toolkit and first-aid box' },
        { text: 'Register important appliances with their warranties' },
        { text: 'Write household instructions in the Personal Handbook' },
      ] },
      { title: 'Routines', items: [
        { text: 'Set recurring maintenance for appliances' },
        { text: 'Set up the monthly household budget in MoneyOS' },
      ] },
    ],
  },
  {
    key: 'annual-review', title: 'Annual administrative review', kind: 'Checklist',
    purpose: 'Once a year, a calm look at what might need attention.',
    sections: [
      { title: 'Review', items: [
        { text: 'Documents expiring in the next twelve months' },
        { text: 'Renewals, memberships and subscriptions' },
        { text: 'Open administrative cases' },
        { text: 'Household and vehicle maintenance' },
        { text: 'Emergency references are still accurate' },
        { text: 'A fresh Atlas backup is stored safely' },
      ] },
    ],
  },
  {
    key: 'emergency', title: 'Emergency preparedness', kind: 'Emergency',
    purpose: 'Practical preparation, without storing secrets in Atlas.',
    sections: [
      { title: 'People and places', items: [
        { text: 'Choose emergency contact references from Inner Circle' },
        { text: 'Record where important documents are kept' },
        { text: 'Note essential services near home' },
      ] },
      { title: 'Devices and records', items: [
        { text: 'Make sure device recovery is set up with the device maker', explanation: 'Keep recovery codes in a password manager or a sealed physical place, never in Atlas.' },
        { text: 'Keep an up-to-date Atlas backup outside this browser' },
        { text: 'Write instructions a trusted person would need', explanation: 'Where things are and whom to call, never passwords.' },
      ] },
      { title: 'At home', items: [
        { text: 'First-aid box and torch' },
        { text: 'Know where the main power and water switches are' },
      ] },
    ],
  },
]

/** Built-in templates with deterministic item IDs, so reinstalling never duplicates. `dependsOn` indexes items in the same section. */
export function builtIns() {
  return kits.map((k) => {
    let n = 0
    const sections = k.sections.map((s, si) => {
      const itemIds = s.items.map(() => k.key + '-i' + n++)
      return {
        id: k.key + '-s' + si, title: s.title,
        items: s.items.map((it, ii) => ({ id: itemIds[ii], text: it.text, explanation: it.explanation ?? '', materials: it.materials ?? [], category: it.category ?? '', dependsOn: (it.dependsOn ?? []).map((d) => itemIds[d]) })),
      }
    })
    return { builtIn: k.key, title: k.title, kind: k.kind, purpose: k.purpose, notes: builtInNote, sections }
  })
}
