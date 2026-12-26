import {useLayoutEffect,useRef,useState} from 'react'
import {BookOpen,Compass,Hammer,Plus} from 'lucide-react'
import {consumables} from '../data/consumables'
import {difficulties} from '../data/difficulties'
import {statKeys,type Player} from '../data/players'
import {traits} from '../data/traits'
import {getCampusBonuses} from '../engine/campusEngine'
import {passiveBonuses} from '../engine/heroineEngine'
import {equippedPlayer,gearSlots,items,loadoutResonance,skillLimit} from '../engine/loadout'
import {allocateStat,expNeed,smartAllocate,statCap,useConsumable} from '../engine/progressionEngine'
import {isTrainableTrait,trainableTraitIds,trainPlayerTrait,traitSlotCap,traitStudyCost} from '../engine/scoutingEngine'
import {applyCareService,canUseCareService,careServices} from '../engine/careAndCupEngine'
import {Loadout} from './Loadout'
import {PositionAwakenPanel} from './DevelopmentPanels'
import {claimableMilestoneCount,type WorkshopTab} from './WorkshopModal'
import {Modal,QPortrait,Quality,Tabs,gradeNames,itemEffect,labels,playerName,rating,traitName,type PlayProps} from './ui'

export const canAllocate=(p:Player)=>p.growthPoints>0&&statKeys.some(k=>p.stats[k]<statCap(p))

export function RosterModal({game:g,commit,close,initialPlayerId,openWorkshop,openScouting}:PlayProps & {
  initialPlayerId?:string
  openWorkshop?:(tab?:WorkshopTab)=>void
  openScouting?:()=>void
}){
  const [id,setId]=useState(()=>g.roster.find(t=>t.id===initialPlayerId)?.id??g.roster[0].id)
  const [tab,setTab]=useState<'growth'|'gear'|'skill'|'trait'|'develop'>('growth')
  const [replaceTrait,setReplaceTrait]=useState('')
  const selected=useRef<HTMLButtonElement>(null)
  useLayoutEffect(()=>{
    if(initialPlayerId)selected.current?.scrollIntoView({block:'nearest',inline:'nearest'})
  },[initialPlayerId])
  const p=g.roster.find(t=>t.id===id)!
  const boosted=equippedPlayer(p)
  const res=loadoutResonance(p)
  const bonuses=statKeys.filter(k=>boosted.stats[k]!==p.stats[k])
  const worn=(p.loadout??[]).map(key=>items.find(item=>item.id===key)).filter(item=>item!==undefined)
  const gear=worn.filter(item=>item.kind==='gear')
  const skills=worn.filter(item=>item.kind==='skill')
  const tCap=traitSlotCap(p)
  const tabs={
    growth:'成长与背包',
    gear:'装备栏 '+gear.length+'/'+gearSlots.length,
    skill:'技能栏 '+skills.length+'/'+skillLimit(p.quality),
    trait:'特技研修 '+p.traits.length+'/'+tCap,
    develop:p.awakening?'转职与觉醒 ★':'转职与觉醒',
  }
  const replaceableTraits=p.traits.filter(isTrainableTrait)
  const traitFull=p.traits.length>=tCap
  const activeReplace=replaceableTraits.some(t=>t===replaceTrait)?replaceTrait:(replaceableTraits[0]??'')
  const redline=difficulties[g.difficulty].redline
  const bonus=passiveBonuses(g).academics+getCampusBonuses(g).academics
  const exp=expNeed(p.level)
  const ready=g.roster.filter(canAllocate)
  const claimable=claimableMilestoneCount(g)
  return <Modal title="球队名册" className="team-sheet" close={close} tools={<>
    <b>{g.roster.length} / 28 人</b>
    {openScouting&&<button className={g.pendingScoutOffer?'gold':'soft'} onClick={openScouting}>
      <Compass/>球探寻才{g.pendingScoutOffer&&<span className="points-badge">待签约</span>}
    </button>}
    {openWorkshop&&<button className={claimable?'gold':'soft'} onClick={()=>openWorkshop(claimable?'codex':'craft')}>
      <Hammer/>装备工坊{claimable>0&&<span className="points-badge">图鉴可领</span>}
    </button>}
    <button className="gold" disabled={!ready.length}
      onClick={()=>commit(s=>s.roster.filter(canAllocate).forEach(smartAllocate),'已为 '+ready.length+' 人智能加点')}>
      全队一键智能加点
    </button>
  </>}>
    <div className="roster">
      <div className="stack roster-list">
        {g.roster.map(t=><button className="seat" key={t.id} ref={p===t?selected:null} aria-pressed={p===t} onClick={()=>setId(t.id)}>
          <QPortrait p={t}/><div>{playerName(t)}{t.growthPoints>0&&<span className="points-badge">+{t.growthPoints} 点</span>}
            <small>{t.position} · {g.lineupIds.includes(t.id)?'首发':g.benchIds.includes(t.id)?'替补':'预备'}
            {t.suspendedWeeks?' 禁赛':t.injuryWeeks?' 受伤':t.academics+bonus<redline?' 学业预警':''}</small></div>
        </button>)}
      </div>
      <div className="stack">
        <section className="card">
          <div className="row wrap"><QPortrait p={p}/><h3>{playerName(p)}</h3><Quality p={p}/>
            {gradeNames[p.grade]} · {p.allPositionMastery?'全位置':p.position+(p.secondaryPosition?'/'+p.secondaryPosition:'')} · OVR {rating(p)}
            <b>Lv.{p.level}　{p.level===30?'MAX':p.exp+' / '+exp+' EXP'}</b></div>
          <progress value={p.level===30?exp:p.exp} max={exp}/>
          <div className="row wrap"><span className={p.academics+bonus<redline||p.suspendedWeeks?'red':''}>学业 {p.academics} + {bonus} / 及格 {redline}</span>
            疲劳 {p.fatigue} · 士气 {p.morale}
            {!!p.suspendedWeeks&&<b className="red">禁赛 {p.suspendedWeeks} 周</b>}{!!p.injuryWeeks&&<b className="red">受伤 {p.injuryWeeks} 周</b>}
            {(p.injuryWeeks>0||p.fatigue>=40)&&<button className="soft" disabled={!canUseCareService(g,'rehab_therapy',p.id).ok}
              title={careServices.rehab_therapy.summary}
              onClick={()=>commit(s=>{applyCareService(s,'rehab_therapy',p.id)},`${playerName(p)} 完成理疗康复`)}>快速理疗</button>}
            {(p.academics+bonus<redline||p.suspendedWeeks>0)&&<button className="soft" disabled={!canUseCareService(g,'academic_tutoring',p.id).ok}
              title={careServices.academic_tutoring.summary}
              onClick={()=>commit(s=>{applyCareService(s,'academic_tutoring',p.id)},`${playerName(p)} 完成考前补习`)}>考前补习</button>}</div>
          {!!bonuses.length&&<small className="loadout-bonuses">比赛与探险加成　{bonuses.map(k=>{
            const total=res.totalStatBonus[k]
            const rBonus=res.resonanceStatBonus[k]
            const iBonus=res.itemStatBonus[k]
            if(rBonus>0&&iBonus>0)return `${labels[k]} +${total}（物品+${iBonus} 共鸣+${rBonus}）`
            if(rBonus>0)return `${labels[k]} +${total}（共鸣）`
            return `${labels[k]} +${total}`
          }).join('　')}{res.gearSet?.staminaSaveRate?'　·　比赛体力消耗 -8%':''}</small>}
          <Tabs tabs={tabs} value={tab} change={setTab}/>
          {tab==='growth'?<>
            <div className="row"><b>成长点 {p.growthPoints}</b>
              <button className="soft" disabled={!canAllocate(p)} onClick={()=>commit(s=>smartAllocate(s.roster.find(t=>t.id===id)!))}>
                {p.growthPoints&&!canAllocate(p)?'属性已满':'智能分配'}</button></div>
            <div className="stats">{statKeys.map(k=><button key={k} disabled={!p.growthPoints||p.stats[k]>=statCap(p)}
              onClick={()=>commit(s=>allocateStat(s.roster.find(t=>t.id===id)!,k))}>{labels[k]} <b>{p.stats[k]}</b><Plus/></button>)}</div>
            <small>特技 {p.traits.length}/{tCap}　{p.traits.map(k=>traits.find(t=>t.id===k)).map(t=>t?.name+' · '+t?.description).join('　')||'暂无特技'}</small>
          </>:tab==='trait'?<div className="stack">
            <small><BookOpen/> 消耗 <b>{traitStudyCost} 训练点 + 1 AP</b> 可研修全部 6 项常规被动特技（当前 {g.trainingPoints} 训练点 · {g.actionPoints} AP）。Lv.10 解锁第 3 特技槽。</small>
            <div className="row wrap">
              {p.traits.length?p.traits.map(tid=>{
                const def=traits.find(t=>t.id===tid)
                const locked=!isTrainableTrait(tid)
                return <span key={tid} className={locked?'badge gold':'badge'}>
                  {def?.name??traitName(tid)}{locked?' · 核心专属':''}
                </span>
              }):<small>当前尚未掌握任何特技。</small>}
            </div>
            {traitFull&&(replaceableTraits.length>0?<label className="row wrap">
              <span>槽位已满 · 选择要替换的常规特技：</span>
              <select value={activeReplace} onChange={e=>setReplaceTrait(e.target.value)} aria-label="选择要替换的常规特技">
                {replaceableTraits.map(tid=><option key={tid} value={tid}>{traitName(tid)}</option>)}
              </select>
            </label>:<small className="red">当前所有槽位均为不可替换的核心专属特技，升级至 Lv.10 解锁第 3 槽后可继续研修。</small>)}
            <div className="trait-grid">
              {trainableTraitIds.map(tid=>{
                const def=traits.find(t=>t.id===tid)!
                const owned=p.traits.includes(tid)
                const cannotReplace=traitFull&&!activeReplace
                const disabled=g.completed||owned||cannotReplace||g.actionPoints<1||g.trainingPoints<traitStudyCost
                return <button key={tid} className="trait-card" disabled={disabled}
                  onClick={()=>commit(s=>trainPlayerTrait(s,p.id,tid,traitFull?activeReplace:undefined),
                    `${playerName(p)} 研修掌握「${def.name}」`)}>
                  <div><strong>{def.name}</strong><small>{def.description}</small></div>
                  <b>{owned?'已掌握':traitFull?'替换研修':'研修'}</b>
                </button>
              })}
            </div>
          </div>:tab==='develop'?<PositionAwakenPanel game={g} commit={commit} player={p}/>:<Loadout key={id+tab} p={p} kind={tab} worn={tab==='gear'?gear:skills} game={g} commit={commit} openWorkshop={openWorkshop}/>}
        </section>
        {tab==='growth'&&<>
          <h3>背包 · 为{playerName(p)}使用</h3>
          <div className="bag">{consumables.map(c=><button key={c.id} disabled={!g.consumables[c.id]} onClick={()=>commit(s=>useConsumable(s,c.id,id),'已使用'+c.name)}>
            {c.name} ×{g.consumables[c.id]??0}<small>{itemEffect(c)}</small>
          </button>)}</div>
        </>}
      </div>
    </div>
  </Modal>
}
