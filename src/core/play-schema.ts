import {z} from 'zod'
import {historicalDate,historicalBounds} from './life-schema'
const id=z.string().min(1).max(255)
const short=z.string().trim().min(1).max(240)
const prose=z.string().max(20000).optional()
export const interests=['Curious','Exploring','Active','Paused','Retired'] as const
export const phases=['Idea','In progress','Completed','Paused','Unfinished','Abandoned'] as const
export const notes=['Interest','Milestone','Draft','Progress','Observation','Discovery'] as const
const entry=z.object({id,date:historicalDate,kind:z.enum(notes),text:z.string().trim().min(1).max(20000)})
const common={
 id,created:z.iso.datetime(),updated:z.iso.datetime(),title:short,
 arcId:id.optional(),skillId:id.optional(),brainId:id.optional(),lifeId:id.optional(),dreamId:id.optional(),placeId:id.optional(),journeyId:id.optional(),bookId:id.optional(),mediaId:id.optional(),activityId:id.optional(),
 photoIds:z.array(id).max(40).optional(),reflection:prose
}
const catalogue={...common,category:short,description:prose,motivation:prose,resources:prose,tags:z.array(short).max(40)}
const log={start:historicalDate.optional(),end:historicalDate.optional(),entries:z.array(entry),days:z.array(z.iso.date()),hobbyId:id.optional(),lessons:prose}
type Log={start?:string;end?:string;entries:{date:string}[]}
export function days(r:Log){
 return [...new Set([r.start,...r.entries.map(e=>e.date),r.end].filter((d):d is string=>d?.length===10))]
}
function consistent(r:Log & {days:string[]}){
 return (!r.start||!r.end||historicalBounds(r.start).from<=historicalBounds(r.end).to)&&JSON.stringify(days(r))===JSON.stringify(r.days)
}
export const playSchemas={
 hobbies:z.object({...catalogue,status:z.enum(interests),discovered:historicalDate.optional(),goals:prose,entries:z.array(entry)}),
 creativeProjects:z.object({...catalogue,...log,status:z.enum(phases),selected:z.boolean()}).refine(consistent,'Check creation and completion dates.'),
 experiments:z.object({...common,...log,hypothesis:prose,approach:prose,results:prose,conclusion:prose,habit:prose,sessionId:id.optional()}).refine(consistent,'Check experiment dates.'),
 hobbySessions:z.object({...common,hobbyId:id,projectId:id.optional(),date:z.iso.date(),minutes:z.number().int().positive().max(1440).optional()})
}
