import {useState} from 'react'
import {createPortal} from 'react-dom'
import {LockKeyhole, X} from 'lucide-react'
import {assetManifest, assetSources} from '../data/assetManifest'
import {heroineIds, heroines} from '../data/heroines'
import {ArtImage} from '../renderer/ArtImage'
import {Modal,useOverlay} from './ui'

export function CgPreview({id,close}:{id:string;close:()=>void}) {
  const focus=useOverlay<HTMLButtonElement>()
  return createPortal(<button className="cg-preview" ref={focus} aria-label="收起回忆" onClick={close}
    onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();close()}}}>
    <ArtImage sources={assetSources(assetManifest.cg[id])}/><X/>
  </button>,document.getElementById('root')!)
}

export function GalleryModal({unlocked,close}:{unlocked:string[];close:()=>void}) {
  const [preview,setPreview]=useState('')
  return <Modal title="回忆相册" close={close}>
    <div className="cards three">{[...heroineIds,'champion','graduation' as const].map(id=>{
      const name=heroineIds.find(k=>k===id)
      const open=unlocked.includes(id)
      return <button className="card memory" disabled={!open} key={id} onClick={()=>setPreview(id)}>
        {open?<ArtImage sources={assetSources(assetManifest.cg[id])}/>:<span><LockKeyhole/></span>}
        {name?heroines[name].name+' · 羁绊约定':id==='champion'?'夺冠时刻':'毕业合影'}
      </button>
    })}</div>
    {preview&&<CgPreview id={preview} close={()=>setPreview('')}/>}
  </Modal>
}
