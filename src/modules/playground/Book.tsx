import {useState} from 'react'
import type {Item} from './repository'
import type {Pictures} from '../WorldPhotos'
import {Photo} from '../WorldPhotos'
type Project=Extract<Item,{table:'creativeProjects'}>
// Writing fields stay out of the printed book until the owner opts in.
const writing=[['description','About the piece'],['motivation','Why I made it'],['reflection','Reflection'],['lessons','Lessons']] as const
export default function Book({rows,pics}:{rows:Item[];pics:Pictures}){
const [chosen,select]=useState<string[]>([])
const [privateText,include]=useState(false)
const [photos,includePhotos]=useState(false)
const [query,search]=useState('')
const projects=rows.filter((r):r is Project=>r.table==='creativeProjects').sort((a,b)=>(a.start||a.created).localeCompare(b.start||b.created))
const hobbies=new Map(rows.filter(r=>r.table==='hobbies').map(h=>[h.id,h.title]))
const choices=projects.filter(p=>p.title.toLowerCase().includes(query.toLowerCase())).slice(0,120)
const pieces=projects.filter(p=>chosen.includes(p.id))
const toggle=(id:string,on:boolean)=>select(on?[...chosen,id]:chosen.filter(x=>x!==id))
return <section className="pg-book">
<div className="pg-controls">
<p>Select the pieces to print. Titles and dates print by default; writing, reflections and photographs are excluded until you include them.</p>
<div className="pg-bar"><input type="search" aria-label="Find a project" placeholder="Find a project" value={query} onChange={e=>search(e.target.value)}/>
<button type="button" onClick={()=>select(projects.filter(p=>p.selected).map(p=>p.id))}>Select gallery pieces</button>
<button type="button" onClick={()=>select([])}>Clear</button></div>
<div className="pg-choices" role="group" aria-label="Projects to print">{choices.map(p=><label key={p.id}><input type="checkbox" checked={chosen.includes(p.id)} onChange={e=>toggle(p.id,e.target.checked)}/>{p.title}</label>)}</div>
{projects.length>choices.length&&<p>Showing {choices.length} of {projects.length}. Search to find others.</p>}
<fieldset><legend>Private material</legend>
<label><input type="checkbox" checked={privateText} onChange={e=>include(e.target.checked)}/> Include writing and reflections</label>
<label><input type="checkbox" checked={photos} onChange={e=>includePhotos(e.target.checked)}/> Include photographs</label></fieldset>
<p><button type="button" disabled={!pieces.length} onClick={()=>window.print()}>Print {pieces.length} selected {pieces.length===1?'piece':'pieces'}</button></p>
</div>
<div className="pg-cover"><small>ATLAS · PLAYGROUND</small><h1>The Creative Book</h1><p>{pieces.length} {pieces.length===1?'piece':'pieces'}</p></div>
<div className="pg-pages" aria-label="Print preview">
{pieces.map(p=><article key={p.id}>
<small>{p.category}</small><h2>{p.title}</h2>
<dl><dt>Status</dt><dd>{p.status}</dd>{p.hobbyId&&hobbies.has(p.hobbyId)&&<><dt>Hobby</dt><dd>{hobbies.get(p.hobbyId)}</dd></>}{p.start&&<><dt>Started</dt><dd>{p.start}</dd></>}{p.end&&<><dt>{p.status==='Completed'?'Completed':'Ended'}</dt><dd>{p.end}</dd></>}{!!p.entries.length&&<><dt>Journal</dt><dd>{p.entries.length} {p.entries.length===1?'entry':'entries'}</dd></>}</dl>
{privateText&&writing.map(([k,label])=>p[k]&&<div key={k}><h3>{label}</h3><p>{p[k]}</p></div>)}
{privateText&&!!p.entries.length&&<><h3>Drafts and milestones</h3><ul>{p.entries.slice(-12).map(e=><li key={e.id}><b>{e.date} · {e.kind}.</b> {e.text}</li>)}</ul></>}
{photos&&p.photoIds?.filter(id=>pics.has(id)).slice(0,6).map(id=><Photo key={id} id={id}/>)}
</article>)}
{!pieces.length&&<p className="pg-controls">Nothing selected yet.</p>}
</div>
</section>
}
