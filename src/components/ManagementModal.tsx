import {useEffect,useState,type ReactNode} from 'react'
import {ClipboardList} from 'lucide-react'
import {assetSources,characterSources,v2Assets} from '../data/assetManifest'
import {coaches,type CoachDefinition} from '../data/coaches'
import {consumables} from '../data/consumables'
import {heroines} from '../data/heroines'
import {activities,sponsors} from '../data/sponsors'
import {detectActiveCombos} from '../engine/campusEngine'
import {COACH_EXP_THRESHOLDS,coachLevelScale,coachWeeklyMorale,getCoachProgress} from '../engine/draftAndCoachEngine'
import type {CoachProgress} from '../engine/types'
import {canRecruitCoach,cancelSponsor,coachTerms,previewActivity,recruitCoach,renewSponsor,runActivity,
  selectCoach,signSponsor,sponsorPayout,sponsorSlots,weeklyBudget} from '../engine/managementEngine'
import {evaluateMissions} from '../engine/missionEngine'
import {scanWeeklyOpportunities} from '../engine/opportunityEngine'
import {buyConsumable} from '../engine/progressionEngine'
import {nextMilestone} from '../engine/seasonEngine'
import {ArtImage,Backdrop} from '../renderer/ArtImage'
import {cash,itemEffect,labels,Modal,percent,useOverlay,type PlayProps} from './ui'
import {describeBonus} from './CampusBuildModal'
import {Expedition, ExpeditionCard} from './Expedition'
import {ScoutingPanel} from './ScoutingPanel'
import {TrainingCampPanel} from './DevelopmentPanels'
import {HonorsPanel} from './HonorsPanel'
import {ClubCulturePanel} from './ClubCulturePanel'
import {ClubIdentityPanel} from './ClubIdentityPanel'
import {CareAndCupPanel} from './CareAndCupPanel'

const tabs={ledger:'经营账本',camp:'特训合宿',cup:'交流杯与理疗',honors:'荣誉与情报',fans:'粉丝与名宿',identity:'形象定制',scout:'球探特招',coach:'教练席',sponsor:'赞助商',club:'社团活动',shop:'道具商店'}
export type ManagementTab=keyof typeof tabs
const groups:{label:string;tabs:ManagementTab[]}[]=[
  {label:'日常经营',tabs:['ledger','sponsor','coach','shop']},
  {label:'声望与建队',tabs:['scout','camp','cup','identity']},
  {label:'校园生态',tabs:['club','fans','honors']},
]
const specialties={...labels,expBonus:'训练经验',youthBonus:'高一高二成长'}
function strengths(c:CoachDefinition,level:number){
  const scale=coachLevelScale(level)
  const gains=Object.entries(c.trainingBonus).map(([k,v])=>specialties[k as keyof typeof specialties]+' +'+Number((v*scale*100).toFixed(2))+'%')
  const morale=coachWeeklyMorale(c,level)
  if(morale)gains.push('每周士气合计 +'+morale)
  if(c.officialBonus)gains.push('正式赛战力 +'+percent(c.officialBonus))
  if(c.possessionBonus)gains.push('控球 +'+percent(c.possessionBonus))
  if(c.counterDefense)gains.push('反击防线 +'+percent(c.counterDefense))
  if(c.fatigueReduction)gains.push('比赛消耗 -'+percent(c.fatigueReduction))
  if(c.supplyBonus)gains.push('中场补给 +'+percent(c.supplyBonus))
  if(c.flexibleFormation)gains.push('灵活变阵')
  if(c.moraleAmplifier)gains.push('高士气增益强化')
  return gains.join(' · ')||'基础训练，无额外加成'
}

function CoachLevel({level,exp}:CoachProgress){
  const start=COACH_EXP_THRESHOLDS[level-1]
  const next=level===5?undefined:COACH_EXP_THRESHOLDS[level]
  return <div className="coach-level">
    <div><b>Lv.{level}</b><strong>×{coachLevelScale(level).toFixed(2)}</strong>
      <span>EXP {exp}{next?' / '+next:' · 满级'}</span></div>
    <progress aria-label="执教升级进度" max={next?next-start:1} value={next?exp-start:1}/>
    {next&&<small>再获 {next-exp} EXP，执教加成升至 ×{coachLevelScale(level+1).toFixed(2)}</small>}
    <small><span data-active={level>=3}>Lv.3 每周全队士气 +2</span> · <span data-active={level>=5}>Lv.5 关键时刻成功率 +2 个百分点</span></small>
  </div>
}
function payout(s:typeof sponsors[number],level:number){
  if(!level)return '未签约'
  const {funds,points}=sponsorPayout(s,level)
  return cash(funds)+' / '+points+' 训练点'
}

type Activity=typeof activities[number]
type Show={event:Activity;gain:ReturnType<typeof previewActivity>}
const scenes:Record<string,[string,string]>={
  festival:['campus','从操场到校门，都是为球队加油的声音。'],
  juggle:['pitch','最后一球落地，新生们笑成一团。'],
  review:['library','合上习题册，窗外的天已经亮了。'],
  charity:['sunset','终场后，爷爷奶奶排队来和大家击掌。'],
  interview:['roof','快门一响，今天的笑脸登上了校报。'],
  rain:['pitch','雨声也盖不住大家的口号。'],
  health:['clinic','下次上场前，大家都会自己缠护踝了。'],
  film:['night','银幕暗下，战术本上又多了几条跑位线。']
}
function Rewards({event:a,gain:v,progress=1}:Show & {progress?:number}){
  const n=(value:number)=>Number((value*progress).toFixed(1))
  return <span className="activity-gains">
    人气 +{n(v.reputation)} {v.interview&&<b>专访 ×3</b>} · 人均士气 +{n(v.morale)} · 人均学业 +{n(v.academics)}
    <small>{heroines[a.heroine].name} 好感 +{n(v.affection)}{v.satisfaction&&' · 未满级合同满意度 +1'}</small>
  </span>
}
function ActivityShow({show,done}:{show:Show;done:()=>void}){
  const ref=useOverlay<HTMLButtonElement>()
  const [progress,setProgress]=useState(0)
  const [scene,line]=scenes[show.event.id]
  useEffect(()=>{
    const start=performance.now()
    const timer=window.setInterval(()=>{
      const t=Math.min(1,(performance.now()-start)/850)
      setProgress(t)
      if(t===1)window.clearInterval(timer)
    },40)
    const end=window.setTimeout(done,1500)
    return ()=>{window.clearInterval(timer);window.clearTimeout(end)}
  },[done])
  return <div className="shade" onClick={done}>
    <button ref={ref} className="club-show" onKeyDown={e=>{if(e.key==='Escape')done()}}>
      <Backdrop scene={scene}/><ArtImage className="club-hero" sources={characterSources(show.event.heroine,'happy')}/>
      <span className="club-caption"><b>{show.event.name}</b>{line}
        <Rewards {...show} progress={progress}/><progress max={1} value={progress}/><small>点击跳过</small>
      </span>
    </button>
  </div>
}

export function ManagementModal({game:g,commit,close,openRoster,openWorkshop,openMissions,initialTab='ledger'}:PlayProps & {
  openRoster:()=>void
  openWorkshop?:()=>void
  openMissions?:()=>void
  initialTab?:ManagementTab
}){
  const [tab,setTab]=useState<ManagementTab>(initialTab)
  const [cancel,setCancel]=useState('')
  function selectTab(next:ManagementTab){
    setTab(next)
    setCancel('')
  }
  useEffect(()=>selectTab(initialTab),[initialTab])
  const activeGroup=groups.find(group=>group.tabs.includes(tab))!
  const pendingTabs=new Set<ManagementTab>()
  for(const {target} of scanWeeklyOpportunities(g)){
    if(target.kind==='manage')pendingTabs.add(target.tab)
  }
  const [notice,setNotice]=useState<{title:string;body:ReactNode}>()
  const [show,setShow]=useState<Show>()
  const [exploring,setExploring]=useState(false)
  const slots=sponsorSlots(g)
  const {bill,bond,campus,coach,monthlySponsors,monthlyPoints,weeksLeft}=weeklyBudget(g)
  const net=bill.income-bill.upkeep-bill.coachSalary
  const due=weeksLeft?'距月结 '+weeksLeft+' 周':'本周末月结'
  const spring=[25,26].includes(g.week)
  const milestone=nextMilestone(g)
  const claimableMissions=evaluateMissions(g).claimableCount
  const coachDiscount=g.activePerks?.includes('coach_discount')&&<span className="badge">75折</span>

  function appoint(c:CoachDefinition,hired:boolean){
    if(!commit(s=>hired?selectCoach(s,c.id):recruitCoach(s,c.id)))return
    const {signingFee,monthlySalary}=coachTerms(g,c)
    const progress=getCoachProgress(g,c.id)
    setNotice({title:'教练履新确认卡',body:<>
      <h3>{c.name} · {c.title}</h3><CoachLevel {...progress}/>
      <p>{strengths(c,progress.level)}</p>
      <p>中场 · {c.halftimeTactic.name}　基础效果 · {c.halftimeTactic.description}</p>
      <small>{hired?'免费切换':'已付签字费 '+cash(signingFee)+' · 1 AP'}　月薪 {cash(monthlySalary)} {coachDiscount}</small>
    </>})
  }
  function sign(s:typeof sponsors[number],level:number){
    if(!commit(t=>level?renewSponsor(t,s.id):signSponsor(t,s.id)))return
    setCancel('')
    setNotice({title:level?'续约确认卡':'签约确认卡',body:<>
      <h3>{s.name} · Lv.{level+1}</h3>
      <p>每月收益　{payout(s,level)} → {payout(s,level+1)}</p>
      <div className="notice">{level?'顾明月：“这笔增收，正好留给下个月的训练。”':'陈知遥：“握手的照片拍好啦，下一期校报见！”'}</div>
    </>})
  }
  return <><Modal title="部室经营" close={close} tools={<>
    <small>{cash(g.funds)} · 人气 {g.reputation} · {g.actionPoints} AP</small>
    {openMissions&&<button className={claimableMissions?'gold':'soft'} onClick={openMissions}>
      <ClipboardList/>赛季委托{claimableMissions>0?` (${claimableMissions})`:''}
    </button>}
  </>}>
    <nav className="manage-groups" aria-label="经营分组">
      {groups.map(group=>{
        const pending=group.tabs.some(key=>pendingTabs.has(key))
        return <button key={group.label} aria-pressed={activeGroup===group}
          onClick={()=>selectTab(activeGroup===group?tab:group.tabs[0])}>
          {group.label}{pending&&<span className="manage-dot" role="img" aria-label="有本周机会"/>}
        </button>
      })}
    </nav>
    <nav className="tabs manage-tabs" aria-label={activeGroup.label}>
      {activeGroup.tabs.map(key=><button key={key} aria-pressed={tab===key} onClick={()=>selectTab(key)}>
        {tabs[key]}{pendingTabs.has(key)&&<span className="manage-dot" role="img" aria-label="有本周机会"/>}
      </button>)}
    </nav>
    {tab==='scout'&&<ScoutingPanel game={g} commit={commit}/>}
    {tab==='camp'&&<TrainingCampPanel game={g} commit={commit}/>}
    {tab==='cup'&&<CareAndCupPanel game={g} commit={commit}/>}
    {tab==='honors'&&<HonorsPanel game={g} commit={commit}/>}
    {tab==='fans'&&<ClubCulturePanel game={g} commit={commit}/>}
    {tab==='identity'&&<ClubIdentityPanel game={g} commit={commit}/>}
    {tab==='ledger'&&<div className="stack">
      <div className="ledger-hero"><div>第 {g.week} 周 · 预计经营净结余<strong>{cash(net)}</strong></div>
        <div>预计收入<b>{cash(bill.income)}</b></div><div>设施维护<b>{cash(bill.upkeep)}</b></div>
        <div>本周应付薪资<b>{cash(bill.coachSalary)}</b></div></div>
      <div className="cards">
        <article className="card"><h3>本周收支</h3>
          <span>基础补贴 {cash(bill.baseSubsidy)} · 设施 {cash(bill.facilityIncome)}</span>
          <span>月补贴 {cash(bill.monthlySubsidy)} · 赞助 {cash(bill.sponsorIncome)}{bill.fanIncome>0&&' · 粉丝周边 '+cash(bill.fanIncome)}</span>
          <b>训练点 +{bill.points}</b>
          <small>顾明月 · 建设与维护减免 {percent(bond.discount)}{g.activePerks?.includes('upkeep_cut')&&' · 精明后勤 -20%'}{g.week===25&&' · 检修费翻倍'}</small>
          {(bill.salaryShortfall>0||bill.upkeepShortfall>0)&&<b className="red">经费缺口 {cash(bill.salaryShortfall+bill.upkeepShortfall)}</b>}
        </article>
        <article className="card"><h3>{due}</h3>
          <span>每月赞助 {cash(monthlySponsors)} · {monthlyPoints} 训练点</span>
          <span>主教练 {coach.name} · 月薪 {cash(coach.monthlySalary)}</span>
          <small>仅在任教练领取薪资</small>
          <button className="soft" onClick={()=>selectTab('sponsor')}>赞助合同 {g.sponsors.length} / {slots}</button>
        </article>
        <article className="card"><h3>校园相性 · {detectActiveCombos(g.facilities).length} / 16</h3>
          <span>{describeBonus(campus)||'建设施获得加成'}</span>
          {milestone&&<small>{milestone.weeksAway} 周后 · {milestone.label}</small>}
        </article>
      </div>
    </div>}
    {tab==='coach'&&<div className="cards coach-grid">{coaches.map(c=>{
      const active=g.activeCoachId===c.id,hired=g.hiredCoachIds.includes(c.id)
      const progress=getCoachProgress(g,c.id)
      const {signingFee,monthlySalary}=coachTerms(g,c)
      return <article className={'card'+(active?' highlight':'')} key={c.id}>
        <div className="row"><ArtImage className="coach-face" sources={assetSources(v2Assets.coaches[c.id])}/>
          <div><h3>{c.name} {active&&'· 在任'}</h3><span className="badge">{c.tier?'T'+c.tier+' · ':''}{c.title}</span></div>
        </div>
        <CoachLevel {...progress}/>
        <span>{strengths(c,progress.level)}</span>
        <small>中场 · {c.halftimeTactic.name}　基础效果 · {c.halftimeTactic.description}</small>
        <small>{c.requiredReputation?'人气 '+g.reputation+' / '+c.requiredReputation:'初始开放'}
          {c.unlockTrophy==='city_cup'?' 或城市赛冠军':c.unlockTrophy?' 或全国赛四强':''}</small>
        <b>签字费 {cash(signingFee)} · 月薪 {cash(monthlySalary)} {coachDiscount}</b>
        <button className="soft" disabled={active||(!hired&&!canRecruitCoach(g,c.id))} onClick={()=>appoint(c,hired)}>
          {active?'现任主教练':hired?'免费切换上任':'招募并上任 · 1 AP'}</button>
      </article>
    })}</div>}
    {tab==='sponsor'&&<>
      <p>签约 {g.sponsors.length}/{slots}　{due} · {spring?'春季续约窗口开放中':'第 25–26 周可续约'}</p>
      <div className="cards">{sponsors.map(s=>{
        const level=g.sponsors.find(c=>c.sponsorId===s.id)?.satisfaction??0
        return <article className={'card '+(level?'highlight':'')} key={s.id}>
          <div className="row"><ArtImage className="sponsor-mark" sources={assetSources(v2Assets.sponsors[s.id])}/>
            <div><small>T{s.tier} · {level?'满意度 Lv.'+level:'需要人气 '+s.reputation}</small><h3>{s.name}</h3></div>
          </div>
          <progress aria-label="满意度" max={3} value={level}/>
          <span>每月 {payout(s,level||1)}</span>
          <small>{level===3?'满意度已满':'下一级 '+payout(s,(level||1)+1)}</small>
          {level?<div className="row wrap">
            <button onClick={()=>{if(cancel===s.id){commit(t=>cancelSponsor(t,s.id));setCancel('')}else setCancel(s.id)}}>{cancel===s.id?'确认解约':'解约'}</button>
            {cancel===s.id?<button onClick={()=>setCancel('')}>保留</button>:
              <button disabled={!g.actionPoints||!spring||level>=3} onClick={()=>sign(s,level)}>续约 · 1 AP</button>}
          </div>:<button disabled={!g.actionPoints||g.reputation<s.reputation||g.sponsors.length>=slots} onClick={()=>sign(s,0)}>签约 · 1 AP</button>}
        </article>
      })}</div>
    </>}
    {tab==='club'&&<div className="cards">
      <ExpeditionCard game={g} open={()=>setExploring(true)}/>
      {activities.map(event=>{
      const gain=previewActivity(g,event)
      return <article key={event.id} className="card">
        <h3>{event.name}</h3><Rewards event={event} gain={gain}/>
        <button disabled={!g.actionPoints||g.funds<event.cost} onClick={()=>{
          if(commit(s=>runActivity(s,event.id)))setShow({event,gain})
        }}>举办 · 1 AP · {cash(event.cost)}</button>
      </article>
    })}</div>}
    {tab==='shop'&&<div className="cards">{consumables.map(c=>{
      const locked=c.id==='endurance'&&!bond.advancedDrink
      const supply=({noodles:'食物 · 疲劳 -12',electrolyte:'水 · 疲劳 -16',recovery:'饮品 · 疲劳 -45',tea:'饮品 · 士气 +20'} as Record<string,string>)[c.id]
      const held=g.consumables[c.id]??0
      return <article key={c.id} className="card">
        <h3>{c.name} · 持有 {held}</h3><small>{itemEffect(c)}</small>
        {supply&&<span className="badge">中场补给 · {supply}</span>}
        <div className="row wrap">
          <button disabled={locked||g.funds<c.price} onClick={()=>commit(s=>buyConsumable(s,c.id),'已放入球队名册的背包')}>{locked?'苏晚晴 Lv.4 解锁':'购买 · '+cash(c.price)}</button>
          {held>0&&<button className="soft" onClick={openRoster}>前往名册使用</button>}
        </div>
      </article>
    })}</div>}
  </Modal>
  {notice&&<Modal className="sign-card" title={notice.title} close={()=>setNotice(undefined)}>
    {notice.body}<button className="primary" onClick={()=>setNotice(undefined)}>知道了</button>
  </Modal>}
  {show&&<ActivityShow show={show} done={()=>setShow(undefined)}/>}
  {exploring&&<Expedition game={g} commit={commit} openRoster={openRoster} openWorkshop={openWorkshop} close={()=>setExploring(false)}/>}
  </>
}
