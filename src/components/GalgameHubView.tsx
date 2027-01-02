import {useState} from 'react'
import {Heart, MessageCircle, CalendarDays, ChevronRight, ClipboardList, Sparkles} from 'lucide-react'
import {characterSources} from '../data/assetManifest'
import {findCampusEvent} from '../engine/campusEventsEngine'
import {evaluateMissions} from '../engine/missionEngine'
import {scanWeeklyOpportunities,type OpportunityTarget,type WeeklyOpportunity} from '../engine/opportunityEngine'
import {examRequirements,nextMilestone} from '../engine/seasonEngine'
import type {GameState} from '../engine/types'
import {calendar,weeklyAP} from '../data/calendar'
import {heroineIds, heroines, type Expression} from '../data/heroines'
import {ArtImage, Backdrop} from '../renderer/ArtImage'
import {OnboardingBanner} from './OnboardingBanner'
import {captainName, formatCaptainText, gradeNames, rivalName, tiers, type PlayProps} from './ui'

const talk = {
  lin_qingxia:['队长，今天的训练表我放在你桌上啦。','猜猜今天谁第一个到球场？是我！','练完球，陪我去收一下角旗吧。','上场前记得看看大家的状态。'],
  su_wanqing:['热身做足，别让我追着你跑。','今天步子轻了不少。恢复得不错嘛。','这瓶水……特意给你留的。','累了就歇一会儿，别逞强。'],
  chen_zhiyao:['队长，往光里站一点。','这张够上校报头版了！','合照的话，站我旁边吧。','别动，这一秒我要拍下来。'],
  gu_mingyue:['预算算完了。先去看一眼再花钱。','作业都交齐了，今天可以多练一会儿。','图书馆还有个空位，给你留的。','考试快到了，别忘了给队员补课。'],
  bai_ruoxi:['先抬头观察，再接球。','上次那脚直塞真漂亮！','散场后，留下来陪我踢两脚？','落后也别急。先把阵型稳住。']
}
const expressions:Expression[]=['normal','happy','shy','serious']

export type HealthProps={game:GameState;inspect:(id?:string)=>void}
export function HealthCapsules({game:g,inspect}:HealthProps){
  const {line:redline,bonus}=examRequirements(g)
  const threshold=redline-bonus
  const groups=[
    ['高疲劳',g.roster.filter(p=>p.fatigue>70)],
    ['学业红线下',g.roster.filter(p=>p.academics<threshold)],
    ['伤停',g.roster.filter(p=>p.injuryWeeks>0)]
  ] as const
  return <div className="health-strip">{groups.map(([label,players])=>
    <button key={label} className={players.length?'danger':''} onClick={()=>inspect(players[0]?.id)}>
      {label} {players.length}
    </button>)}</div>
}

type OpenOpportunity=(target:OpportunityTarget)=>void

function OpportunityStrip({opportunities,open}:{opportunities:WeeklyOpportunity[];open:OpenOpportunity}){
  const [more,setMore]=useState(false)
  const visible=more?opportunities.slice(3):opportunities.slice(0,3)
  return <div className="opp-strip" role="group" aria-label="本周机会">
    <span aria-hidden="true">本周机会</span>
    {visible.map(({id,label,badge,urgent,target})=>
      <button key={id} title={label} aria-label={label} data-urgent={urgent} data-kind={target.kind}
        onClick={()=>{setMore(false);open(target)}}>
        {badge}{target.kind==='draft'&&urgent&&' · 本周截止'}
      </button>)}
    {opportunities.length>3&&<button className="opp-more" onClick={()=>setMore(!more)}
      aria-label={more?'返回前三项机会':`查看其余 ${opportunities.length-3} 项本周机会`}>
      {more?'返回':`+${opportunities.length-3}`}
    </button>}
  </div>
}

export function GalgameHubView({game:g,commit,train,invite,lineup,schedule,inspect,openEvent,openMissions,openOpportunity}: Omit<PlayProps,'close'> & HealthProps & {
  train:()=>void; invite:()=>void; lineup:()=>void; schedule:()=>void; openEvent:()=>void; openMissions:()=>void
  openOpportunity:OpenOpportunity
}) {
  const [line,setLine]=useState(0)
  const id=g.selectedHeroineId, h=heroines[id], pending=g.pendingMatch
  const {month,events}=calendar[g.week-1]
  const milestone=nextMilestone(g)
  const season=Math.floor(month%12/3)
  const scene=g.actionPoints===0?'night':g.actionPoints===1?'sunset':['club','campus','roof','pitch'][season]
  const activeEvent=g.activeCampusEvent?findCampusEvent(g.activeCampusEvent.eventId):undefined
  const claimableMissions=evaluateMissions(g).claimableCount
  const opportunities=scanWeeklyOpportunities(g)
  return <section className="gal">
    <Backdrop scene={scene}/>
    <OnboardingBanner game={g} commit={commit} train={train} lineup={lineup} schedule={schedule} invite={invite}/>
    <button className="heroine" aria-label={'和'+h.name+'说话'} onClick={()=>setLine((line+1)%4)}>
      <ArtImage sources={characterSources(id,expressions[line])}/>
    </button>
    <div className="weekly glass">
      <small><CalendarDays/>{gradeNames[g.year]} · {month} 月 · {['冬','春','夏','秋'][season]}季</small>
      <h2>第 <em>{String(g.week).padStart(2,'0')}</em> 周</h2>
      <div className="ap">行动力 <span>{Array.from({length:weeklyAP},(_,i)=><i key={i} className={i<g.actionPoints?'lit':''}/>)}</span> {g.actionPoints}/{weeklyAP} AP</div>
      <p>{events.join(' · ')||'日常训练'}</p>
      {opportunities.length>0&&<OpportunityStrip key={g.week+'-'+opportunities.map(o=>o.id).join('-')}
        opportunities={opportunities} open={openOpportunity}/>}
      {activeEvent&&<button className="event-alert" onClick={openEvent}>
        <Sparkles/><span>本周突发 · {activeEvent.title}</span><b>0 AP</b>
      </button>}
      {milestone&&<button className="milestone" onClick={schedule}>{milestone.weeksAway} 周后 · {milestone.label}</button>}
      <HealthCapsules game={g} inspect={inspect}/>
      <button className={claimableMissions?'gold':'soft'} onClick={openMissions}>
        <ClipboardList/>赛季委托{claimableMissions>0?` · 可领 ${claimableMissions}`:''}<ChevronRight/>
      </button>
      <button className={pending?'gold':'soft'} onClick={pending?lineup:schedule}>
        {pending ? tiers[pending.tier]+' · 对阵 '+rivalName(pending.rivalId) : g.playedThisWeek?'本周已完赛':'预约练习赛'}<ChevronRight/>
      </button>
    </div>
    <div className="duty">
      <div className="row faces">{heroineIds.map(k=><button key={k} aria-label={heroines[k].name} aria-pressed={id===k}
        onClick={()=>{setLine(0);commit(s=>{s.selectedHeroineId=k})}}><ArtImage sources={characterSources(k)}/></button>)}</div>
      <div className="glass bubble">
        <div className="row"><h3>{h.name}</h3><small>{h.role}</small><span className="bond"><Heart/>{g.heroines[id].affection}</span></div>
        <button className="talk" onClick={()=>setLine((line+1)%4)}>{formatCaptainText(talk[id][line],captainName(g))}</button>
        <button className="invite" onClick={invite}><MessageCircle/>邀约 · 1 AP</button>
      </div>
    </div>
  </section>
}
