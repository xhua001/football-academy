import {useState,type CSSProperties} from 'react'
import {defaultClubIdentity,kitInk} from '../data/clubIdentity'
import {WandSparkles,Flag,Hammer,Sparkles,Link2,ShieldCheck} from 'lucide-react'
import {formations} from '../data/formations'
import {tacticalLinks} from '../data/tactics'
import {autoBestLineup,available,publicPlayerName as playerName,validateLineup} from '../engine/protagonist'
import {forfeitPendingMatch} from '../engine/seasonEngine'
import {autoAssignMatchRoles,evaluateLineupChemistry} from '../engine/tacticsEngine'
import {applyLineupPreset,defaultPresetNames,saveLineupPreset} from '../engine/presetEngine'
import type {FormationId,MatchRoles} from '../engine/types'
import {Modal,QPortrait,rating,rivalName,tiers,type PlayProps} from './ui'
import {describeBonus} from './CampusBuildModal'
import {TeamAutoEquipPanel,type WorkshopTab} from './WorkshopModal'

export function PitchLineupBoard({game:g,commit,close,kickoff,openWorkshop}:PlayProps & {
  kickoff:()=>void
  openWorkshop?:(tab?:WorkshopTab)=>void
}){
  const [selected,setSelected]=useState('')
  const [warn,setWarn]=useState(false)
  const [autoEquipOpen,setAutoEquipOpen]=useState(false)
  const shape=formations[g.formation]
  const {primary,secondary}=g.clubIdentity?.homeKit ?? defaultClubIdentity.homeKit
  const kitStyle={'--kit-primary':primary,'--kit-secondary':secondary,'--kit-ink':kitInk(primary)} as CSSProperties
  const reserve=g.roster.filter(p=>!g.lineupIds.includes(p.id)&&!g.benchIds.includes(p.id))
  const player=(id:string)=>g.roster.find(p=>p.id===id)
  const picked=player(selected)
  const ready=g.roster.filter(available).length
  const check=validateLineup(g)
  const ovr=Math.round(shape.slots.reduce((sum,slot,i)=>{
    const p=player(g.lineupIds[i])
    return sum+(p?rating(p,slot.position):0)
  },0)/11)
  const startersBySlot=shape.slots.map((_,i)=>player(g.lineupIds[i]))
  const starters=startersBySlot.filter((p):p is NonNullable<typeof p>=>!!p)
  const chemistry=evaluateLineupChemistry(startersBySlot,g.formation,g.chemistryPairs)
  const roles:MatchRoles={...autoAssignMatchRoles(g.roster,g.lineupIds),...g.matchRoles}
  const slotPt=(idx:number)=>{
    const s=shape.slots[idx]
    return {x:s.x*600,y:(s.y*.93+.025)*520}
  }
  function setRole(key:keyof MatchRoles,value:string){
    commit(s=>{
      s.matchRoles={...autoAssignMatchRoles(s.roster,s.lineupIds),...s.matchRoles,[key]:value}
    })
  }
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
  return <><Modal title="战术布阵" close={close} tools={<b>首发 OVR {ovr}</b>}>
    <div className="row wrap">
      <select aria-label="阵型" value={g.formation} onChange={e=>{setSelected('');commit(s=>{s.formation=e.target.value as FormationId})}}>
        {Object.keys(formations).map(id=><option key={id}>{id}</option>)}
      </select>
      <small>{describeBonus(shape.bonuses)}</small>
      <button className="soft" onClick={()=>{setSelected('');commit(s=>autoBestLineup(s))}}><WandSparkles/>一键最优排阵</button>
      <button className="gold" onClick={()=>setAutoEquipOpen(true)}><Sparkles/>首发一键配装</button>
      {match&&<strong>{tiers[match.tier]} · {rivalName(match.rivalId)}</strong>}
      {match&&(ready>=11?<button className="primary" disabled={!check.valid} onClick={kickoff}><Flag/>进入比赛</button>:
        <button className="danger" onClick={()=>{
          if(!warn)setWarn(true)
          else if(commit(s=>forfeitPendingMatch(s),'缺员弃赛，比分 0 ∶ 3'))close()
        }}>{warn?'确认 0 ∶ 3 弃赛':'仅 '+ready+' 人可用 · 缺员弃赛'}</button>)}
    </div>
    <div className="preset-bar">
      <small>阵容预设</small>
      {([0,1,2] as const).map(slot=>{
        const saved=g.lineupPresets?.[slot]
        return <span key={slot} className="preset-slot">
          <button className="soft" disabled={!saved}
            title={saved?`切换至「${saved.name}」（${saved.formation}）`:'尚未保存预设'}
            onClick={()=>{setSelected('');commit(s=>{const r=applyLineupPreset(s,slot);void r},`已切换预设「${saved?.name??defaultPresetNames[slot]}」`)}}>
            {saved?`${saved.name} (${saved.formation})`:`${defaultPresetNames[slot]} · 空`}
          </button>
          <button className="soft" title="将当前阵容保存至此预设槽"
            onClick={()=>commit(s=>{saveLineupPreset(s,slot)},`已保存到「${saved?.name??defaultPresetNames[slot]}」`)}>存</button>
        </span>
      })}
    </div>
    <div className="tactics-strip">
      <div className="row wrap">
        <span className="tactics-head"><Link2/> 战术连携 <b>{chemistry.activeLinks.length}/{tacticalLinks.length}</b>
          {chemistry.pairBonds.length>0&&<small> · 默契搭档 {chemistry.pairBonds.length} 对</small>}</span>
        <div className="link-chips">
          {chemistry.activeLinks.length?chemistry.activeLinks.map(({def})=><span key={def.id}
            className="link-chip" style={{borderColor:def.color,color:def.color}} title={def.condition}>
            {def.name} · {def.summary}
          </span>):<small>调整阵型、特质或共同出战积累默契即可激活连携加成</small>}
        </div>
      </div>
      <details className="tactics-guide"><summary>查看全部 8 组连携条件与默契机制</summary>
        <div className="guide-grid">{tacticalLinks.map(def=>{
          const on=chemistry.activeLinks.some(a=>a.def.id===def.id)
          return <div key={def.id} className={'guide-item'+(on?' on':'')}>
            <strong style={{color:on?def.color:undefined}}>{def.name}{on?' · 已激活':''}</strong>
            <small>{def.condition}</small>
            <small>{def.summary}</small>
          </div>
        })}</div>
        <small>并肩默契：首发共同出战达 3 / 8 / 15 场自动升级为 蓝 / 翠 / 金 搭档连线，提高比赛「连携配合破门」与射门转化。</small>
      </details>
      <div className="tactics-roles">
        <span className="tactics-head"><ShieldCheck/> 战术职责</span>
        <label>队长
          <select aria-label="场上队长" value={roles.captainId??''} onChange={e=>setRole('captainId',e.target.value)}>
            {starters.map(p=><option key={p.id} value={p.id}>{playerName(p)} ({p.position})</option>)}
          </select>
        </label>
        <label>点球手
          <select aria-label="点球主罚手" value={roles.penaltyTakerId??''} onChange={e=>setRole('penaltyTakerId',e.target.value)}>
            {starters.map(p=><option key={p.id} value={p.id}>{playerName(p)} · 射{p.stats.shooting}</option>)}
          </select>
        </label>
        <label>定位球
          <select aria-label="任意球与角球主罚手" value={roles.setPieceTakerId??''} onChange={e=>setRole('setPieceTakerId',e.target.value)}>
            {starters.map(p=><option key={p.id} value={p.id}>{playerName(p)} · 传{p.stats.passing}/射{p.stats.shooting}</option>)}
          </select>
        </label>
        <button className="soft" onClick={()=>commit(s=>{s.matchRoles=autoAssignMatchRoles(s.roster,s.lineupIds)},'已自动推荐最佳战术职责')}>自动推荐</button>
      </div>
    </div>
    <div className="lineup">
      <div className="pitch" style={kitStyle}>
        <svg viewBox="0 0 600 520" preserveAspectRatio="none" aria-label="足球场">
          <g stroke="#ffffffae" fill="none" strokeWidth="2.5">
            <rect x="15" y="15" width="570" height="490"/>
            <path d="M15 260H585 M140 15V99H460V15 M233 15V48H367V15 M140 505V421H460V505 M233 505V472H367V505"/>
            <circle cx="300" cy="260" r="62"/><circle cx="300" cy="260" r="4" fill="white"/>
            <path d="M250 99Q300 145 350 99M250 421Q300 375 350 421"/>
          </g>
          <g className="chem-lines" fill="none" strokeLinecap="round">
            {chemistry.activeLinks.flatMap(({def,edges})=>edges.map(([a,b],idx)=>{
              const p1=slotPt(a), p2=slotPt(b)
              return <line key={def.id+'-'+idx} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y}
                stroke={def.color} strokeWidth="4" strokeOpacity=".58"/>
            }))}
            {chemistry.pairBonds.slice(0,12).map(bond=>{
              const p1=slotPt(bond.aSlot), p2=slotPt(bond.bSlot)
              return <line key={bond.aId+'|'+bond.bId} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y}
                stroke={bond.tier.color} strokeWidth={bond.tier.level>=3?4.5:3} strokeDasharray={bond.tier.level>=3?undefined:'8 6'} strokeOpacity=".86"/>
            })}
          </g>
        </svg>
        {shape.slots.map(({x,y,position},i)=>{
          const p=player(g.lineupIds[i])
          const mismatch=p&&!p.allPositionMastery&&p.position!==position&&p.secondaryPosition!==position
          const bad=p&&!available(p)
          const roleMarks=p?[
            roles.captainId===p.id?'C':'',
            roles.penaltyTakerId===p.id?'点':'',
            roles.setPieceTakerId===p.id?'定':'',
          ].filter(Boolean):[]
          return <button className={'pin '+(mismatch||bad?'mismatch':'')} key={i}
            style={{left:x*100+'%',top:(y*.93+.025)*100+'%'}} aria-pressed={!!p&&p.id===selected}
            disabled={!p&&i!==g.lineupIds.length} onClick={()=>p?swap(p.id):fill(false)}>
            {p&&<><QPortrait p={p}/><strong className="pin-jersey">#{p.jerseyNumber??g.roster.indexOf(p)+1}</strong></>}
            <span>{position} {p?playerName(p):'空缺'}</span>
            {roleMarks.length>0&&<i className="pin-roles" title="战术职责">{roleMarks.join('·')}</i>}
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
            <QPortrait p={p}/>#{p.jerseyNumber??g.roster.indexOf(p)+1} {p.position}　{playerName(p)}<b>{available(p)?rating(p):p.suspendedWeeks?'禁赛':'受伤'}</b>
          </button>:<button key={i} disabled={!reserve.some(t=>t.id===selected&&available(t))} onClick={()=>fill(true)}>空席 {i+1}</button>
        })}
        <h3>预备队　{reserve.length}</h3>
        {reserve.map(p=><button className="seat" key={p.id} aria-pressed={selected===p.id} disabled={!available(p)} onClick={()=>swap(p.id)}>
          <QPortrait p={p}/>#{p.jerseyNumber??g.roster.indexOf(p)+1} {p.position}　{playerName(p)}<b>{available(p)?rating(p):p.suspendedWeeks?'禁赛':'受伤'}</b>
        </button>)}
      </div>
    </div>
  </Modal>
  {autoEquipOpen&&<Modal title="首发一键最优配装" className="workshop-sheet" close={()=>setAutoEquipOpen(false)}>
    <TeamAutoEquipPanel game={g} commit={commit} onApplied={()=>setAutoEquipOpen(false)}/>
    <div className="row wrap">
      <button onClick={()=>setAutoEquipOpen(false)}>关闭</button>
      {openWorkshop&&<button className="soft" onClick={()=>{setAutoEquipOpen(false);openWorkshop('craft')}}><Hammer/>前往装备工坊与合成</button>}
    </div>
  </Modal>}
  </>
}
