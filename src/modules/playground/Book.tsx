import {useState} from 'react'
import type {Item} from './repository'
import type {Pictures} from '../WorldPhotos'
import {Photo} from '../WorldPhotos'
export default function Book({rows,pics}:{rows:Item[];pics:Pictures}){
const [chosen,select]=useState<string[]>([])
const [privateText,include]=useState(false)
const [photos,includePhotos]=useState(false)
const projects=rows.filter(r=>r.table==='creativeProjects')
return <section className="pg-book"><h1>The Creative Book</h1><p>Select the pieces to print. Writing, photographs and reflections are excluded until you choose them.</p>
{projects.map(p=><label key={p.id}><input type="checkbox" checked={chosen.includes(p.id)} onChange={e=>select(e.target.checked?[...chosen,p.id]:chosen.filter(id=>id!==p.id))}/>{p.title}</label>)}
<label><input type="checkbox" checked={privateText} onChange={e=>include(e.target.checked)}/>Include reflections and writing</label><label><input type="checkbox" checked={photos} onChange={e=>includePhotos(e.target.checked)}/>Include photographs</label><button onClick={()=>window.print()}>Print selected pieces</button>
{projects.filter(p=>chosen.includes(p.id)).map(p=><article key={p.id}><h2>{p.title}</h2>{privateText&&<p>{p.description}</p>}{privateText&&<p>{p.reflection}</p>}{photos&&p.photoIds?.filter(id=>pics.has(id)).map(id=><Photo key={id} id={id}/>)}</article>)}</section>
}

