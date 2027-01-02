import {useState} from 'react'
import {createPortal} from 'react-dom'
import {LockKeyhole, X} from 'lucide-react'
import {cgSources} from '../data/assetManifest'
import {heroineIds, heroines} from '../data/heroines'
import type {AlbumMemory} from '../engine/types'
import {ArtImage} from '../renderer/ArtImage'
import {Modal,Tabs,useOverlay} from './ui'

export function CgPreview({id,close}:{id:string;close:()=>void}) {
  const focus=useOverlay<HTMLButtonElement>()
  return createPortal(<button className="cg-preview" ref={focus} aria-label="收起回忆" onClick={close}
    onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();close()}}}>
    <ArtImage sources={cgSources(id)}/><X/>
  </button>,document.getElementById('root')!)
}

const catLabel:Record<AlbumMemory['category'],string>={trophy:'夺冠',match:'经典战',bond:'羁绊',award:'年度奖',cup:'交流杯',farewell:'毕业信'}

export function GalleryModal({unlocked,memories=[],close}:{unlocked:string[];memories?:AlbumMemory[];close:()=>void}) {
  const [preview,setPreview]=useState('')
  const [tab,setTab]=useState<'cg'|'album'>('cg')
  const [category,setCategory]=useState<'all'|AlbumMemory['category']>('all')
  const visible=memories.filter(m=>category==='all'||m.category===category).reverse()
  return <Modal title="回忆相册" close={close}>
    <Tabs tabs={{cg:'CG 收藏',album:`青春大事记 (${memories.length})`}} value={tab} change={setTab}/>
    {tab==='cg'?<div className="cards three">{[...heroineIds,'champion','graduation' as const].map(id=>{
      const name=heroineIds.find(k=>k===id)
      const open=unlocked.includes(id)
      return <button className="card memory" disabled={!open} key={id} onClick={()=>setPreview(id)}>
        {open?<ArtImage sources={cgSources(id)}/>:<span><LockKeyhole/></span>}
        {name?heroines[name].name+' · 羁绊约定':id==='champion'?'夺冠时刻':'毕业合影'}
      </button>
    })}</div>:<>
      <Tabs tabs={{all:'全部',...catLabel}} value={category} change={setCategory}/>
      {visible.length?<div className="album-list">{visible.map(m=><article key={m.id}
        className={m.category==='farewell'?'card farewell-letter':'card'}>
        <div className="row wrap"><strong>{m.title}</strong><span className="badge">{catLabel[m.category]} · Y{m.year} W{m.week}</span></div>
        <small>{m.detail}</small>
      </article>)}</div>:<small>{category==='farewell'?'学长毕业时，写给球队的信会留在这里。':'还没有这个分类的回忆。'}</small>}
    </>}
    {preview&&<CgPreview id={preview} close={()=>setPreview('')}/>}
  </Modal>
}
