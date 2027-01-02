import {useState} from 'react'
import {alumniMentorConfig,parseAlumniList} from '../engine/clubCultureEngine'
import {listSaveSlots,saveToSlot,deleteSaveSlot,serializeGameState,migrateGameState,loadNgPlusMeta,saveNgPlusMeta} from '../engine/saveManager'
import type {AlumniEntry,GameState,Legacy} from '../engine/types'
import {cash,difficultyNames,gradeNames,Modal} from './ui'

const autoKey='football-academy:auto'
// NgPlusMeta carries genes and funds but has no badge field.
const badgesKey='football-academy:legacy-badges'
function readBadges():string[]|undefined{
  try{
    const data:unknown=JSON.parse(localStorage.getItem(badgesKey)??'null')
    if(Array.isArray(data)&&data.every(item=>typeof item==='string'))return data
  }catch{/* Older saves can still supply the original badges. */}
}
export function readAuto():GameState|null{
  try{
    const data=JSON.parse(localStorage.getItem(autoKey)??'null')
    return data&&Array.isArray(data.roster)?migrateGameState(data):null
  }catch{return null}
}
export function autosave(g:GameState){
  localStorage.setItem(autoKey,serializeGameState(g))
}
function alumniFrom(g:GameState,previous:AlumniEntry[]=[]){
  // The current graduation takes precedence over older entries with the same ID.
  return parseAlumniList([...(g.legacy?.alumniWall??[]),...(g.clubCulture?.alumniWall??[]),...previous])
    .slice(0,alumniMentorConfig.maxLegacySize)
}
export function readLegacy():Legacy|undefined{
  const meta=loadNgPlusMeta()
  const p=meta.legacyPlayer
  if(!p)return
  let badges=readBadges()
  let alumniWall=meta.alumniWall??[]
  if(!badges||!alumniWall.length){
    for(const save of [readAuto(),...listSaveSlots()]){
      badges??=save?.legacy?.badges
      if(!alumniWall.length&&save?.completed)alumniWall=alumniFrom(save)
      if(badges&&alumniWall.length)break
    }
  }
  return {gene:'stats' in p?p.stats:p,funds:meta.legacyFundsBonus,unlockedCGs:meta.unlockedCGs,
    unlockedEndings:meta.unlockedEndings,badges:badges??['graduate'],alumniWall}
}
export function saveProgress(g:GameState){
  const meta=loadNgPlusMeta()
  const unlockedCGs=[...new Set([...meta.unlockedCGs,...g.unlockedCGs])]
  const unlockedEndings=[...new Set([...meta.unlockedEndings,...g.unlockedEndings])]
  const previous=meta.alumniWall??[]
  const alumniWall=alumniFrom(g,previous)
  if(!g.legacy&&unlockedCGs.length===meta.unlockedCGs.length&&unlockedEndings.length===meta.unlockedEndings.length
    &&JSON.stringify(alumniWall)===JSON.stringify(previous))return
  saveNgPlusMeta({unlockedCGs,unlockedEndings,alumniWall,legacyFundsBonus:g.legacy?.funds??meta.legacyFundsBonus,legacyPlayer:g.legacy?.gene??meta.legacyPlayer})
  if(g.legacy){try{localStorage.setItem(badgesKey,JSON.stringify(g.legacy.badges))}catch{/* Ignore secondary badge storage failure. */}}
}
function summary(g:GameState|null){
  return g ? [g.schoolName,difficultyNames[g.difficulty],gradeNames[g.year]+'第 '+g.week+' 周',cash(g.funds),
    g.completed?'已毕业':g.pendingRecruit?'待招募':g.pendingMatch?'待比赛':''].filter(Boolean).join(' · ') : '空存档'
}

type Props={game?:GameState; load:(g:GameState)=>void; close:()=>void; title:()=>void}
export function SaveLoadModal({game,load,close,title}:Props){
  const [slots,setSlots]=useState(()=>listSaveSlots())
  const [auto]=useState(readAuto)
  const [pending,setPending]=useState('')
  const [notice,setNotice]=useState('')
  function act(id:string,confirm:boolean,action:()=>void){
    if(confirm&&pending!==id){setPending(id);setNotice('再次点击确认操作');return}
    setPending('')
    try{action();setSlots(listSaveSlots());setNotice('操作成功')}
    catch{setNotice('无法写入，请检查浏览器存储权限或剩余空间。')}
  }
  return <Modal title={game?'存档与读取':'读取存档'} close={close}>
    <div className="stack">
      {[auto,...slots].map((g,i)=>{
        const slot=i-1
        return <div className="card row wrap save" key={i}>
          <div><h3>{i?'存档 0'+i:'自动存档'}</h3><small>{summary(g)}</small></div>
          {game&&i>0&&<button className="soft" onClick={()=>act('save'+i,!!g,()=>saveToSlot(slot,game))}>{pending==='save'+i?'确认覆盖':'保存'}</button>}
          <button disabled={!g} onClick={()=>g&&act('load'+i,!!game||!!auto&&i>0,()=>load(g))}>{pending==='load'+i?'确认读取':'读取'}</button>
          {i>0&&g&&<button className="danger" onClick={()=>act('delete'+i,true,()=>deleteSaveSlot(slot))}>{pending==='delete'+i?'确认删除':'删除'}</button>}
        </div>
      })}
      <small role="status">{pending.startsWith('load')?'读取后，下次游戏操作将更新自动存档。再次点击确认读取。':notice||'操作后更新自动存档。新开生涯前，请用手动槽位保留当前进度。'}</small>
      {game&&<button onClick={()=>act('title',true,title)}>{pending==='title'?'确认返回标题':'返回标题'}</button>}
    </div>
  </Modal>
}
