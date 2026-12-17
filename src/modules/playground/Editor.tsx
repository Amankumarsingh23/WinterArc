import {useState,type FormEvent} from 'react'
import {Link,useNavigate,useSearchParams} from 'react-router-dom'
import {useLiveQuery} from 'dexie-react-hooks'
import {ZodError} from 'zod'
import {newId,stampRow} from '../../core/identity'
import {interests,phases,notes} from '../../core/play-schema'
import type {World} from '../../core/practice-ui'
import {Choice,Photos,type Pictures} from '../WorldPhotos'
import {fields,links,save,url,type Entry,type Item,type Kind} from './repository'
const templates={
 Writing:'Who speaks first? What changes by the last line?',
 Drawing:'Subject, materials and a detail to notice',
 Photography:'Theme, light and a place to return to',
 Music:'Instrument, rhythm and the first phrase',
 Cooking:'Ingredients, method and what to taste',
 Software:'Who is it for? What can the smallest prototype do?',
 DIY:'Materials, measurements and a first assembly',
 Other:'What would you like to try?'
}
export function Editor({world,rows,kind,item,pics,done}:{world:World;rows:Item[];kind:Kind;item?:Item;pics:Pictures;done?:()=>void}){
const {db,today}=world
const navigate=useNavigate(),[params]=useSearchParams()
const original=item
const hobby=kind==='hobbies',project=kind==='creativeProjects',lab=kind==='experiments',session=kind==='hobbySessions'
const [draft,set]=useState<Record<string,unknown>>(()=>({tags:[],entries:[],selected:false,category:project?'Other':'',status:hobby?'Curious':'Idea',date:today,hobbyId:params.get('hobby')||undefined,projectId:params.get('project')||undefined,...original}))
const put=(k:string,v:unknown)=>set(old=>({...old,[k]:v}))
const value=(k:string)=>String(draft[k]??'')
const [error,fail]=useState('')
const [template,choose]=useState<keyof typeof templates>('Other')
const [editing,select]=useState('')
const options=useLiveQuery(async()=>Promise.all(fields.map(async k=>{
const items=await db.rows(links[k][0]).toArray()
return items.map(r=>{const x=r as {id:string;title?:string;name?:string};return {id:x.id,title:x.title||x.name||x.id}})
})),[db])
const entries=draft.entries as Entry[]
const current=entries.find(e=>e.id===editing)
const change=(patch:Partial<Entry>)=>put('entries',entries.map(e=>e.id===editing?{...e,...patch}:e))
const [offset,move]=useState(0)
const name=hobby?'hobby':project?'project':lab?'experiment':'session'
async function submit(e:FormEvent<HTMLFormElement>){
e.preventDefault()
try{
const input:Record<string,unknown>={...draft,...stampRow((item as Item | undefined)?.id,(item as Item | undefined)?.created),minutes:value('minutes')?Number(draft.minutes):undefined,tags:Array.isArray(draft.tags)?draft.tags:value('tags').split(',').map(t=>t.trim()).filter(Boolean)}
if(hobby&&original?.table==='hobbies'&&original.status!==input.status)input.entries=[...entries,{id:newId(),date:today,kind:'Interest',text:'Interest changed from '+original.status+' to '+String(input.status)+'.'}]
const id=await save(db,kind,input,(item as Item | undefined)?.updated)
// Editing happens on the record's own URL: close the editor instead of re-navigating,
// which could land after the user has already moved elsewhere.
if(done)done()
else navigate(url(kind,id),{replace:true})
}catch(err){fail(err instanceof ZodError?err.issues.map(i=>i.path.join('.')+' '+i.message).join(' · '):String(err))}
}
function field(key:string,label:string,multi=false,hint=''){
const props={value:value(key),placeholder:hint,onChange:(e:{target:{value:string}})=>put(key,e.target.value||undefined)}
return <label key={key}>{label}{multi?<textarea {...props} rows={3} readOnly={key==='hypothesis'&&!!(original?.table==='experiments'&&original.hypothesis)}/>:<input {...props} list={key==='category'?'pg-categories':undefined} required={['title','category','date'].includes(key)} type={key==='date'?'date':key==='minutes'?'number':'text'} />}</label>
}
function ref(k:string,label:string,table:Kind){return <Choice label={label} value={value(k)} items={rows.filter(r=>r.table===table)} onChange={v=>put(k,v||undefined)}/>}
return <form onSubmit={submit} className="pg-panel">
<h2>{original?'Edit':'New'} {name}</h2>
<datalist id="pg-categories">{[...new Set(rows.filter(r=>r.table===kind&&'category' in r).map(r=>'category' in r?r.category:''))].slice(0,60).map(c=><option key={c} value={c}/>)}</datalist>
{project&&<label>Starting template<select value={template} onChange={e=>{choose(e.target.value as keyof typeof templates);put('category',e.target.value)}}>{Object.keys(templates).map(t=><option key={t}>{t}</option>)}</select></label>}
{field('title',lab?'Question':session?'Session title':hobby?'Hobby name':'Project name')}
<div className="pg-grid">
{(hobby||project)&&<>{field('category','Category')}<label>Status<select value={value('status')} onChange={e=>put('status',e.target.value)}>{(hobby?interests:phases).map(t=><option key={t}>{t}</option>)}</select></label></>}
{!hobby&&ref('hobbyId',session?'Hobby (required)':'Hobby','hobbies')}
{session&&<>{ref('projectId','Linked creation','creativeProjects')}{field('date','Session date')}{field('minutes','Minutes (optional)')}</>}
{lab&&ref('sessionId','Hobby session','hobbySessions')}
</div>
{!session&&<><p>Use a year, YYYY-MM or YYYY-MM-DD. Leave unknown dates blank.</p><div className="pg-grid">{hobby?field('discovered','Discovered'):<>{field('start',lab?'Start date':'Creation date')}{field('end',lab?'End date':'Completion date')}</>}</div></>}
{(hobby||project)&&<>{field('description','Description',true,project?templates[template]:'')}{field('motivation','Why this matters to me',true)}{hobby&&field('goals','Personal goals',true)}{field('resources','Resources and source links',true,'One reference or URL per line')}{field('tags','Tags, separated by commas')}
{project&&<label><input type="checkbox" checked={!!draft.selected} onChange={e=>put('selected',e.target.checked)}/> Show in gallery</label>}</>}
{lab&&<>{field('hypothesis','Original hypothesis',true)}<small>Kept as written once saved. Record new thinking below.</small>{field('approach','Planned approach',true)}{field('habit','Habit or routine',true)}{field('results','Results',true)}{field('conclusion','Conclusion',true)}</>}
{!session&&<fieldset><legend>{hobby?'Interest history':lab?'Observations':'Drafts and milestones'}</legend>
{entries.slice(offset,offset+8).map(e=><button type="button" key={e.id} onClick={()=>select(e.id)}>{e.kind} · {e.date}</button>)}
{offset>0&&<button type="button" onClick={()=>move(offset-8)}>Previous</button>}{offset+8<entries.length&&<button type="button" onClick={()=>move(offset+8)}>Next</button>}
<button type="button" onClick={()=>{const id=newId();put('entries',[...entries,{id,date:today,kind:hobby?'Interest':lab?'Observation':'Milestone',text:''}]);select(id);move(Math.floor(entries.length/8)*8)}}>Add entry</button>
{current&&<><label>Entry type<select value={current.kind} onChange={e=>change({kind:e.target.value as Entry['kind']})}>{notes.map(t=><option key={t}>{t}</option>)}</select></label><label>Entry date<input value={current.date} onChange={e=>change({date:e.target.value})}/></label><label>Entry text<textarea value={current.text} onChange={e=>change({text:e.target.value})}/></label>{original&&'entries' in original&&original.entries.some(e=>e.id===editing)?null:<button type="button" onClick={()=>{put('entries',entries.filter(e=>e.id!==editing));move(0)}}>Discard new entry</button>}</>}
</fieldset>}
{field('reflection',hobby?'What I enjoy':session?'Session notes':'Reflection',true)}
{(lab||project)&&field('lessons','Lessons learned',true)}
<details><summary>Connect Atlas records</summary><div className="pg-grid">{fields.map((k,i)=><Choice key={k} label={links[k][1]} items={options?.[i]??[]} value={value(k)} onChange={v=>put(k,v||undefined)}/>)}</div></details>
<Photos pics={pics} value={draft.photoIds as string[]|undefined} set={ids=>put('photoIds',ids)}/>
{error&&<p role="alert">{error}</p>}
<button className="pg-primary">Save {name}</button> {done?<button type="button" onClick={done}>Cancel</button>:<Link to={url(kind)}>Cancel</Link>}
</form>
}



