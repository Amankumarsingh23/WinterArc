import {schemas,type Row,type WinterDB} from '../../core/database'
import {days} from '../../core/play-schema'
import {historicalBounds} from '../../core/life-schema'
export const root='/atlas/playground'
export const rooms={hobbies:'Hobby Room',creativeProjects:'Creative Studio',experiments:'Experiment Lab',hobbySessions:'Sessions'}
export type Kind=keyof typeof rooms
export type Item={ [K in Kind]:Row<K>&{table:K} }[Kind]
export type Entry=Row<'hobbies'>['entries'][number]
export const url=(k:string,id?:string)=>root+'/'+k+(id?'/'+encodeURIComponent(id):'')
export const links={
 arcId:['arcs','Arc Hall','arcs/arc'],skillId:['skills','Skill Universe','skills/concepts'],brainId:['brainEntries','Second Brain','second-brain/note'],dreamId:['dreams','Before 30','before-30/edit'],lifeId:['lifeEntries','Life in Chapters','chapters/entry'],placeId:['places','Explorer place','explorer/place'],journeyId:['journeys','Journey','explorer/journey'],bookId:['books','Library','library/book'],mediaId:['media','Cinema','cinema/title'],activityId:['activities','Arc activity','arcs/journal']
} as const
export const fields=Object.keys(links) as (keyof typeof links)[]
export async function save(db:WinterDB,table:Kind,input:Record<string,unknown>,version?:string){
const row=schemas[table].parse(table==='experiments'||table==='creativeProjects'?prepare(input):input)
await db.transaction('rw',[...Object.keys(rooms),'memories',...fields.map(k=>links[k][0])],async()=>{
const old=await db.rows(table).get(row.id)
if(old?.updated!==version)throw Error('This record changed elsewhere. Reopen it before saving.')
if(old&&'hypothesis' in old&&old.hypothesis&&'hypothesis' in row&&row.hypothesis!==old.hypothesis)throw Error('Keep the original hypothesis.')
for(const key of fields){
const id=row[key]
if(id&&id!==old?.[key]&&!await db.rows(links[key][0]).get(id))throw Error('Missing '+links[key][1])
}
if('hobbyId' in row&&row.hobbyId&&!await db.rows('hobbies').get(row.hobbyId))throw Error('Choose a saved hobby.')
if('projectId' in row&&row.projectId&&!await db.rows('creativeProjects').get(row.projectId))throw Error('Missing project.')
if('sessionId' in row&&row.sessionId&&!await db.rows('hobbySessions').get(row.sessionId))throw Error('Missing session.')
if((await db.rows('memories').bulkGet((row.photoIds??[]).filter(id=>!old?.photoIds?.includes(id)))).some(r=>!r))throw Error('Missing photograph.')
await db.rows(table).put(row)
})
return row.id
}
export function prepare(input:Record<string,unknown>){
return {...input,days:days({...input,entries:(input.entries??[]) as Entry[]})}
}
export async function read(db:WinterDB){
const rows=await Promise.all((Object.keys(rooms) as Kind[]).map(async table=>(await db.rows(table).toArray()).map(r=>({...r,table}) as Item)))
return rows.flat().sort((a,b)=>b.updated.localeCompare(a.updated))
}
export function when(r:Item){
return r.table==='hobbies'?r.discovered:r.table==='hobbySessions'?r.date:r.end||r.start
}
export type Moment={r:Item,date:string,label:string,text?:string}
export function timeline(rows:Item[],from='',to=''){
const out:Moment[]=[]
for(const r of rows){
function add(date:string|undefined,label:string,text?:string){
if(!date)return
const span=historicalBounds(date)
if((!from||span.from>=from)&&(!to||span.to<=to))out.push({r,date,label,text})
}
if(r.table==='hobbySessions')add(r.date,'Session',r.reflection)
else{
if(r.table==='hobbies')add(r.discovered,'Discovered')
else {add(r.start,'Started');add(r.end,r.table==='creativeProjects'&&r.status==='Completed'?'Completed':'Ended')}
for(const e of r.entries)add(e.date,e.kind,e.text)
}
}
return out.sort((a,b)=>b.date.localeCompare(a.date))
}
export function wrapped(events:Moment[]){
const hobbies=new Set<string>(),projects=new Set<string>()
let sessions=0,completed=0
for(const {r,label} of events){
if(r.table==='hobbies')hobbies.add(r.id)
else if(r.hobbyId)hobbies.add(r.hobbyId)
if(r.table==='hobbySessions'){sessions++;if(r.projectId)projects.add(r.projectId)}
if(r.table==='creativeProjects'){projects.add(r.id);if(label==='Completed')completed++}
}
return {'Hobbies explored':hobbies.size,'Sessions documented':sessions,'Projects attempted':projects.size,'Creations completed':completed}
}
