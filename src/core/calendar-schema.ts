import { z } from 'zod'

export const calendarWorlds = [
  'Library',
  'Cinema',
  'Memory Lane',
  'Vitality',
  'Skills',
  'Workshop',
  'Arcs',
  'Journal',
  'Second Brain',
  'Life in Chapters',
  'Time Capsule',
  'Atlas Press',
  'Life Admin', 'Inner Circle', 'Career', 'MoneyOS', 'Playground', 'Explorer',
  'Before 30',
  'Personal calendar',
] as const

export const calendarKinds = [
  'Birthday',
  'Anniversary',
  'Appointment',
  'Milestone',
  'Plan',
  'Reminder',
  'Custom',
] as const
export const calendarStatuses = ['Planned', 'Completed', 'Cancelled'] as const
export const calendarRules = ['Once', 'Weekly', 'Monthly', 'Annual'] as const

export const calendarSchemas = {
  calendarEvents: z
    .object({
      id: z.string().min(1),
      created: z.iso.datetime(),
      updated: z.iso.datetime(),
      title: z.string().trim().min(1).max(240),
      description: z.string().max(20000),
      date: z.iso.date(),
      time: z.iso.time({ precision: -1 }).optional(),
      completed: z.iso.date().optional(),
      until: z.iso.date().optional(),
      kind: z.enum(calendarKinds),
      status: z.enum(calendarStatuses),
      recurrence: z.enum(calendarRules),
      commemorate: z.boolean(),
      milestone: z.string().min(1).optional(),
    })
    .refine(
      (row) => !row.until || row.until >= row.date,
      'The recurrence end precedes the first date.',
    ),
}
