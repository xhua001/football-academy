import {useState} from 'react'
import {statKeys} from '../data/players'
import {dismissRecruitOffer,recruitPlayerFromOffer} from '../engine/seasonEngine'
import {Modal,Portrait,Quality,gradeNames,labels,playerName,rating,rivalName,traitName,type PlayProps} from './ui'

export function PostMatchRecruitModal({game:g,commit}:Omit<PlayProps,'close'>){
  const [pick,setPick]=useState('')
  const [replace,setReplace]=useState('')
  const [skip,setSkip]=useState(false)
  const offer=g.pendingRecruit!
  const full=g.roster.length>=28
  const player=offer.candidates.find(p=>p.id===pick)
  return <Modal title="赛后招募 · 三选一" tools={<b>{g.roster.length} / 28</b>}>
    <div className="stack">
      <p>从{rivalName(offer.rivalId)}选一名球员免费入队。{full&&'名额已满，请同时选择一名离队球员。其装备和技能将退回背包。'}</p>
      <div className="cards three">{offer.candidates.map(p=><button className="card candidate" key={p.id} aria-pressed={p===player} onClick={()=>{setSkip(false);setPick(p.id)}}>
        <Portrait p={p}/><h3><Quality p={p}/>{playerName(p)}</h3><b>{gradeNames[p.grade]} · {p.position} · OVR {rating(p)}</b>
        <div className="stats">{statKeys.map(k=><span key={k}>{labels[k]} {p.stats[k]}</span>)}</div>
        <small>{p.traits.map(traitName).join(' · ')||'暂无特技'}</small>
      </button>)}</div>
      {full&&<select aria-label="离队球员" value={replace} onChange={e=>setReplace(e.target.value)}>
        <option value="">选择离队球员</option>
        {g.roster.filter(p=>!p.isProtagonist).map(p=><option value={p.id} key={p.id}>{playerName(p)} · {p.position} · {p.quality} · Lv.{p.level} · OVR {rating(p)}</option>)}
      </select>}
      <div className="row"><button onClick={()=>skip?commit(dismissRecruitOffer):setSkip(true)}>{skip?'确认放弃本次招募':'放弃招募'}</button>
        <button className="primary" disabled={!player||full&&!replace} onClick={()=>commit(s=>recruitPlayerFromOffer(s,pick,replace),'新球员已入队，已重新排阵')}>{full?'确认替换并':''}招募{player&&playerName(player)}</button></div>
    </div>
  </Modal>
}
