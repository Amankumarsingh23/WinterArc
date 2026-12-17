// Exact money and decimal arithmetic for MoneyOS.
// Authoritative amounts are integers in a currency's minor unit (paise for INR).
// Fractional quantities (fund units, grams, rates) are decimal strings handled with BigInt.

export const currencies: Record<string, { symbol: string; digits: number }> = {
  INR: { symbol: '₹', digits: 2 },
  USD: { symbol: '$', digits: 2 },
  EUR: { symbol: '€', digits: 2 },
  GBP: { symbol: '£', digits: 2 },
  AED: { symbol: 'AED ', digits: 2 },
  SGD: { symbol: 'S$', digits: 2 },
  CAD: { symbol: 'C$', digits: 2 },
  AUD: { symbol: 'A$', digits: 2 },
  CHF: { symbol: 'CHF ', digits: 2 },
  JPY: { symbol: '¥', digits: 0 },
}
export const currencyCode = /^[A-Z]{3}$/
export const digitsOf = (currency: string) => currencies[currency]?.digits ?? 2
export const symbolOf = (currency: string) => currencies[currency]?.symbol ?? currency + ' '

/** Adds integer minor amounts and refuses results beyond the exact integer range. */
export function add(...values: number[]) {
  let total = 0
  for (const value of values) {
    if (!Number.isSafeInteger(value)) throw Error('Amount is not an exact whole number of minor units.')
    total += value
    if (!Number.isSafeInteger(total)) throw Error('Amount exceeds the exact range.')
  }
  return total
}
export const sum = (values: Iterable<number>) => add(...values)
export const negate = (value: number) => (value === 0 ? 0 : -value)

function grouped(digits: string, indian: boolean) {
  if (!indian) return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  if (digits.length <= 3) return digits
  const last = digits.slice(-3)
  return digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last
}

/** Formats minor units exactly; INR uses lakh/crore grouping. */
export function format(minor: number, currency = 'INR', options: { sign?: boolean; whole?: boolean } = {}) {
  if (!Number.isSafeInteger(minor)) throw Error('Amount is not exact.')
  const digits = digitsOf(currency)
  const negative = minor < 0
  const text = String(Math.abs(minor)).padStart(digits + 1, '0')
  const whole = text.slice(0, text.length - digits)
  const fraction = digits ? text.slice(-digits) : ''
  const body = grouped(whole, currency === 'INR') + (fraction && !(options.whole && /^0+$/.test(fraction)) ? '.' + fraction : '')
  return (negative ? '−' : options.sign && minor > 0 ? '+' : '') + symbolOf(currency) + body
}

/**
 * Parses a human or bank-statement amount into minor units without floating point.
 * Accepts Indian or international grouping, currency symbols, parentheses and Cr/Dr suffixes.
 */
export function parseAmount(input: string, currency = 'INR') {
  let text = String(input).normalize('NFKC').trim()
  if (!text) throw Error('Enter an amount.')
  let negative = false
  if (/^\(.*\)$/.test(text)) { negative = true; text = text.slice(1, -1).trim() }
  const suffix = text.match(/\s*(cr|dr)\.?$/i)
  if (suffix) { if (suffix[1].toLowerCase() === 'dr') negative = !negative; text = text.slice(0, suffix.index).trim() }
  text = text.replace(/^(₹|rs\.?|inr|\$|€|£|¥)\s*/i, '').replace(/^[A-Z]{3}\s+/, '')
  if (/^[-−]/.test(text)) { negative = !negative; text = text.slice(1).trim() }
  else if (text.startsWith('+')) text = text.slice(1).trim()
  text = text.replace(/^(₹|rs\.?|inr|\$|€|£|¥)\s*/i, '')
  if (!/^\d{1,3}(,\d{2,3})*(\.\d+)?$|^\d+(\.\d+)?$|^\.\d+$/.test(text)) throw Error('“' + input + '” is not a valid amount.')
  const [whole, fraction = ''] = text.replace(/,/g, '').split('.')
  const digits = digitsOf(currency)
  if (fraction.length > digits && /[1-9]/.test(fraction.slice(digits))) throw Error('Use at most ' + digits + ' decimal places for ' + currency + '.')
  const minor = Number(BigInt((whole || '0') + fraction.slice(0, digits).padEnd(digits, '0')))
  if (!Number.isSafeInteger(minor)) throw Error('Amount exceeds the exact range.')
  return negative ? negate(minor) : minor
}

/** Minor units as a plain decimal string for forms, CSV and JSON (no grouping). */
export function plain(minor: number, currency = 'INR') {
  const digits = digitsOf(currency)
  const text = String(Math.abs(minor)).padStart(digits + 1, '0')
  return (minor < 0 ? '-' : '') + (digits ? text.slice(0, -digits) + '.' + text.slice(-digits) : text)
}

// Decimal quantities: up to 8 fractional digits, scaled BigInt arithmetic.
const scale = 10n ** 8n
export const decimalPattern = /^-?\d{1,15}(\.\d{1,8})?$/
export function decimal(text: string) {
  const value = String(text).trim().replace(/,/g, '')
  if (!decimalPattern.test(value)) throw Error('“' + text + '” is not a decimal with up to 8 places.')
  const negative = value.startsWith('-')
  const [whole, fraction = ''] = value.replace('-', '').split('.')
  const scaled = BigInt(whole) * scale + BigInt(fraction.padEnd(8, '0'))
  return negative ? -scaled : scaled
}
export function decimalText(value: bigint) {
  const negative = value < 0n
  const abs = negative ? -value : value
  const fraction = String(abs % scale).padStart(8, '0').replace(/0+$/, '')
  return (negative ? '-' : '') + String(abs / scale) + (fraction ? '.' + fraction : '')
}
export const addDecimal = (...values: string[]) => decimalText(values.reduce((a, v) => a + decimal(v), 0n))

/** Rounds half away from zero when dividing BigInts. */
function divide(numerator: bigint, denominator: bigint) {
  if (denominator === 0n) throw Error('Division by zero.')
  const negative = (numerator < 0n) !== (denominator < 0n)
  const n = numerator < 0n ? -numerator : numerator, d = denominator < 0n ? -denominator : denominator
  const q = (n * 2n + d) / (2n * d)
  return negative ? -q : q
}
/** units × price per unit (price in major currency units) → minor units, exactly rounded. */
export function valueOf(units: string, price: string, currency = 'INR') {
  const minor = divide(decimal(units) * decimal(price) * 10n ** BigInt(digitsOf(currency)), scale * scale)
  const result = Number(minor)
  if (!Number.isSafeInteger(result)) throw Error('Value exceeds the exact range.')
  return result
}
/** Proportional share of an amount: amount × part / whole, rounded exactly. */
export function share(amount: number, part: string, whole: string) {
  return Number(divide(BigInt(amount) * decimal(part), decimal(whole)))
}
/** Converts with an explicitly recorded rate (quote per base unit). */
export function convert(minor: number, from: string, to: string, rate: string) {
  const shift = 10n ** BigInt(digitsOf(to)), unshift = 10n ** BigInt(digitsOf(from))
  return Number(divide(BigInt(minor) * decimal(rate) * shift, unshift * scale))
}

// Calendars
export const monthOf = (date: string) => date.slice(0, 7)
/** Indian financial year label, e.g. FY2027-28 for 1 April 2027 – 31 March 2028. */
export function financialYear(date: string) {
  const year = Number(date.slice(0, 4)), month = Number(date.slice(5, 7))
  const start = month >= 4 ? year : year - 1
  return 'FY' + start + '-' + String((start + 1) % 100).padStart(2, '0')
}
export function financialYearRange(label: string) {
  const start = Number(label.slice(2, 6))
  return { from: start + '-04-01', to: start + 1 + '-03-31' }
}
export function addMonths(month: string, n: number) {
  const index = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + n
  return String(Math.floor(index / 12)).padStart(4, '0') + '-' + String((index % 12) + 1).padStart(2, '0')
}
export function lastDay(month: string) {
  const [y, m] = month.split('-').map(Number)
  return month + '-' + String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')
}
export function months(from: string, to: string) {
  const out: string[] = []
  for (let m = monthOf(from); m <= monthOf(to) && out.length < 1200; m = addMonths(m, 1)) out.push(m)
  return out
}
