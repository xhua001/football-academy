import {useState} from 'react'
import {createPortal} from 'react-dom'
import {LockKeyhole, X} from 'lucide-react'
import {assetManifest, assetSources} from '../data/assetManifest'
import {heroineIds, heroines} from '../data/heroines'
import type {AlbumMemory} from '../engine/types'
import {ArtImage} from '../renderer/ArtImage'
import {Modal,Tabs,useOverlay} from './ui'

export function CgPreview({id,close}:{id:string;close:()=>void}) {
  const focus=useOverlay<HTMLButtonElement>()
  return createPortal(<button className="cg-preview" ref={focus} aria-label="收起回忆" onClick={close}
    onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();close()}}}>
    <ArtImage sources={assetSources(assetManifest.cg[id])}/><X/>
  </button>,document.getElementById('root')!)
}

export function GalleryModal({unlocked,memories=[],close}:{unlocked:string[];memories?:AlbumMemory[];close:()=>void}) {
  const [preview,setPreview]=useState('')
  const [tab,setTab]=useState<'cg'|'album'>('cg')
  const catLabel:Record<AlbumMemory['category'],string>={trophy:'夺冠',match:'经典战',bond:'羁绊',award:'年度奖',cup:'交流杯'}
  return <Modal title="回忆相册" close={close}>
    <Tabs tabs={{cg:'CG 收藏',album:`青春大事记 (${memories.length})`}} value={tab} change={setTab}/>
    {tab==='cg'?<div className="cards three">{[...heroineIds,'champion','graduation' as const].map(id=>{
      const name=heroineIds.find(k=>k===id)
      const open=unlocked.includes(id)
      return <button className="card memory" disabled={!open} key={id} onClick={()=>setPreview(id)}>
        {open?<ArtImage sources={assetSources(assetManifest.cg[id])}/>:<span><LockKeyhole/></span>}
        {name?heroines[name].name+' · 羁绊约定':id==='champion'?'夺冠时刻':'毕业合影'}
      </button>
    })}</div>:memories.length?<div className="album-list">{memories.slice().reverse().map(m=><article key={m.id} className="card">
      <div className="row wrap"><strong>{m.title}</strong><span className="badge">{catLabel[m.category]} · Y{m.year} W{m.week}</span></div>
      <small>{m.detail}</small>
    </article>)}</div>:<small>随着夺冠、大胜、年度颁奖与满级羁绊，青春大事记会自动记录在这里。</small>}
    {preview&&<CgPreview id={preview} close={()=>setPreview('')}/>}
  </Modal>
}
