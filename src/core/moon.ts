/** The real phase of the moon that evening, in eighths: 0 is new and 4 is full. Counted from the new moon of 6 January 2000. */
export function moonOn(date: string): number {
  const age =
    ((Date.parse(date + 'T14:30:00Z') - Date.parse('2000-01-06T18:14:00Z')) /
      864e5 /
      29.530588853) %
    1
  return Math.round((age < 0 ? age + 1 : age) * 8) % 8
}
