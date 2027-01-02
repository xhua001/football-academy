import {useState} from 'react'
import {listSaveSlots,saveToSlot,deleteSaveSlot} from '../engine/saveManager'
import type {GameState} from '../engine/types'
import {readAuto} from './saveStorage'
import {cash,difficultyNames,gradeNames,Modal} from './ui'

// Keep the previous import path for existing callers.
export {autosave,readAuto,readLegacy,saveProgress} from './saveStorage'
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
