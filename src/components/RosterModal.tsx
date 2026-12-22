import {useLayoutEffect,useRef,useState} from 'react'
import {Plus} from 'lucide-react'
import {consumables} from '../data/consumables'
import {difficulties} from '../data/difficulties'
import {statKeys,type Player} from '../data/players'
import {traits} from '../data/traits'
import {getCampusBonuses} from '../engine/campusEngine'
import {passiveBonuses} from '../engine/heroineEngine'
import {equippedPlayer,gearSlots,items,skillLimit} from '../engine/loadout'
import {allocateStat,expNeed,smartAllocate,statCap,useConsumable} from '../engine/progressionEngine'
import {Loadout} from './Loadout'
import {Modal,QPortrait,Quality,Tabs,gradeNames,itemEffect,labels,playerName,rating,type PlayProps} from './ui'

export const canAllocate=(p:Player)=>p.growthPoints>0&&statKeys.some(k=>p.stats[k]<statCap(p))

export function RosterModal({game:g,commit,close,initialPlayerId}:PlayProps & {initialPlayerId?:string}){
  const [id,setId]=useState(()=>g.roster.find(t=>t.id===initialPlayerId)?.id??g.roster[0].id)
  const [tab,setTab]=useState<'growth'|'gear'|'skill'>('growth')
  const selected=useRef<HTMLButtonElement>(null)
  useLayoutEffect(()=>{
    if(initialPlayerId)selected.current?.scrollIntoView({block:'nearest',inline:'nearest'})
  },[initialPlayerId])
  const p=g.roster.find(t=>t.id===id)!
  const boosted=equippedPlayer(p)
  const bonuses=statKeys.filter(k=>boosted.stats[k]!==p.stats[k])
  const worn=(p.loadout??[]).map(key=>items.find(item=>item.id===key)).filter(item=>item!==undefined)
  const gear=worn.filter(item=>item.kind==='gear')
  const skills=worn.filter(item=>item.kind==='skill')
  const tabs={growth:'成长与背包',gear:'装备栏 '+gear.length+'/'+gearSlots.length,skill:'技能栏 '+skills.length+'/'+skillLimit(p.quality)}
  const redline=difficulties[g.difficulty].redline
  const bonus=passiveBonuses(g).academics+getCampusBonuses(g).academics
  const exp=expNeed(p.level)
  const ready=g.roster.filter(canAllocate)
  return <Modal title="球队名册" className="team-sheet" close={close} tools={<>
    <b>{g.roster.length} / 28 人</b>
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
            {gradeNames[p.grade]} · {p.allPositionMastery?'全位置':p.position} · OVR {rating(p)}
            <b>Lv.{p.level}　{p.level===30?'MAX':p.exp+' / '+exp+' EXP'}</b></div>
          <progress value={p.level===30?exp:p.exp} max={exp}/>
          <div className="row wrap"><span className={p.academics+bonus<redline||p.suspendedWeeks?'red':''}>学业 {p.academics} + {bonus} / 及格 {redline}</span>
            疲劳 {p.fatigue} · 士气 {p.morale}
            {!!p.suspendedWeeks&&<b className="red">禁赛 {p.suspendedWeeks} 周</b>}{!!p.injuryWeeks&&<b className="red">受伤 {p.injuryWeeks} 周</b>}</div>
          {!!bonuses.length&&<small className="loadout-bonuses">比赛与探险加成　{bonuses.map(k=>labels[k]+' +'+(boosted.stats[k]-p.stats[k])).join('　')}</small>}
          <Tabs tabs={tabs} value={tab} change={setTab}/>
          {tab==='growth'?<>
            <div className="row"><b>成长点 {p.growthPoints}</b>
              <button className="soft" disabled={!canAllocate(p)} onClick={()=>commit(s=>smartAllocate(s.roster.find(t=>t.id===id)!))}>
                {p.growthPoints&&!canAllocate(p)?'属性已满':'智能分配'}</button></div>
            <div className="stats">{statKeys.map(k=><button key={k} disabled={!p.growthPoints||p.stats[k]>=statCap(p)}
              onClick={()=>commit(s=>allocateStat(s.roster.find(t=>t.id===id)!,k))}>{labels[k]} <b>{p.stats[k]}</b><Plus/></button>)}</div>
            <small>特技 {p.traits.length}/{p.level>=10?3:2}　{p.traits.map(k=>traits.find(t=>t.id===k)).map(t=>t?.name+' · '+t?.description).join('　')||'暂无特技'}</small>
          </>:<Loadout key={id+tab} p={p} kind={tab} worn={tab==='gear'?gear:skills} game={g} commit={commit}/>}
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
