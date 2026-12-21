import { WorldMural } from '../../atlas/WorldMural'
import { ConnectionsPanel } from '../../core/ConnectionsPanel'
import {lazy,Suspense,useEffect,useState,type ReactNode} from 'react'
import {Link,NavLink,useParams} from 'react-router-dom'
import {useLiveQuery} from 'dexie-react-hooks'
import {useWorld,type World} from '../../core/practice-ui'
import {openCommandPalette} from '../../atlas/command-trigger'
import {resurfacing} from '../memories/repository'
import {Photo,Gallery,type Pictures} from '../WorldPhotos'
import {Editor} from './Editor'
import {read,save,rooms,when,url,root,fields,links,timeline,wrapped,type Kind,type Item} from './repository'
import './play.css'
const Book=lazy(()=>import('./Book'))
const sections={home:'Playground',...rooms,gallery:'Gallery of Things I Made',museum:'Unfinished Museum',cabinet:'Cabinet of Hobbies',machine:'Creative Time Machine',wrapped:'Playground Wrapped',book:'The Creative Book'}
const captions=['Welcome','Hobby Room','Studio','Lab','Sessions','Gallery','Museum','Cabinet','Time Machine','Wrapped','Book']
const styles=['Cabinet','Workshop','Compact']
const day=(d:string)=>d.length===10?<Link to={'/atlas/calendar/day?date='+d}>{d} ↗</Link>:d
function Art({seed=''}:{seed?:string}){
const n=Array.from(seed).reduce((a,c)=>a+c.charCodeAt(0),0)%4
return <svg aria-hidden="true" className="pg-art" viewBox="0 0 320 158">
<rect width="320" height="158" fill={['#675782','#a54530','#245663','#67415a'][n]}/>
<circle cx="165" cy="82" r="66" fill="#e7a848"/>
<path d="M0 124H320V158H0" fill="#1c3244"/>
<ellipse cx="162" cy="132" rx="108" ry="10" fill="#132534"/>
{n===0?<><path d="M69 48L159 61L246 43V119L159 137L69 120Z" fill="#fff0d3"/><path d="M159 61V136M83 67l59 10m-59 5l59 10m-59 5l38 7M180 96q15-36 30-11t12-24" fill="none" stroke="#ab593f" strokeWidth="3"/><path d="M201 92L259 15L269 23L211 100L193 107Z" fill="#e26640"/></>:n===1?<><rect x="91" y="53" width="140" height="78" rx="12" fill="#163443"/><path d="M99 54H222V72H99ZM137 54L145 39H184L193 54Z" fill="#fff3da"/><circle cx="162" cy="94" r="35" fill="#8ab6ae" stroke="#fff3da" strokeWidth="6"/><circle cx="162" cy="94" r="24" fill="#19364b"/><circle cx="153" cy="85" r="7" fill="#fff"/></>:n===2?<><path d="M150 89Q99 15 76 52T150 89Q205 11 239 46T150 89" fill="#9ec29b"/><path d="M152 110Q174 59 149 30" stroke="#21454b" strokeWidth="5" fill="none"/><path d="M105 80H206L190 134H119Z" fill="#ad4c36"/><path d="M106 94H202M112 110H197" stroke="#ffe5b6" strokeWidth="6"/></>:<><path d="M99 61L80 18M152 114V20L218 8V96" stroke="#183046" strokeWidth="9" fill="none"/><path d="M110 87H65L72 131H103Z" fill="#fff1c8"/><g fill="#183046"><ellipse cx="133" cy="115" rx="23" ry="15"/><ellipse cx="199" cy="98" rx="23" ry="15"/></g></>}
<path d="M48 30v20m-10-10h20m212 35v24m-12-12h24" stroke="#fff2cc" strokeWidth="3"/>
</svg>
}
export function Pages<T>({items,render}:{items:T[];render:(r:T,i:number)=>ReactNode}){
const [start,move]=useState(0),n=start>=items.length?0:start
return items.length?<><div className="pg-grid">{items.slice(n,n+12).map(render)}</div>{items.length>12&&<div className="pg-bar"><button disabled={!n} onClick={()=>move(n-12)}>Previous</button>{n+1}–{Math.min(n+12,items.length)} of {items.length}<button disabled={n+12>=items.length} onClick={()=>move(n+12)}>Next</button></div>}</>:<p>Nothing here yet. Add something whenever curiosity strikes.</p>
}
function Connections({r,world}:{r:Item;world:World}){
const activity=useLiveQuery(()=>r.activityId?world.db.rows('activities').get(r.activityId):undefined,[world.db,r.activityId])
return <div className="pg-bar">{fields.map(k=>r[k]&&<Link key={k} to={'/atlas/'+links[k][2]+(k==='activityId'?'?arc='+encodeURIComponent(activity?.arcId??''):'/'+encodeURIComponent(r[k]))}>{k==='activityId'?activity?.title||'Arc activity':links[k][1]} ↗</Link>)}</div>
}
export default function Playground(){
const world=useWorld(),{db,demo}=world
const path=useParams()['*']||'home'
useEffect(()=>{window.scrollTo(0,0)},[path])
const rows=useLiveQuery(()=>read(db),[db])
const pics=useLiveQuery(async()=>new Map((await resurfacing(db,await db.rows('memories').toArray())).map(r=>[r.id,r.date+' · '+(r.caption||'Photograph')])),[db])
const key='atlas-playground-'+demo
const [layout,choose]=useState(()=>{try{return localStorage.getItem(key)||styles[0]}catch{return styles[0]}})
if(!rows||!pics)return <p className="route-loading">Opening Playground…</p>
const section=path.split('/')[0] as keyof typeof sections
return <div className={'pg '+layout}>
<header className="pg-bar"><Link to="/atlas">← Atlas</Link><Link to={root}>✳ Playground</Link>{demo&&'Demo'}<select aria-label="Layout" value={layout} onChange={e=>{choose(e.target.value);try{localStorage.setItem(key,e.target.value)}catch{/* session only */}}}>{styles.map(t=><option key={t}>{t}</option>)}</select><button onClick={()=>openCommandPalette()}>Commands</button></header>
<main><nav className="pg-bar">{Object.keys(sections).map((k,i)=><NavLink key={k} end={!i} to={i?url(k):root}>{captions[i]}</NavLink>)}</nav>
{section==='home'?<div className="pg-hero"><div><small>ATLAS / THE ART OF LIVING</small><h1>{layout==='Workshop'?'The Workshop':'Playground'}</h1><p>What would you make just for the joy of it?</p></div><WorldMural world="playground"><Art/></WorldMural></div>:<h1>{sections[section]}</h1>}
<Room key={path} {...{world,path,rows,pics}}/>
</main></div>
}
function Room({world,path,rows,pics}:{world:World;path:string;rows:Item[];pics:Pictures}){
const [room,...rest]=path.split('/'),kind=room as Kind,id=rest.join('/')
const [query,search]=useState(''),[sort,order]=useState('Chronological'),[from,start]=useState(''),[to,end]=useState(''),[error,fail]=useState('')
const item=rows.find(r=>r.table===kind&&r.id===id)
const match=(r:Item)=>[r.title,'category' in r?r.category:'','status' in r?r.status:'','tags' in r?r.tags.join(' '):''].join(' ').toLowerCase().includes(query.toLowerCase())
const card=(r:Item)=>{
const pic=r.photoIds?.find(id=>pics.has(id))
return <article key={r.table+r.id}><Link to={url(r.table,r.id)}>{pic?<Photo id={pic}/>:<Art seed={r.title}/>}<small>{'category' in r?r.category:rooms[r.table]} · {when(r)||'Undated'}</small><h3>{r.title}</h3></Link>
{'status' in r&&<span>{r.status}</span>}
{room==='cabinet'&&<><p>{[...(stamps.get(r.id)?.values()??[])].reduce((a,b)=>a+b,0)} sessions documented · {'entries' in r&&r.entries.length} journal entries</p>
<ul className="pg-stamps" aria-label="Keepsakes from documented sessions">{[...(stamps.get(r.id)??[])].sort().slice(-8).map(([year,n])=><li key={year}><b>{year}</b>{n} {n===1?'session':'sessions'}</li>)}</ul></>}
{room==='museum'&&'motivation' in r&&<p>{r.motivation?.slice(0,180)}</p>}
</article>}
// Keepsakes derive only from documented sessions: one stamp per year with its count.
const stamps=new Map<string,Map<string,number>>()
if(room==='cabinet')for(const r of rows)if(r.table==='hobbySessions'){const years=stamps.get(r.hobbyId)??new Map<string,number>(),y=r.date.slice(0,4);years.set(y,(years.get(y)??0)+1);stamps.set(r.hobbyId,years)}
if(room==='book')return <Suspense fallback="Opening book…"><Book rows={rows} pics={pics}/></Suspense>
if(id==='new'&&Object.hasOwn(rooms,room))return <Editor {...{world,rows,pics,kind}}/>
if(id&&!item)return <Link to={root}>Record unavailable · Return to Playground</Link>
if(item)return <Detail r={item} {...{world,rows,pics,card,error,fail}}/>
if(room==='wrapped'||room==='machine'){
const events=timeline(rows,from,to)
return <><div className="pg-bar"><label>From<input type="date" value={from} onChange={e=>start(e.target.value)}/></label><label>Through<input type="date" value={to} onChange={e=>end(e.target.value)}/></label><Link to="/atlas/calendar">Life Calendar ↗</Link></div>
<p>{from&&to&&from>to?'Choose an end date after the start.':'Only recorded dates count. Approximate dates must fit entirely within the range.'}</p>
{room==='wrapped'&&<><div className="pg-grid">{Object.entries(wrapped(events)).map(([k,v])=><article key={k}><h2>{v}</h2>{k}</article>)}</div><h2>Selected discoveries</h2><p>Mark an entry as Discovery to include it here.</p></>}
<Pages key={from+to} items={room==='wrapped'?events.filter(e=>e.label==='Discovery'):events} render={({date,label,r,text},i)=><article key={i}><small>{day(date)} · {label}</small><h3><Link to={url(r.table,r.id)}>{r.title}</Link></h3>{text?.slice(0,240)}{r.photoIds?.some(id=>pics.has(id))&&<Photo id={r.photoIds.find(id=>pics.has(id))!}/>}</article>}/></>
}
let list=rows.filter(match)
if(room==='home')list=list.slice(0,6)
else if(room==='cabinet')list=list.filter(r=>r.table==='hobbies')
else if(room==='gallery'||room==='museum'){
list=list.filter(r=>r.table==='creativeProjects'&&(room==='gallery'?r.selected:['Paused','Unfinished','Abandoned'].includes(r.status)))
list.sort((a,b)=>sort==='Project'?a.title.localeCompare(b.title):(when(b)||'').localeCompare(when(a)||''))
}else list=list.filter(r=>r.table===room)
return <>
<div className="pg-bar">{Object.keys(rooms).map((k,i)=>(room==='home'||room===k)&&<Link className="pg-primary" key={k} to={url(k,'new')}>＋ {['New hobby','New project','New experiment','Log session'][i]}</Link>)}
{(room==='hobbies'||room==='creativeProjects')&&<Link to={'/settings/studio?dataset='+room}>Import / Export</Link>}</div>
{room==='home'&&<><div className="pg-drawers">{(Object.keys(rooms) as Kind[]).map((k,i)=><Link key={k} to={url(k)}><small>No. {String(i+1).padStart(2,'0')}</small><b>{rows.filter(r=>r.table===k).length}</b>{rooms[k]}</Link>)}</div><h2>On the worktable</h2></>}
{room==='museum'&&<p>Paused, unfinished and abandoned pieces. Keep them as they are or pick up the thread.</p>}
{room==='gallery'&&<p>Choose “Show in gallery” on a project to exhibit it here.</p>}
{room!=='home'&&<div className="pg-bar"><input type="search" placeholder="Name, category, status or tag" aria-label="Search collection" value={query} onChange={e=>search(e.target.value)}/>{room==='gallery'&&<select aria-label="Browse by" value={sort} onChange={e=>order(e.target.value)}><option>Chronological</option><option>Project</option></select>}</div>}
<Pages key={query+sort} items={list} render={card}/></>
}
function Detail({r,world,rows,pics,card,error,fail}:{r:Item;world:World;rows:Item[];pics:Pictures;card:(r:Item)=>ReactNode;error:string;fail:(s:string)=>void}){
const [editing,edit]=useState<Item|null>(null)
if(editing)return <Editor {...{world,rows,pics}} item={editing} kind={r.table} done={()=>edit(null)}/>
async function patch(changes:Record<string,unknown>){
try{await save(world.db,r.table,{...r,...changes,updated:new Date().toISOString()},r.updated)}catch(e){fail(String(e))}
}
const related=rows.filter(x=>(r.table==='hobbies'&&'hobbyId' in x&&x.hobbyId===r.id)||(r.table==='creativeProjects'&&x.table==='hobbySessions'&&x.projectId===r.id)||(x.table==='hobbies'&&'hobbyId' in r&&r.hobbyId===x.id)||(x.table==='creativeProjects'&&r.table==='hobbySessions'&&x.id===r.projectId)||(r.table==='experiments'&&x.table==='hobbySessions'&&r.sessionId===x.id)||(r.table==='hobbySessions'&&x.table==='experiments'&&x.sessionId===r.id))
return <><section className="pg-panel"><small>{['category' in r?r.category:rooms[r.table],'status' in r?r.status:''].filter(Boolean).join(' · ')}</small><h2>{r.title}</h2>
<div className="pg-bar"><button className="pg-primary" onClick={()=>{fail('');edit(r)}}>Edit</button>
{r.table==='hobbies'&&<Link to={url('hobbySessions','new')+'?hobby='+encodeURIComponent(r.id)}>Log session</Link>}
{r.table==='creativeProjects'&&<><button onClick={()=>patch({selected:!r.selected})}>{r.selected?'Remove from gallery':'Show in gallery'}</button>{['Paused','Unfinished','Abandoned'].includes(r.status)?<button onClick={()=>patch({status:'In progress'})}>Resume</button>:r.status!=='Completed'&&<button onClick={()=>patch({status:'Paused'})}>Pause in museum</button>}</>}
</div>{error&&<p role="alert">{error}</p>}
<Gallery ids={r.photoIds} pics={pics}/>
{Object.entries({discovered:'Discovered',date:'Session',minutes:'Minutes',start:'Started',end:r.table==='creativeProjects'&&r.status==='Completed'?'Completed':'Ended',description:'Description',motivation:'Motivation',goals:'Personal goals',hypothesis:'Original hypothesis',approach:'Approach',habit:'Habit',results:'Results',conclusion:'Conclusion',reflection:'Reflection',lessons:'Lessons',tags:'Tags',resources:'References'}).map(([key,label])=>{
const v=(r as Record<string,unknown>)[key]
if(!v||String(v)==='')return null
return <div key={key}><h3>{label}</h3><p>{['discovered','date','start','end'].includes(key)?day(String(v)):key==='resources'?String(v).split('\n').slice(0,100).map((s,i)=><span key={i}>{/^https?:\/\//i.test(s)?<a href={s} rel="noreferrer" target="_blank">{s}</a>:s}<br/></span>):String(v)}</p></div>
})}
<Connections world={world} r={r}/><ConnectionsPanel table={r.table} id={r.id} title="Connected across Atlas"/></section>
{'entries' in r&&!!r.entries.length&&<Pages items={[...r.entries].reverse()} render={e=><article key={e.id}><small>{e.kind} · {day(e.date)}</small><p>{e.text}</p></article>}/>}
{!!related.length&&<><h2>Connected work</h2><Pages items={related.sort((a,b)=>(when(b)||'').localeCompare(when(a)||''))} render={card}/></>}</>
}

