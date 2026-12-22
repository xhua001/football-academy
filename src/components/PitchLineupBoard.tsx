import {useState} from 'react'
import {WandSparkles,Flag} from 'lucide-react'
import {formations} from '../data/formations'
import {autoBestLineup,available,validateLineup} from '../engine/protagonist'
import {forfeitPendingMatch} from '../engine/seasonEngine'
import type {FormationId} from '../engine/types'
import {Modal,playerName,QPortrait,rating,rivalName,tiers,type PlayProps} from './ui'
import {describeBonus} from './CampusBuildModal'

export function PitchLineupBoard({game:g,commit,close,kickoff}:PlayProps & {kickoff:()=>void}){
  const [selected,setSelected]=useState('')
  const [warn,setWarn]=useState(false)
  const shape=formations[g.formation]
  const reserve=g.roster.filter(p=>!g.lineupIds.includes(p.id)&&!g.benchIds.includes(p.id))
  const player=(id:string)=>g.roster.find(p=>p.id===id)
  const picked=player(selected)
  const ready=g.roster.filter(available).length
  const check=validateLineup(g)
  const ovr=Math.round(shape.slots.reduce((sum,slot,i)=>{
    const p=player(g.lineupIds[i])
    return sum+(p?rating(p,slot.position):0)
  },0)/11)
  function swap(id:string){
    if(!selected||selected===id){setSelected(selected===id?'':id);return}
    const a=player(selected), b=player(id)
    if((reserve.some(p=>p.id===selected)&&(!a||!available(a))) || (reserve.some(p=>p.id===id)&&(!b||!available(b)))){
      setSelected('')
      return
    }
    if(reserve.some(p=>p.id===selected)&&reserve.some(p=>p.id===id)){
      setSelected(id)
      return
    }
    commit(s=>{
      const exchange=(key:string)=>key===selected?id:key===id?selected:key
      s.lineupIds=s.lineupIds.map(exchange)
      s.benchIds=s.benchIds.map(exchange)
    })
    setSelected('')
  }
  function fill(bench:boolean){
    if(!selected||g.lineupIds.includes(selected)||g.benchIds.includes(selected))return
    commit(s=>{(bench?s.benchIds:s.lineupIds).push(selected)})
    setSelected('')
  }
  const match=g.pendingMatch
  return <Modal title="战术布阵" close={close} tools={<b>首发 OVR {ovr}</b>}>
    <div className="row wrap">
      <select aria-label="阵型" value={g.formation} onChange={e=>{setSelected('');commit(s=>{s.formation=e.target.value as FormationId})}}>
        {Object.keys(formations).map(id=><option key={id}>{id}</option>)}
      </select>
      <small>{describeBonus(shape.bonuses)}</small>
      <button className="soft" onClick={()=>{setSelected('');commit(s=>autoBestLineup(s))}}><WandSparkles/>一键最优排阵</button>
      {match&&<strong>{tiers[match.tier]} · {rivalName(match.rivalId)}</strong>}
      {match&&(ready>=11?<button className="primary" disabled={!check.valid} onClick={kickoff}><Flag/>进入比赛</button>:
        <button className="danger" onClick={()=>{
          if(!warn)setWarn(true)
          else if(commit(s=>forfeitPendingMatch(s),'缺员弃赛，比分 0 ∶ 3'))close()
        }}>{warn?'确认 0 ∶ 3 弃赛':'仅 '+ready+' 人可用 · 缺员弃赛'}</button>)}
    </div>
    <div className="lineup">
      <div className="pitch">
        <svg viewBox="0 0 600 520" preserveAspectRatio="none" aria-label="足球场">
          <g stroke="#ffffffae" fill="none" strokeWidth="2.5">
            <rect x="15" y="15" width="570" height="490"/>
            <path d="M15 260H585 M140 15V99H460V15 M233 15V48H367V15 M140 505V421H460V505 M233 505V472H367V505"/>
            <circle cx="300" cy="260" r="62"/><circle cx="300" cy="260" r="4" fill="white"/>
            <path d="M250 99Q300 145 350 99M250 421Q300 375 350 421"/>
          </g>
        </svg>
        {shape.slots.map(({x,y,position},i)=>{
          const p=player(g.lineupIds[i])
          const mismatch=p&&!p.allPositionMastery&&p.position!==position
          const bad=p&&!available(p)
          return <button className={'pin '+(mismatch||bad?'mismatch':'')} key={i}
            style={{left:x*100+'%',top:(y*.93+.025)*100+'%'}} aria-pressed={!!p&&p.id===selected}
            disabled={!p&&i!==g.lineupIds.length} onClick={()=>p?swap(p.id):fill(false)}>
            {p&&<QPortrait p={p}/>}<span>{position} {p?playerName(p):'空缺'}</span>
            {bad?<b>{p.suspendedWeeks?'禁赛':'受伤'}</b>:mismatch&&<b>错位</b>}
          </button>
        })}
      </div>
      <div className="stack seats">
        <small aria-live="polite">{!check.valid?'阵容不可用，请重新排阵。':check.warnings.length?'红标位置错配，能力会下降。':'点击两名球员交换位置。'}
          {picked&&<> 已选 {picked.quality} {playerName(picked)} · {picked.position} · OVR {rating(picked)}</>}
        </small>
        <h3>替补席　{g.benchIds.length} / 7</h3>
        {Array.from({length:7},(_,i)=>{
          const p=player(g.benchIds[i])
          return p?<button className="seat" key={i} aria-pressed={selected===p.id} onClick={()=>swap(p.id)}>
            <QPortrait p={p}/>{p.position}　{playerName(p)}<b>{available(p)?rating(p):p.suspendedWeeks?'禁赛':'受伤'}</b>
          </button>:<button key={i} disabled={!reserve.some(t=>t.id===selected&&available(t))} onClick={()=>fill(true)}>空席 {i+1}</button>
        })}
        <h3>预备队　{reserve.length}</h3>
        {reserve.map(p=><button className="seat" key={p.id} aria-pressed={selected===p.id} disabled={!available(p)} onClick={()=>swap(p.id)}>
          <QPortrait p={p}/>{p.position}　{playerName(p)}<b>{available(p)?rating(p):p.suspendedWeeks?'禁赛':'受伤'}</b>
        </button>)}
      </div>
    </div>
  </Modal>
}
