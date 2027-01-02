import {useEffect,useRef,useState,type MouseEvent} from 'react'
import {ArrowRight,ChevronsRight,Footprints,Goal,HeartPulse,Shield,Target,Trophy,User,Users,Zap} from 'lucide-react'
import {assetManifest,characterSources,v2Assets} from '../data/assetManifest'
import {consumables} from '../data/consumables'
import {heroines} from '../data/heroines'
import {statKeys} from '../data/players'
import {seasonRules} from '../engine/achievementEngine'
import {playSfx} from '../engine/audioEngine'
import {getActiveCoach} from '../engine/managementEngine'
import {canPlayFreeKickMinigame} from '../engine/minigameAndGuideEngine'
import {expNeed,previewTrain,smartAllocate,train,useConsumable,type TrainingPreview,type TrainingReport} from '../engine/progressionEngine'
import type {GameState,Player,Stat} from '../engine/types'
import {ArtImage} from '../renderer/ArtImage'
import {canAllocate} from './RosterModal'
import {itemEffect,labels,Modal,percent,playerName,Portrait,rating,useOverlay,type PlayProps} from './ui'

const skipKey='football-academy:skip-training-anim'
const icons={shooting:Target,passing:Footprints,speed:Zap,defense:Shield,stamina:HeartPulse,gk:Goal}
const sorters={
  位置:(a:Player,b:Player)=>a.position.localeCompare(b.position),
  OVR:(a:Player,b:Player)=>rating(b)-rating(a),
  疲劳:(a:Player,b:Player)=>a.fatigue-b.fatigue,
  学业:(a:Player,b:Player)=>a.academics-b.academics
}
type TrainingProps=PlayProps & {openRoster:(id:string)=>void;openMinigame:()=>void}
type Row=TrainingReport['entries'][number]

function StatIcon({stat}:{stat:Stat}){
  const Icon=icons[stat]
  return <span className="drill-icon" aria-hidden="true">
    <ArtImage sources={[v2Assets.trainingIcons[stat]]}/><Icon/>
  </span>
}

function restReason(p:Player){
  return [p.injuryWeeks?'受伤 '+p.injuryWeeks+' 周':'',p.suspendedWeeks?'禁赛 '+p.suspendedWeeks+' 周':'',
    p.fatigue>=100?'满疲劳':''].filter(Boolean).join(' · ')
}

function PlayerGrid({game:g,target,choose}:{game:GameState;target:string;choose:(id:string)=>void}){
  const [sort,setSort]=useState<keyof typeof sorters>('位置')
  const line=seasonRules(g.difficulty,g.challengeModifiers).redline
  return <section className="drill-picker">
    <div className="row wrap"><b>选择特训球员</b>
      {(Object.keys(sorters) as (keyof typeof sorters)[]).map(key=>
        <button key={key} aria-pressed={key===sort} onClick={()=>setSort(key)}>{key}{key==='OVR'?' ↓':' ↑'}</button>)}
      <small>学业红线 {line}</small>
    </div>
    <div className="drill-players">
      {[...g.roster].sort(sorters[sort]).map(p=>{
        const weak=statKeys.reduce((a,b)=>p.stats[a]<=p.stats[b]?a:b)
        const reason=restReason(p)
        return <button key={p.id} disabled={!!reason} aria-pressed={p.id===target} onClick={()=>choose(p.id)}>
          <Portrait p={p}/>
          <span>{playerName(p)} {p.isProtagonist&&!reason&&<em>推荐</em>}
            <small>{p.position} · OVR {rating(p)} · 短板 {labels[weak]} {p.stats[weak]}</small>
          </span>
          <small className="drill-health">疲劳 {p.fatigue}
            <progress value={p.fatigue} max={100} aria-label="疲劳"/>
            <span className={p.academics<line?'red':''}>学业 {p.academics}</span>
          </small>
          {reason&&<small className="red">{reason} · 休战</small>}
        </button>
      })}
    </div>
  </section>
}

// Use live inventory and player status even when displaying a frozen training report.
function Supplies({game:g,commit,p}:Pick<PlayProps,'game'|'commit'> & {p:Player}){
  return <>{consumables.map(c=>{
    const e=c.effect
    if(!g.consumables[c.id]||e.kind!=='status'||(e.stat!=='fatigue'&&e.stat!=='morale'))return null
    const full=e.stat==='fatigue'?p.fatigue===0:p.morale===100
    return <button key={c.id} className="soft" disabled={full}
      onClick={()=>commit(s=>useConsumable(s,c.id,p.id),playerName(p)+'已使用'+c.name)}>
      {c.name} ×{g.consumables[c.id]} · {itemEffect(c)}
    </button>
  })}</>
}

function range(values:number[]){
  if(!values.length)return '0'
  const lo=Math.min(...values), hi=Math.max(...values)
  return lo===hi?String(lo):lo+'～'+hi
}

function Plan({game:g,commit,target,choose,start}:Pick<PlayProps,'game'|'commit'> & {
  target?:string;choose:(id?:string)=>void;start:(plan:TrainingPreview)=>void
}){
  const [stat,setStat]=useState<Stat>('shooting')
  const plans=statKeys.map(k=>previewTrain(g,k,target))
  const plan=plans.find(t=>t.stat===stat)!
  const team=target===undefined?plan:previewTrain(g,stat)
  const coach=getActiveCoach(g)
  const player=(id:string)=>g.roster.find(p=>p.id===id)!
  const names=(ids:string[])=>ids.map(id=>playerName(player(id))).join('、')
  const focused=target!==undefined
  const reason=!plan.entries.length?(focused?'该球员需要休息，请重新选人':'全队暂无可参训球员'):
    !g.actionPoints?'本周 AP 已用完':g.trainingPoints<plan.costPoints?'训练点不足':''
  const tired=g.roster.filter(p=>(!focused||p.id===target)&&(plan.injuryRiskIds.includes(p.id)||p.fatigue>70))
  const youth=Math.max(0,...plan.entries.map(e=>e.youthBonus))
  return <div className="training-plan">
    <div className="drill-modes">
      <button aria-pressed={!focused} onClick={()=>choose()}>
        <Users/><span>全队合练<small>5 训练点 / 1 AP · 疲劳 +16</small></span>
        <small>参训 {team.eligibleIds.length} 人 · 休战 {team.unavailableIds.length} 人</small>
      </button>
      <button aria-pressed={focused} onClick={()=>choose(target??team.eligibleIds[0]??g.roster[0].id)}>
        <User/><span>个人特训<small>3 训练点 / 1 AP · 疲劳 +24</small></span>
        <small>{target?playerName(player(target)):'选择球员'}</small>
      </button>
    </div>
    {target&&<PlayerGrid game={g} target={target} choose={choose}/>}
    <section className="drill-efficiency">
      <div className="row wrap"><b>训练效率拆解</b>
        {plans.map(t=><button key={t.stat} aria-pressed={stat===t.stat} onClick={()=>setStat(t.stat)}>
          {labels[t.stat]} ×{t.totalEfficiency.toFixed(2)}
        </button>)}
      </div>
      <div className="formula">
        <strong>{labels[stat]}总效率 ×{plan.totalEfficiency.toFixed(2)}</strong>
        <span>季节 ×{plan.baseMultiplier}</span><span>设施 / 相性 +{percent(plan.campusBonus)}</span>
        <span>林清夏羁绊 +{percent(plan.heroineBonus)}</span>
        <span>主教练 {coach.name} +{percent(plan.coachBonus)}</span>
        {plan.expBonus>0&&<span>教练 EXP +{percent(plan.expBonus)}</span>}
        {youth>0&&<span>高一、高二成长 +{percent(youth)}</span>}
      </div>
    </section>
    <details className="drill-check">
      <summary tabIndex={0}>查看{labels[stat]}逐人预判与休战名单
        {plan.injuryRiskIds.length>0&&<span className="heat"> · 拉伤风险 {names(plan.injuryRiskIds)}</span>}
        {plan.academicRiskIds.length>0&&<span className="red"> · 学业预警 {names(plan.academicRiskIds)}</span>}
      </summary>
      <table><thead><tr><th>球员</th><th>{labels[stat]}</th><th>EXP</th><th>训后疲劳</th><th>训后学业</th></tr></thead>
        <tbody>{plan.entries.map(e=><tr key={e.playerId}><td>{playerName(player(e.playerId))}</td>
          <td>+{e.expectedGrowth}</td><td>+{e.expectedExp}</td><td className={e.fatigueAfter>70?'heat':''}>{e.fatigueAfter}</td>
          <td className={e.belowRedline?'red':''}>{e.academicsAfter}</td></tr>)}
          {plan.unavailableIds.map(id=><tr key={id}><td>{playerName(player(id))}</td><td colSpan={4}>{restReason(player(id))} · 休战</td></tr>)}
        </tbody>
      </table>
    </details>
    {tired.length>0&&<details className="drill-check">
      <summary tabIndex={0}>快捷补给 · {tired.length} 人建议先恢复或休息</summary>
      {tired.map(p=><div className="drill-row" key={p.id}>
        <b>{playerName(p)} · 疲劳 {p.fatigue} · 士气 {p.morale}</b><Supplies game={g} commit={commit} p={p}/>
      </div>)}
    </details>}
    <div className="row wrap"><h3>{target?playerName(player(target))+' · 个人特训':'全队合练'}</h3>
      {reason?<b className="red">{reason}</b>:<small>点击项目开始训练 · 预计每人收益</small>}
    </div>
    <div className="drill-cards">
      {plans.map(t=><button key={t.stat} disabled={!!reason} onClick={()=>start(t)}>
        <span className="row"><StatIcon stat={t.stat}/><strong>{labels[t.stat]}</strong>
          <small>{t.entries.length} 人参训</small><ArrowRight/></span>
        <span className="drill-yield">属性 +{range(t.entries.map(e=>e.expectedGrowth))}
          <b>EXP +{range(t.entries.map(e=>e.expectedExp))}</b></span>
        {t.injuryRiskIds.length>0&&<small className="heat" title={names(t.injuryRiskIds)}>⚠ {t.injuryRiskIds.length} 人进入疲劳 &gt;70 拉伤风险区</small>}
        {t.academicRiskIds.length>0&&<small className="red" title={names(t.academicRiskIds)}>⚠ {t.academicRiskIds.length} 人将低于学业红线</small>}
      </button>)}
    </div>
  </div>
}

const cues={
  shooting:'支撑脚踩稳，瞄准远角！',passing:'接球前先抬头，看看队友在哪儿！',
  speed:'听哨起跑，第一步再快一点！',defense:'跟住对手，别让出内线！',
  stamina:'稳住呼吸，跟着自己的节奏跑。',gk:'盯住球，扑出去！'
}

function Drill({game:g,report,finish}:{game:GameState;report:TrainingReport;finish:()=>void}){
  const button=useOverlay<HTMLButtonElement>()
  const {stat,entries}=report
  const mentor=stat==='stamina'?'su_wanqing':stat==='shooting'||stat==='passing'?'bai_ruoxi':'lin_qingxia'
  const bg=assetManifest.backgrounds
  const scene=g.actionPoints===0?bg.night:g.actionPoints===1?bg.sunset:bg.pitch
  const sources=[...new Set([v2Assets.backgrounds.training_ground,scene,bg.pitch,bg.sunset,bg.night])]
  return <button className="drill-show" ref={button} onClick={finish}
    onKeyDown={e=>{if(e.key==='Escape')finish();if(e.key==='Tab')e.preventDefault()}}>
    <ArtImage className="drill-ground" sources={sources}/>
    <span className="drill-run">
      <strong><StatIcon stat={stat}/>{labels[stat]}{report.focusedPlayerId?'特训':'合练'}</strong>
      <span className="drill-faces">{entries.slice(0,5).map((e,i)=>
        <span key={e.playerId} style={{animationDelay:i*.09+'s'}}>
          <Portrait p={g.roster.find(p=>p.id===e.playerId)!}/>
          <b>+{e.statAfter-e.statBefore}</b>
        </span>)}</span>
      <span className="drill-progress"/>
      <span>点击任意位置跳过 <ChevronsRight/></span>
    </span>
    <ArtImage className="drill-mentor" sources={characterSources(mentor,'happy')} alt={heroines[mentor].name}/>
    <span className="drill-quote"><b>{heroines[mentor].name}</b>{cues[stat]}</span>
  </button>
}

// EXP resets at each level. Reconstruct only the amount the player actually absorbed.
function gainedExp(e:Row){
  let gain=e.expAfter-e.expBefore
  for(let level=e.levelBefore;level<e.levelAfter;level++)gain+=expNeed(level)
  return gain
}

function Settlement({game:g,commit,report,efficiency,openRoster,again,close}:TrainingProps & {
  report:TrainingReport;efficiency:number;again:()=>void
}){
  const {entries,stat}=report
  const line=seasonRules(g.difficulty,g.challengeModifiers).redline
  const player=(e:Row)=>g.roster.find(p=>p.id===e.playerId)!
  const upgraded=entries.filter(e=>e.levelAfter>e.levelBefore)
  const tired=entries.filter(e=>e.injured||e.fatigueAfter>70)
  const study=entries.filter(e=>e.belowRedline)
  const total=entries.reduce((sum,e)=>sum+e.statAfter-e.statBefore,0)
  const exp=entries.reduce((sum,e)=>sum+gainedExp(e),0)
  return <div className="drill-report">
    <div className="drill-total">
      <StatIcon stat={stat}/>
      <div><h3>{labels[stat]}{report.focusedPlayerId?'特训':'合练'} · {entries.length} 人参训</h3>
        <small>{report.focusedPlayerId&&playerName(player(entries[0]))+' · '}训练效率 ×{efficiency.toFixed(2)}</small></div>
      <strong>总属性 +{total}</strong><strong>总 EXP +{exp}</strong>
    </div>
    {upgraded.length>0&&<section className="drill-awards">
      <h3 className="row"><Trophy/>升级喜报 · {upgraded.length} 人</h3>
      {upgraded.map(e=>{
        const p=player(e)
        return <div className="drill-row" key={p.id}>
          <Portrait p={p}/>
          <div><b>{playerName(p)}　Lv.{e.levelBefore} → Lv.{e.levelAfter}</b>
            <small>新获 +{e.growthPointsGained} 成长点 · 待分配 {p.growthPoints} 点</small>
          </div>
          <button className="gold" disabled={!canAllocate(p)}
            onClick={()=>commit(s=>smartAllocate(s.roster.find(t=>t.id===p.id)!),playerName(p)+'已智能加点')}>
            {canAllocate(p)?'一键智能加点':p.growthPoints?'属性已满':'已分配'}
          </button>
          <button onClick={()=>openRoster(p.id)}>去名册手动加点</button>
        </div>
      })}
    </section>}
    {tired.length>0&&<section className="drill-warning">
      <h3 className="heat">伤病 / 高疲劳预警 · {tired.length} 人</h3>
      {tired.map(e=>{
        const p=player(e)
        return <div className="drill-row" key={p.id}>
          <div><b>{playerName(p)}</b> {e.injured&&<b className="red">拉伤 · 休战 {p.injuryWeeks} 周</b>}
            <small>训后疲劳 {e.fatigueAfter} · 当前疲劳 {p.fatigue} · 士气 {p.morale}</small>
          </div>
          <Supplies game={g} commit={commit} p={p}/>
        </div>
      })}
      <small>疲劳超过 70 建议休息。补给无法缩短伤停时间。</small>
    </section>}
    {study.length>0&&<section>
      <h3 className="red">学业红线预警 · 训后低于 {line} 分</h3>
      <p>{study.map(e=>{
        const p=player(e)
        return playerName(p)+'（当前 '+p.academics+(p.academics>=line?'，已恢复':'')+'）'
      }).join('、')}</p>
      <small>学业仍低于红线时，可安排考前通宵答疑班，或去名册使用核桃牛奶。</small>
    </section>}
    <details className="drill-check">
      <summary tabIndex={0}>全员参训明细表 · {entries.length} 人</summary>
      <table><thead><tr><th>球员</th><th>{labels[stat]}</th><th>EXP 增量</th><th>疲劳</th></tr></thead>
        <tbody>{entries.map(e=><tr key={e.playerId}>
          <td>{playerName(player(e))}</td><td>{e.statBefore} → {e.statAfter}</td>
          <td>+{gainedExp(e)}<progress aria-label="训后等级经验" max={expNeed(e.levelAfter)}
            value={e.levelAfter===30?expNeed(30):e.expAfter}/></td>
          <td className={e.fatigueAfter>70?'heat':''}>{e.fatigueBefore} → {e.fatigueAfter}</td>
        </tr>)}</tbody>
      </table>
    </details>
    <footer className="row">
      {!g.actionPoints?<small>本周 AP 已用完</small>:g.trainingPoints<3&&<small>训练点不足</small>}
      <button onClick={close}>返回</button>
      {g.actionPoints>0&&<button className="primary" disabled={g.trainingPoints<3} onClick={again}>继续训练<ArrowRight/></button>}
    </footer>
  </div>
}

export function TrainingModal(props:TrainingProps){
  const {game:g,commit,close}=props
  const canPlay=canPlayFreeKickMinigame(g)
  const [target,setTarget]=useState<string>()
  const [result,setResult]=useState<{report:TrainingReport;efficiency:number}>()
  const [playing,setPlaying]=useState(false)
  const [skip,setSkip]=useState(()=>{
    try{return localStorage.getItem(skipKey)==='true'}catch{return false}
  })
  const [sessionOnly,setSessionOnly]=useState(false)
  const ignoreUntil=useRef(0)
  useEffect(()=>{
    if(!playing)return
    const timer=window.setTimeout(()=>setPlaying(false),1800)
    return ()=>window.clearTimeout(timer)
  },[playing])

  function start(plan:TrainingPreview){
    let report:TrainingReport|undefined
    const next=commit(s=>{report=train(s,plan.stat,target).report})
    if(!next||!report)return
    setResult({report,efficiency:plan.totalEfficiency})
    if(skip)ignoreUntil.current=performance.now()+300
    else{setPlaying(true);playSfx('whistle')}
  }

  // A second tap on the old card can land on the new backdrop or a consumable.
  function guardRepeatTap(e:MouseEvent){
    if(result&&e.detail>0&&performance.now()<ignoreUntil.current){
      e.preventDefault()
      e.stopPropagation()
    }
  }
  if(result&&playing)return <Drill game={g} report={result.report} finish={()=>{
    ignoreUntil.current=performance.now()+300
    setPlaying(false)
  }}/>
  return <div onMouseDownCapture={guardRepeatTap} onClickCapture={guardRepeatTap}>
    <Modal key={result?'report':'plan'} title={result?'训练成长结算单':'训练中心'} className="training-sheet"
      close={close} tools={<>
        <b>{g.trainingPoints} 训练点 · {g.actionPoints} AP</b>
        <label className="drill-skip">
          <input type="checkbox" role="switch" checked={skip} onChange={e=>{
            const checked=e.target.checked
            setSkip(checked)
            try{localStorage.setItem(skipKey,String(checked));setSessionOnly(false)}catch{setSessionOnly(true)}
          }}/>跳过训练动画{sessionOnly&&'（仅本次）'}
        </label>
      </>}>
      {!result&&<button className="kick-entry gold" disabled={!canPlay} onClick={props.openMinigame}>
        <Target/>射门靶心加练 (0 AP)<span>{canPlay?'每周 1 次':g.completed?'已毕业':'本周已完成'}</span>
      </button>}
      {result?<Settlement {...props} {...result} again={()=>setResult(undefined)}/>:
        <Plan game={g} commit={commit} target={target} choose={setTarget} start={start}/>}
    </Modal>
  </div>
}
