import { z } from 'zod'
import { schemas } from '../../core/database'
export type Input = Record<string, unknown>
export const limit = 5000,
  bytes = 10 * 1024 * 1024
const cinema = 'Cinema Club',
  library = 'Lifetime Library',
  dsa = 'Algorithm Workshop'
function define(
  world: string,
  name: string,
  columns: string,
  defaults: Input,
  match: string,
  rules: string,
) {
  return {
    world,
    name,
    columns: ['id', 'created', ...columns.split(' ')],
    defaults,
    match: match.split(' '),
    rules,
    version: 1,
    operations: ['insert', 'update', 'export'],
  }
}
const money = 'MoneyOS'
const career = 'Career Chronicle'
const circle = 'Inner Circle'
const admin = 'Life Admin'
const sensitive = ' Life Admin describes your documents and household. When asking an external AI service for help, use fictional examples only: never send real document numbers, addresses, account details, passwords or other confidential records. Rows containing a complete identity, card or account number, a password or a code are refused.'
const adminBase = { refs: [], history: [], archived: false }
const fictional = ' Inner Circle holds information about other people: when asking an external AI service for help, use fictional names and invented details, never real people\'s information.'
export const contracts = {
  moneyAccounts:define(money,'Account catalogue','name kind currency institution mask opened archived interestRate maturity creditLimit notes',{currency:'INR',archived:false,reconciliations:[]},'name institution kind','Kinds describe the account; balances come only from transactions. Import opening balances as ledger entries. mask holds at most the last four characters. Never include passwords, PINs, OTPs or full card or account numbers. creditLimit is in minor units (paise).'),
  moneyTransactions:define(money,'Transaction ledger','date type payee description tags postings rate reverses recurringId compensationId receipts refs arcId notes',{status:'Posted',tags:[],receipts:[],refs:[],revision:0,history:[]},'date postings','postings is a JSON array of balanced lines: {id, accountId or categoryId, amount in minor units (paise), currency, optional holdingId and units}. Each currency must sum to zero. Positive amounts increase assets and expenses; negative amounts increase liabilities and income. A matching date, account and amount is only a possible duplicate and starts on Skip. For bank statements use MoneyOS → Import statement, which maps debit and credit columns for you.'),
  moneyGoals:define(money,'Financial goals','title template target currency targetDate priority status dreamId motivation reflection',{currency:'INR',priority:2,status:'Active',accountIds:[],allocations:[]},'title currency','target is in minor units (paise). Imports create or update goals only; allocate savings inside MoneyOS so one balance never funds two goals.'),
  moneyValuations:define(money,'Manual asset valuations','date accountId holdingId value currency price source notes',{currency:'INR'},'date accountId holdingId','value is the documented total in minor units (paise) on that date, with its source. Never supply estimated historical prices you did not record. Liabilities are not valued.'),
  careerExperiences:define(career,'Professional experiences','type customType organization location workMode start end approximate current roles responsibilities skills shareable reflection',{workMode:'',approximate:false,current:false,roles:[],skills:[],refs:[],history:[],archived:false},'organization type start','type is one of the listed experience types. start and end use YYYY, YYYY-MM or YYYY-MM-DD; set approximate true when dates are remembered rather than documented. roles is a JSON array of role periods {id, title, team, change, start, end, responsibilities}; a promotion is a new period, never a renamed one. Overlapping experiences are allowed. Never include salary: compensation belongs in MoneyOS.'),
  careerProjects:define(career,'Portfolio projects','title experienceId collaboration status start end description responsibilities contribution teamOutcome skills tools challenges outcomes lessons metrics links reflection',{collaboration:'Individual',status:'Active',skills:[],tools:[],metrics:[],links:[],refs:[],history:[],archived:false},'title experienceId start','experienceId must be an existing experience ID. contribution is what you personally did; teamOutcome is what the team achieved. metrics is a JSON array {id, label, value, unit, context, measured, evidence}. links are public URLs only. Never import proprietary code, internal data or client information.'),
  careerAchievements:define(career,'Brag Book achievements','title date experienceId projectId category structure draft hall situation task action result qualitative metrics skills tags evidence feedback reflection',{category:'Technical contribution',structure:'STAR',draft:false,hall:'',metrics:[],skills:[],tags:[],refs:[],history:[],archived:false,terms:[]},'title date experienceId','Each row is one recorded achievement. Matching titles are only possible duplicates and start on Skip: review them yourself. Metrics are optional and must be measured facts with units and context. Use draft true for entries you will enrich later. Never invent outcomes, numbers, recognition or dates.'),
  careerCredentials:define(career,'Certifications & credentials','name issuer type status issued expires verification skills renewal calendar reflection',{type:'Certification',status:'Earned',skills:[],calendar:false,refs:[],history:[],archived:false},'name issuer issued','status is Planned, In progress, Earned, Expired or Retired. expires is YYYY-MM-DD. verification is an optional public verification URL. Never include credential numbers, passwords or identity document numbers.'),
  careerOpportunities:define(career,'Career opportunities','organization role source applied location status historical stages followUp preparation offerEstimate decision rationale reflection',{status:'Considering',historical:false,stages:[],storyIds:[],projectIds:[],refs:[],history:[],archived:false},'organization role applied','Set historical true for past applications. stages is a JSON array {id, name, date, outcome, notes}. offerEstimate is a clearly labelled estimate and is never income; record structured offers in MoneyOS compensation. Rejected, withdrawn and declined opportunities are kept.'),
  adminDocuments:define(admin,'Document catalogue','name category customCategory issuer status issued expires noExpiry location mask renewal people notes',{...adminBase,category:'Other',status:'Active',noExpiry:false,expiry:'',caseIds:[],people:[],versions:[],terms:[]},'name category','A catalogue of what you hold and where it is kept, never the document itself. issued and expires are YYYY, YYYY-MM or YYYY-MM-DD; leave expires empty when unknown and set noExpiry true only for documents that genuinely do not expire. location is a general storage place, such as "Document folder at home". mask is at most the last four letters or digits. people is a | separated list of existing Inner Circle person IDs. Renewal history is added in Life Admin.'+sensitive),
  adminPossessions:define(admin,'Household inventory','name category customCategory brand model acquired acquisition location condition status mask notes',{...adminBase,category:'Other',acquisition:'Purchased',condition:'',status:'In use',people:[],events:[],schedules:[],due:'',transactions:[],terms:[]},'name brand model','No serial numbers: mask holds at most the last four characters. No prices or valuations: purchases belong in MoneyOS and are linked inside Life Admin. acquired may be approximate (YYYY or YYYY-MM). location is general, such as "Bedroom". Lifecycle history, schedules and vehicle details are added in Life Admin.'+sensitive),
  adminMemberships:define(admin,'Renewals: memberships and subscriptions','organization kind type start renewal cadence status ended cancellation location mask notes',{...adminBase,kind:'Membership',cadence:'Yearly',status:'Active',renewals:[]},'organization type','renewal is the next renewal date (YYYY-MM-DD); leave it empty when unknown. Never include amounts: costs and payments stay in MoneyOS. Importing never renews or cancels anything.'+sensitive),
  adminWarranties:define(admin,'Renewals: warranties and service plans','title possessionId kind provider start end coverage location contact status notes',{...adminBase,kind:'Manufacturer warranty',status:'Active',claims:[],extensions:[],transactions:[]},'title possessionId end','possessionId is an existing Household Registry ID, or omitted. end is YYYY-MM-DD. A recorded warranty does not guarantee coverage.'+sensitive),
  adminCases:define(admin,'Administrative cases','title category organization opened status mask contact expected followUp outcome closed lessons',{...adminBase,category:'Other',status:'Planned',documentIds:[],people:[],updates:[],actions:[],terms:[]},'title organization opened','One row per case, as it stands today: status is never inferred. Timeline updates are added in Life Admin. mask holds at most the last four characters of a reference number. expected, followUp and closed are YYYY-MM-DD.'+sensitive),
  adminTemplates:define(admin,'Checklist templates','title kind purpose sections notes',{...adminBase,kind:'Checklist',sections:[],revision:1,builtIn:''},'title kind','sections is a JSON array of {id, title, items: [{id, text, explanation, materials, dependsOn, category}]}; dependsOn lists item IDs in the same template and may not form a cycle. Imports add or update templates only: checklists already started are never changed.'+sensitive),
  circlePeople:define(circle,'People catalogue','displayName preferredName groups birthYear birthMonth birthDay location metWhen metHow interests preferences notes visibility featured deceased died remember birthdayCalendar reminders',{groups:[],self:false,interests:[],visibility:'Normal',featured:false,deceased:false,remember:false,birthdayCalendar:'Generic',reminders:true,aliases:[],distinct:[],history:[],archived:false,terms:[]},'displayName preferredName','Only displayName is required. Names do not identify people: a matching name is only a possible duplicate and starts on Skip. groups is a | separated list of existing relationship group IDs. Birthdays are partial: birthMonth and birthDay without birthYear are fine; never guess a year. metWhen and died use YYYY, YYYY-MM or YYYY-MM-DD. visibility is Normal, Private or Hidden. Never include phone numbers, addresses, government identifiers, medical details or private messages.'+fictional),
  circleOccasions:define(circle,'Important occasions','title kind people recurrence year month day calendar reminders hidden notes',{people:[],recurrence:'Annual',calendar:'Generic',reminders:true,hidden:false,celebrations:[],refs:[],history:[],archived:false},'title month day','Birthdays belong on the person (birthMonth, birthDay), not here. people is a | separated list of existing person IDs. month is required; day and year are optional for Annual occasions; Once needs year, month and day. calendar Generic shows only the kind (for example "Anniversary") in Life Calendar.'+fictional),
  circleHeritage:define(circle,'Heritage stories','kind title body language when era place people storytellerName recorded source reliability ingredients method private',{reliability:'Remembered story',people:[],ingredients:[],private:false,refs:[],history:[],archived:false,terms:[]},'title kind','Write in any language and script; text is kept exactly as given and never translated. reliability distinguishes Documented fact, Remembered story and Uncertain account: when unsure, choose Uncertain account. when uses YYYY, YYYY-MM or YYYY-MM-DD; use era for descriptions such as "before 1947". people is a | separated list of existing person IDs. Never invent historical facts, dates or sources.'+fictional),
  circleGifts:define(circle,'Gift ideas','title people form motivation target budget currency status interests reflection',{form:'Purchase',currency:'INR',status:'Idea',people:[],interests:[],transactions:[],refs:[],history:[],archived:false},'title people','budget is an optional estimate in minor units (paise) and is never spending: link actual purchases to MoneyOS transactions inside Inner Circle. Experiences, handmade gifts, letters and acts of kindness are welcome.'+fictional),
  circleGratitude:define(circle,'Gratitude entries','title people date what why reflection',{people:[],refs:[],history:[],archived:false},'title date','date is optional and may be approximate (YYYY or YYYY-MM). people is a | separated list of existing person IDs. Gratitude is never scored or reciprocal.'+fictional),
  hobbies:define('Playground','Hobby catalogue','title category status discovered tags motivation reflection',{status:'Curious',entries:[],tags:[]},'title category','Category is free text. Use YYYY, YYYY-MM or YYYY-MM-DD for discovered. No sessions or interest entries.'),
  creativeProjects:define('Playground','Creative project ideas','title category tags motivation reflection',{status:'Idea',entries:[],days:[],tags:[],selected:false},'title category','Category is a free-text medium. Imports add ideas only. Existing progress and gallery choices stay intact.'),
  places:define('Explorer','Places & travel wishlist','title category country region city address latitude longitude status motivation description tags favorite local home source rating reflection arcId',{status:'Wishlist',tags:[],favorite:false,local:false,home:false,archived:false},'title country region city','Category is free text. Supply both decimal coordinates or neither. Local marks everyday destinations, home marks residences. A status alone creates no visits or passport stamps.'),
  media: define(
    cinema,
    'Catalogue & watchlist',
    'title type year status genre language country creator videoCategory runtime seasons tags favorite priority reference rating completed review arcId',
    { status: 'Watchlist' },
    'title type year',
    'reference is a source URL. YouTube Video requires a video link. runtime is minutes. Catalogue status creates no screenings.',
  ),
  watch: define(
    cinema,
    'Historical screenings',
    'mediaId date minutes episodes season episode episodeIds outcome rewatch spoilers notes arcId',
    {},
    'mediaId date season episode',
    'Use existing mediaId. Only supply known viewing activity.',
  ),
  books: define(
    library,
    'Books & wishlist',
    'title author edition isbn category start status genre total starting current completed tags collections recommendedBy priority description rating notes reflection arcId',
    { author: '', status: 'Planned', total: 0, starting: 0, current: 0 },
    'title author edition',
    'start is the required catalogue or planned start date. Planned is wishlist. total 0 means unknown. starting and current are bookmarks, not pages read. Use JSON arrays for collections. Full ZIP backups include covers, editions, journeys and linked study notes.',
  ),
  readingGoals: define(
    library,
    'Reading goals',
    'title kind start end target bookId',
    {},
    'title kind start end bookId',
    'For kind book supply an existing bookId and target 1. Other goals count completed books, pages read, distinct reading days or minutes read within the inclusive date range.',
  ),
  reading: define(
    library,
    'Historical reading',
    'bookId journeyId date from to pages pagesRecorded position chapters minutes concepts notes arcId',
    { chapters: [] },
    'bookId date from to pages position',
    'from and to are bookmark positions. pages is independent. reread keeps the bookmark, set moves it, advance moves forward. For unknown pages explicitly use pagesRecorded false with pages 0. A journeyId must belong to this book. For exact timer intervals use a full ZIP backup.',
  ),
  problems: define(
    dsa,
    'Problem bank',
    'title platform externalId url rating difficulty tags patternIds conceptIds status favourite source review revision recall notes solution code',
    {
      tags: [],
      patternIds: [],
      conceptIds: [],
      status: 'To try',
      favourite: false,
    },
    'title platform',
    'externalId identifies a platform problem. rating is platform difficulty. review is a date. patternIds and conceptIds point to existing patterns and skills.',
  ),
  attempts: define(
    dsa,
    'Historical attempts',
    'problemId date occurred arcId roadmapId contestId minutes outcome guidance language approach mistakes revisionNotes revision upsolved submission',
    {},
    'problemId date outcome occurred',
    'Use existing problemId and unique submission key when available (Codeforces:123 for submission 123). Never convert aggregate counts to solves.',
  ),
}
export type Kind = keyof typeof contracts
export const kinds = Object.keys(contracts) as Kind[]
export const privateFields = new Set(
  'address latitude longitude motivation reflection preferences feedback offerEstimate rationale notes review solution code approach mistakes revisionNotes concepts description receipts mask institution'.split(
    ' ',
  ),
)
/** Life Admin columns left out of exports unless private fields are included. Scoped so other worlds' exports are unchanged. */
const adminPrivate = new Set(['location', 'contact', 'cancellation', 'lessons', 'outcome', 'coverage'])
// A document's `renewal` is a private procedure note; a membership's `renewal` is its next date.
export const isPrivate = (k: Kind, key: string) => privateFields.has(key) || (k.startsWith('admin') && adminPrivate.has(key)) || (k === 'adminDocuments' && key === 'renewal')
export function fields(k: Kind) {
  const schema = z.toJSONSchema(schemas[k], { io: 'input' })
  return contracts[k].columns.map((key) => {
    const prop = schema.properties?.[key] as z.core.JSONSchema.JSONSchema
    const fallback = contracts[k].defaults[key]
    const type = String(prop.type)
    const desc =
      prop.enum?.join(' | ') ??
      (prop.format === 'date'
        ? 'YYYY-MM-DD'
        : prop.format === 'date-time'
          ? 'UTC ISO timestamp'
          : type === 'array'
            ? 'JSON array or | separated values'
            : (prop.format ?? type))
    const limits = [
      prop.minimum !== undefined ? 'min ' + prop.minimum : '',
      prop.exclusiveMinimum !== undefined ? '> ' + prop.exclusiveMinimum : '',
      prop.maximum !== undefined ? 'max ' + prop.maximum : '',
      prop.maxItems ? 'up to ' + prop.maxItems : '',
      prop.maxLength ? 'max length ' + prop.maxLength : '',
    ].filter(Boolean)
    return {
      key,
      type,
      options: prop.enum,
      description: [
        key.replace(/([A-Z])/g, ' $1').toLowerCase(),
        desc,
        ...limits,
        key === 'id' || key === 'created'
          ? 'automatic unless restoring identity'
          : fallback !== undefined
            ? 'default ' + JSON.stringify(fallback)
            : schema.required?.includes(key)
              ? 'required'
              : 'optional',
      ].join(' · '),
    }
  })
}
export function prompt(k: Kind) {
  const c = contracts[k]
  return [
    'Return only JSON for ' +
      c.world +
      ' / ' +
      c.name +
      ' in this shape: ' +
      JSON.stringify({ version: 1, dataset: k, records: [{}] }),
    'Use these exact headers and meanings:',
    ...fields(k).map((f) => f.key + ': ' + f.description),
    c.rules,
    'Dates YYYY-MM-DD. IDs must match existing references exactly. Omit missing optional fields. Skip incomplete rows missing required facts. Never invent dates, ratings, sessions, achievements, IDs, minutes, reviews or completions.',
  ].join('\n')
}
