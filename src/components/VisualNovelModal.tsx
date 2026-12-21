import {useEffect,useState} from 'react'
import {History, Images, X, ChevronDown} from 'lucide-react'
import {characterSources} from '../data/assetManifest'
import {heroines, type Expression, type heroineEvents} from '../data/heroines'
import {resolveHeroineChoice} from '../engine/heroineEngine'
import {playSfx} from '../engine/audioEngine'
import {ArtImage,Backdrop} from '../renderer/ArtImage'
import {CgPreview} from './GalleryModal'
import {captainName,formatCaptainText,useOverlay,type PlayProps} from './ui'

export type Story = {event:typeof heroineEvents[number]; replay:boolean}
type Line = {speaker:string;text:string;expression:Expression}

export function VisualNovelModal({game,commit,close,event,replay}:PlayProps & Story) {
  const focus=useOverlay<HTMLElement>()
  const [index,setIndex]=useState(0)
  const [length,setLength]=useState(0)
  const [branch,setBranch]=useState<number>()
  const [history,setHistory]=useState(false)
  const [cg,setCg]=useState(false)
  const id=event.heroineId, name=heroines[id].name, heroName=captainName(game)
  const lines:Line[]=event.lines.map((l,i)=>({
    speaker:l.speaker==='队长'?heroName:l.speaker,
    text:formatCaptainText(l.text,heroName),
    expression:i===3?l.expression as Expression:'normal'
  }))
  if(branch!==undefined) {
    const selected=event.choices[branch]
    lines.push({speaker:heroName,text:formatCaptainText(selected.text,heroName),expression:'normal'},
      {speaker:name,text:formatCaptainText(selected.reply,heroName),expression:selected.gain>=8?'happy':'shy'})
  }
  const line=lines[index], done=length>=line.text.length
  const choosing=branch===undefined && index===event.lines.length-1 && done
  const unlocked=game.unlockedCGs.includes(id)
  useEffect(()=>{
    if(done||history||cg)return
    const timer=window.setInterval(()=>setLength(n=>n+1),36)
    return ()=>window.clearInterval(timer)
  },[index,done,history,cg])
  function next() {
    if(!done) setLength(line.text.length)
    else if(index<lines.length-1){setLength(0);setIndex(index+1)}
    else if(!choosing) close()
  }
  function choose(i:number) {
    if(!replay){
      const after=commit(s=>resolveHeroineChoice(s,id,event.id,i))
      if(!after)return
      if(!unlocked&&after.unlockedCGs.includes(id))setCg(true)
      playSfx('bond')
    }
    setBranch(i)
    setIndex(index+2)
    setLength(0)
  }
  return <section className="vn" role="dialog" ref={focus} tabIndex={-1} aria-label={event.title} aria-modal="true"
    onKeyDown={e=>{if(e.key==='Escape'){if(history)setHistory(false);else close()}}}>
    <Backdrop scene={event.scene}/>
    <ArtImage className="vn-sprite" sources={characterSources(id,line.expression)}/>
    <header className="row"><strong>{replay?'回放 · ':''}{event.title}</strong>
      {unlocked&&<button onClick={()=>setCg(true)}><Images/>回忆</button>}
      <button onClick={()=>setHistory(!history)}><History/>{history?'返回':'记录'}</button>
      <button className="icon" aria-label="退出剧情" onClick={close}><X/></button>
    </header>
    {choosing&&!history&&<div className="choices">{event.choices.map((c,i)=>
      <button key={i} onClick={()=>choose(i)}>{formatCaptainText(c.text,heroName)}</button>)}
      <small>{replay?'回放不消耗行动力':'选择后消耗 1 AP'}</small>
    </div>}
    <button className="dialogue" disabled={history} onClick={next}>
      <strong>{line.speaker}</strong>{line.text.slice(0,length)}
      {done&&!choosing&&<ChevronDown/>}
    </button>
    {history&&<article className="backlog glass">{lines.slice(0,index+1).map((l,i)=>
      <p key={i}><b>{l.speaker}</b>　{l.text}</p>)}</article>}
    {cg&&<CgPreview id={id} close={()=>setCg(false)}/>}
  </section>
}
