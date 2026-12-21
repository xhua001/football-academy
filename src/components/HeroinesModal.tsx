import {Heart} from 'lucide-react'
import {characterSources} from '../data/assetManifest'
import {heroineIds,heroineEvents,heroines,bondNames,bondThresholds} from '../data/heroines'
import {chooseGraduationPartner,passiveBonuses,selectHeroineEvent} from '../engine/heroineEngine'
import type {HeroineId} from '../engine/types'
import {ArtImage} from '../renderer/ArtImage'
import type {Story} from './VisualNovelModal'
import {Modal,percent,type PlayProps} from './ui'

export function HeroinesModal({game:g,commit,close,invite,story}:PlayProps & {
  invite:(id:HeroineId)=>void; story:(s:Story)=>void
}) {
  const p=passiveBonuses(g)
  const effects={
    lin_qingxia:'训练 +'+percent(p.training)+' · 燃魂 +'+percent(p.spirit),
    su_wanqing:'恢复 +'+p.recovery+' · 受伤风险 −'+percent(p.injuryReduction)+(p.advancedDrink?' · 特调已开放':''),
    chen_zhiyao:'胜场人气 +'+percent(p.reputation)+' · 满意度 +'+p.satisfaction+(p.interview?' · 专访强化':''),
    gu_mingyue:'考试 +'+p.academics+' · 建设维护 −'+percent(p.discount),
    bai_ruoxi:'正式赛战术 +'+percent(p.tactics)+(p.scouting?' · 球探报告':'')
  }
  const gift=g.year===3&&g.week===51
  return <Modal title="青春羁绊" close={close} tools={<b>{g.actionPoints} AP</b>}>
    {gift&&<p className="notice">仅本周可将毕业纪念球送给一位达到 Lv.5 的伙伴。{g.graduationChoice&&<button onClick={()=>commit(s=>chooseGraduationPartner(s,null))}>收回纪念球</button>}</p>}
    <div className="cards bonds">{heroineIds.map(id=>{
      const h=g.heroines[id], data=heroines[id], event=selectHeroineEvent(g,id)
      const chapters=heroineEvents.filter(e=>e.heroineId===id&&h.completedEvents.includes(e.id))
      return <article className="card" key={id}>
        <div className="row"><ArtImage className="face" sources={characterSources(id)}/>
          <div><h3>{data.name}</h3><small>{data.role}</small></div>
        </div>
        <div className="row"><Heart/>Lv.{h.bondLevel} {bondNames[h.bondLevel-1]}　{h.affection}/{bondThresholds[Math.min(4,h.bondLevel)]}</div>
        <progress max={100} value={h.affection}/><small>{effects[id]}</small>
        <button className="primary" disabled={!g.actionPoints} onClick={()=>invite(id)}>{event?.title??'日常邀约'} · 1 AP</button>
        <button disabled={g.selectedHeroineId===id} onClick={()=>commit(s=>{s.selectedHeroineId=id})}>{g.selectedHeroineId===id?'今日值班':'设为值班'}</button>
        {gift&&h.bondLevel===5&&<button className="gold" disabled={g.graduationChoice===id} onClick={()=>commit(s=>chooseGraduationPartner(s,id))}>{g.graduationChoice===id?'已赠送':'送纪念球'}</button>}
        {!!chapters.length&&<details><summary>剧情回放 · {chapters.length}</summary>
          {chapters.map(e=><button key={e.id} onClick={()=>story({event:e,replay:true})}>{e.title}</button>)}</details>}
      </article>
    })}</div>
  </Modal>
}
