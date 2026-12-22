import { expect, it } from 'vitest'
import { isbnOf } from './Lookup'

it('validates ISBN checksums before sending a search', () => {
  expect(isbnOf('ISBN-10: 0-8044-2957-x')).toBe('080442957X')
  expect(isbnOf('978-0-306-40615-7')).toBe('9780306406157')
  expect(isbnOf('9780306406158')).toBe('')
  expect(isbnOf('0804429571')).toBe('')
})
