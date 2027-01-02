import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { ArrowLeftRight, Gift, FastForward, Heart, Pause, Play, Zap } from 'lucide-react'
import { consumables } from '../data/consumables'
import { defaultClubIdentity, kitInk } from '../data/clubIdentity'
import { heroines, type HeroineId } from '../data/heroines'
import { heroineCheers } from '../data/cheerAndAlbum'
import { expNeed, smartAllocate, statCap } from '../engine/progressionEngine'
import {
  activateHeroineCheer, activateSpiritBurst, applyHalftimeSupply, computeMatchMvp, finishShootoutAuto, matchChemistry,
  resolveKeyMoment, resolveShootoutKick, resumeFromHalftime, setMentality, substitute, tickMatch,
  type FieldPlay, type MatchEvent, type MatchState, type ShootoutStyle, type ShootoutZone,
} from '../engine/matchEngine'
import { playSfx } from '../engine/audioEngine'
import { publicPlayerName as playerName } from '../engine/protagonist'
import type { settleMatchResult } from '../engine/settlement'
import type { GameState } from '../engine/types'
import { matchCanvas, opposingForward } from '../renderer/matchCanvas'
import { matchColors } from '../renderer/playerSprite'
import { ClubCrestSvg } from './ClubIdentityPanel'
import {
  AceSkillCutIn, CheerCutIn, GoalCutIn, HalftimeDesk, LeaderBanner, MatchBackdrop, MatchComparison,
  MentalityButtons, PenaltyShootoutModal, PlayerArt, PreMatchBriefing, ResultBanner,
  Substitutions, TacticalMoment, WeatherBadge, coachFor, possession,
} from './MatchOverlays'
import { cash, itemEffect, Modal, percent, Sound, type Commit, tiers, type SoundProps } from './ui'
import { LeagueAwards } from './leagueBoard'

export type Live = {match: MatchState; opponent: string; reputationBefore: number; rewards?: ReturnType<typeof settleMatchResult>}
type Props = {game: GameState; commit: Commit; live: Live; update: (m: MatchState) => void; leave: () => void; sound: SoundProps}
type Ace = {skill: NonNullable<MatchEvent['aceSkill']>; player: MatchState['home'][number]; minute: number}
type Replay = {event: MatchEvent; ace?: Ace; special: boolean; power: boolean; review: boolean;
  scene?: NonNullable<MatchState['keyMoment']>['kind']; move?:string}
const minuteSeconds = .64
const minuteLabel = (n: number) => String(n).padStart(2,'0') + '′'
const goal = (e: MatchEvent) => e.type === 'goal' || e.type === 'goal_machine'
const actor = (m: MatchState, e: MatchEvent) =>
  (e.side === 'away' ? m.away : m.home).find(p => p.id === e.playerId)!

type Line = {text:string; tone:'normal'|'highlight'|'golden'}
const line=(minute:number,text:string,tone:Line['tone']='normal'):Line=>({text:minuteLabel(minute)+'　'+text,tone})
const pressureLine=(minute:number)=>line(minute,'领袖威压生效，对方全员能力降低 10%！','golden')

function replayLine(m:MatchState,r:Replay) {
  const e=r.event
  const prefix=(e.side==='away'?'客队':'主队')+' · '
  if(goal(e)) {
    const name=playerName(actor(m,e))
    if(e.side==='home'&&e.linkName&&e.partnerId) {
      const partner=m.home.find(p=>p.id===e.partnerId)
      if(partner)return line(e.minute,`连携配合（${e.linkName}）！${playerName(partner)} 妙传 ${name} 破门！`,'golden')
    }
    return line(e.minute,prefix+name+(r.review?'的进球经回看确认有效！':e.minute>=85?'在最后时刻破门！':'攻破了对方球门！'),'golden')
  }
  const keeper=e.side==='away'?m.home.find(p=>p.id===m.lineupIds[0])!:m.away[0]
  if(r.scene==='keeper_save')return line(e.minute,playerName(keeper)+'用'+r.move+'化解了门前险情！','highlight')
  const shooter=playerName(actor(m,e))
  return line(e.minute,prefix+shooter+(e.type==='save'?'起脚，'+playerName(keeper)+'飞身扑出！':'的射门擦柱而出！'),'highlight')
}

const skipKey='football-academy.skipBriefing'
function readSkip() {
  try {return localStorage.getItem(skipKey)==='1'} catch {return false}
}

function StatsBar({match:m,pressure}:{match:MatchState;pressure:number[]}) {
  const s=m.stats, h=possession(m)
  const momentum=pressure.length ? pressure.reduce((sum,n)=>sum+n,0)/pressure.length : .5
  const links=matchChemistry(m).activeLinks.length
  return <div className="tv-hud">
    <WeatherBadge weather={m.weather}/>
    {links>0&&<strong>连携 ×{links}</strong>}
    <span><b>{h}%</b> 控球 <b>{100-h}%</b></span>
    <span><b>{s.homeShots}/{s.homeShotsOnTarget}</b> 射门/射正 <b>{s.awayShots}/{s.awayShotsOnTarget}</b></span>
    <span><b>{s.homeTackles}</b> 抢断 <b>{s.awayTackles}</b></span>
    <span><b>{s.homeSaves}</b> 扑救 <b>{s.awaySaves}</b></span>
    <span className="momentum" title="最近八次攻防的主客队占比">势头<i><em style={{width:percent(momentum)}}/></i></span>
    {m.leaderId&&<strong>领袖威压 -10%</strong>}
    {m.coachTacticActivated&&m.minute<=m.coachTacticUntil&&
      <strong>{coachFor(m).halftimeTactic.name} · 余 {m.coachTacticUntil-m.minute}′</strong>}
    {m.activeCheer&&m.minute<=m.activeCheer.untilMinute&&
      <strong>{heroines[m.activeCheer.heroineId].name}声援 · 余 {m.activeCheer.untilMinute-m.minute}′</strong>}
  </div>
}

function tournamentResult(game:GameState,m:MatchState) {
  if(m.tier==='practice')return '练习赛'
  if(m.tier==='school_league') {
    const rank=game.leagueState.standings.findIndex(t=>t.id==='home')+1
    return '学校联赛 · 积分 +'+(m.homeGoals>m.awayGoals?3:m.homeGoals===m.awayGoals?1:0)+' · 第 '+rank+' 名'
  }
  const left=game.cupBrackets[m.tier]?.rounds.at(-1)?.length
  return tiers[m.tier]+' · '+(m.homeGoals<m.awayGoals?'止步本轮':left===1?'冠军':left?'晋级 '+left+' 强':'晋级')
}

function Summary({live:{match:m,rewards,opponent,reputationBefore},game,commit,leave}:Pick<Props,'live'|'game'|'commit'|'leave'>) {
  const {points,funds,item,playerGrowth,fanGain}=rewards!
  const won=m.homeGoals>m.awayGoals
  const scores=m.events.filter(e=>goal(e)||e.type==='shootout')
  const comboGoals=scores.filter(e=>e.side==='home'&&e.partnerId&&e.linkName)
  const shotAcc=m.stats.homeShots?Math.round(m.stats.homeShotsOnTarget/m.stats.homeShots*100):0
  const mvp=computeMatchMvp(m)
  const star=m.home.find(p=>p.id===mvp.playerId)!
  const drop=consumables.find(c=>c.id===item)
  const {keyMoments,keyMomentSuccesses}=m.stats
  const recruiting=!!game.pendingRecruit
  return <Modal className="tv-sheet match-result" title={'全场结束 · '+(won?'胜利':m.homeGoals===m.awayGoals?'平局':'惜败')}
    tools={<button className={recruiting?'gold':'primary'} onClick={leave}>{recruiting?'前往赛后招募':'返回校园'}</button>}>
    <MatchBackdrop stadium/>
    <div className="tv-columns">
      <section className="tv-card">
        <div className="result-score"><strong>{game.schoolName}</strong><b>{m.homeGoals} ∶ {m.awayGoals}</b><strong>{opponent}</strong></div>
        {m.shootout?.finished&&<small className="shootout-sub">点球大战 {m.shootout.homeScore} ∶ {m.shootout.awayScore}</small>}
        <h3>{tournamentResult(game,m)}</h3>
        {m.tier==='school_league' && (game.leagueState.rank!==null
          ? <LeagueAwards game={game}/> : <small>赛程中心 → 学校联赛 · 查看进球排名与三奖领跑者</small>)}
        <div className="result-goals">
          {scores.length?scores.map((e,i)=><div key={i} className={e.side}>
            {minuteLabel(e.minute)}　{goal(e)?playerName(actor(m,e)):e.text}
          </div>):'双方均未进球'}
        </div>
        <div className="mvp-card">
          <PlayerArt player={star}/>
          <div><strong>本场 MVP · {playerName(star)}</strong>
            <span>{mvp.goals} 进球　{mvp.saves} 扑救　{m.keySuccessesByPlayer[star.id]??0} 次关键成功</span>
            <span>出场 {m.minutes[star.id]}′ · 评分 {mvp.score.toFixed(1)}</span>
          </div>
        </div>
        <MatchComparison match={m}/>
        <small>我方关键回合　{keyMomentSuccesses}/{keyMoments}　{keyMoments?percent(keyMomentSuccesses/keyMoments):'—'} · 射正率 {shotAcc}%</small>
        {(comboGoals.length>0||m.activeCheer)&&<small>
          {comboGoals.length>0?`连携破门 ×${comboGoals.length}（${comboGoals.map(e=>e.linkName).join('、')}）`:''}
          {comboGoals.length>0&&m.activeCheer?' · ':''}
          {m.activeCheer?`本场声援：${heroines[m.activeCheer.heroineId].name}·${heroineCheers[m.activeCheer.heroineId].name}`:''}
        </small>}
      </section>
      <section className="tv-card">
        <div className="tv-rewards"><b>经费 +{cash(funds)}</b><b>训练点 +{points}</b><b>人气 +{game.reputation-reputationBefore}</b>{fanGain>0&&<b>粉丝 +{fanGain}</b>}</div>
        <p className="tv-drop"><Gift/>{drop?drop.name+' ×1 · '+itemEffect(drop):'本场无道具掉落'}</p>
        <h3>出场成长 · {playerGrowth.length} 人</h3>
        <div className="tv-growth">{playerGrowth.map(g=>{
          const p=game.roster.find(t=>t.id===g.playerId)!
          const up=g.levelAfter>g.levelBefore
          let gained=g.expAfter-g.expBefore
          for(let lv=g.levelBefore;lv<g.levelAfter;lv++)gained+=expNeed(lv)
          const full=g.levelAfter>=30
          const available=Object.values(p.stats).some(v=>v<statCap(p))&&p.growthPoints>0
          return <div key={p.id} className={up?'level-up':''}>
            <div><strong>{playerName(p)}　Lv.{g.levelBefore}{up&&' → '+g.levelAfter}</strong>
              <small>EXP +{gained}　{full?'满级':g.expAfter+'/'+expNeed(g.levelAfter)}
                {g.fatigueAfter>70&&<b className="red">　疲劳 {g.fatigueAfter}</b>}</small>
              <progress aria-label="经验进度" max={expNeed(g.levelAfter)} value={full?expNeed(g.levelAfter):g.expAfter}/>
            </div>
            {up&&<div><b>成长点 +{g.growthPointsGained}</b>
              <button disabled={!available} onClick={()=>commit(s=>smartAllocate(s.roster.find(t=>t.id===p.id)!))}>
                {available?'一键智能加点':p.growthPoints?'属性已满':'已加点'}
              </button></div>}
          </div>
        })}</div>
      </section>
    </div>
  </Modal>
}

export function MatchBridge({game,commit,live,update,leave,sound}: Props) {
  const {match: m,opponent,rewards} = live
  const {schoolName:home,selectedHeroineId:heroine}=game
  const {homeKit,crestId,crestColor}=game.clubIdentity ?? defaultClubIdentity
  const awayColor=matchColors(homeKit).away
  const [skipBrief,setSkipBrief]=useState(readSkip)
  const [briefing,setBriefing]=useState(!skipBrief)
  const [pressure,setPressure]=useState<number[]>([])
  const [swap,setSwap]=useState<{out:string;sub:string}>()
  const [speed,setSpeed] = useState(1)
  const [paused,setPaused] = useState(false)
  const [drawer,setDrawer] = useState(false)
  const [cheerMenu,setCheerMenu] = useState(false)
  const [cheer,setCheer] = useState(false)
  const [cheerHeroine,setCheerHeroine] = useState<HeroineId>(heroine)
  const [queue,setQueue] = useState<Replay[]>([])
  const [ace,setAce] = useState<Ace>()
  const [celebrate,setCelebrate] = useState(false)
  const [lines,setLines] = useState<Line[]>(()=>[line(0,'比赛开始！'),...(m.leaderId?[pressureLine(0)]:[])])
  const canvas = useRef<HTMLCanvasElement>(null)
  const field = useRef<ReturnType<typeof matchCanvas>>()
  const clock = useRef(0)
  const replayTime = useRef(0)
  const replay = queue[0]
  const summary = !!rewards && !replay
  // Settlement may already include a shootout while the equaliser is in flight.
  function shownScore(side: 'home' | 'away') {
    const total = side === 'home' ? m.homeGoals : m.awayGoals
    const pending = queue.slice(celebrate ? 1 : 0).filter(r => goal(r.event) && r.event.side === side)
    const shootout = replay && m.events.some(e => e.type === 'shootout' && e.side === side)
    return total - pending.length - (shootout ? 1 : 0)
  }
  const leader = m.home.find(p => p.id === m.leaderId)
  const active = m.burstUntil > 0 && m.minute <= m.burstUntil
  const ready = m.spirit >= 100 && !active
  const shootoutLive = !!(m.shootout && !m.shootout.finished)
  const cheers = m.availableCheers ?? []
  const blocked = briefing || drawer || cheerMenu || m.halftimePaused || !!m.keyMoment || shootoutLive || !!rewards || !!replay
  function toggleBrief() {
    try {localStorage.setItem(skipKey,skipBrief?'0':'1')} catch { /* Keep the session preference. */ }
    setSkipBrief(!skipBrief)
  }
  const whistled=useRef(false)
  useEffect(()=>{
    if(!briefing&&!whistled.current){playSfx('whistle');whistled.current=true}
  },[briefing])
  useEffect(()=>{
    if(!swap)return
    const timer=window.setTimeout(()=>setSwap(undefined),1900)
    return ()=>window.clearTimeout(timer)
  },[swap])
  const finishReplay = useCallback(() => {
    field.current?.restart(goal(replay.event)?'center':'keeper')
    setQueue(current => current[0] === replay ? current.slice(1) : current)
    setCelebrate(false)
  },[replay])
  const dismissCheer = useCallback(() => setCheer(false),[])
  const dismissAce = useCallback(() => setAce(undefined),[])

  function announce(note:Line) {
    setLines(previous=>[...previous,note].slice(-40))
  }

  function change(out:string,sub:string) {
    if(m.substitutions>=m.maxSubstitutions||!m.lineupIds.includes(out)||!m.benchIds.includes(sub))return
    const names={out:playerName(m.home.find(p=>p.id===out)!),sub:playerName(m.home.find(p=>p.id===sub)!)}
    announce(line(m.minute,names.sub+'替换'+names.out+'登场，场边传来掌声！','highlight'))
    field.current?.restart('spot')
    edit(d=>substitute(d,out,sub))
    setSwap(names)
    setDrawer(false)
  }

  function supply(itemId:string,playerId:string) {
    const draft=structuredClone(m)
    const next=commit(state=>applyHalftimeSupply(state,draft,itemId,playerId))
    if(next)update(draft)
  }

  // Keep the scene and move before resolution clears keyMoment. Each ordinary
  // saved/missed shot is transient, so derive its outcome from the defending saves.
  function edit(action:(draft:MatchState)=>FieldPlay|void, mode?:'skip'|number) {
    const draft=structuredClone(m)
    const play=action(draft)
    if(mode==='skip') {
      setQueue([])
      setAce(undefined)
      setCheer(false)
      update(draft)
      return
    }
    if(m.halftimePaused&&draft.halftimeDone) {
      field.current?.restart()
      clock.current=0
      playSfx('whistle')
    }
    const events=draft.events.slice(m.events.length)
    const shots=events.filter(e=>goal(e)||e.type==='miss'||e.type==='save')
    if(play?.type==='shot') {
      const counter=play.side==='home'?'awaySaves':'homeSaves'
      shots.push({minute:draft.minute,side:play.side,playerId:play.playerId,
        type:draft.stats[counter]>m.stats[counter]?'save':'miss',text:''})
    }
    if(draft.minute>m.minute) {
      const side=play?.side??(draft.keyMoment ? (draft.keyMoment.kind==='keeper_save'?'away':'home') : shots.at(-1)?.side)
      if(side)setPressure(prev=>[...prev,side==='home'?1:0].slice(-8))
    }
    if(shots.length) {
      setQueue(shots.map(event=>{
        // The save event identifies our keeper. Use the same representative
        // forward as the decision card when no opposing shooter was rolled.
        const ace = event.aceSkill && {skill:event.aceSkill, player:actor(draft,event), minute:event.minute}
        const shot:MatchEvent=event.side?event:event.type==='save'
          ? {...event,side:'away',playerId:opposingForward(m).id}
          : {...event,side:'home'}
        return {
          event:shot,ace,scene:m.keyMoment?.kind,move:mode===undefined?undefined:m.keyMoment?.choices[mode],
          power:mode===2,review:event.type==='goal_machine'&&!draft.lineupIds.includes(event.playerId!),
          special:event.type==='goal_machine'||(mode===2&&shot.side==='home'&&actor(draft,shot).traits.includes('goal_machine')),
        }
      }))
      setCheer(false)
    } else if(play) {
      const names=field.current?.start(draft,play)
      playSfx('kick')
      const name=names?.receiver?playerName(names.receiver):'队员'
      const team=play.side==='home'?home:opponent
      const pass=names?.passer?playerName(names.passer)+'送出斜传，'+name+'接球推进。':
        [name+'在边路拿球，正观察队友的跑位。',name+'接应传球，带球向前。',name+'稳住球权，等待空当。'][draft.minute%3]
      if(play.type==='tackle'||draft.minute%2===0)announce(line(draft.minute,team+' · '+(
        play.type==='tackle'?name+'果断上抢，断球后就地反击！':pass)))
    }
    if(draft.keyMoment||draft.finished||draft.halftimePaused)setCheer(false)
    if(events.some(e=>e.type==='true_leader'))announce(pressureLine(draft.minute))
    if(events.some(e=>e.type==='burst')) {
      const burstEvt=events.find(e=>e.type==='burst')!
      announce(line(m.minute,burstEvt.text||'青春燃魂！全队提速，接下来的十五分钟全力出击！','highlight'))
      playSfx('special')
      setCheer(true)
    }
    if(!m.coachTacticActivated&&draft.coachTacticActivated)
      announce(line(m.minute,coachFor(m).name+'发出指令 · '+coachFor(m).halftimeTactic.name,'highlight'))
    if((m.minute<=45&&draft.minute===46)||(m.halftimePaused&&!draft.halftimePaused))
      announce(line(draft.minute,'下半场开始，双方交换场地！','highlight'))
    update(draft)
  }

  function skip() {
    edit(d => {
      while (!d.finished) {
        if (d.keyMoment) resolveKeyMoment(d,0)
        else if (d.halftimePaused) resumeFromHalftime(d)
        else if (d.shootout && !d.shootout.finished) finishShootoutAuto(d)
        else tickMatch(d)
      }
    },'skip')
  }

  function handleShootoutKick(zone: ShootoutZone, style?: ShootoutStyle) {
    edit(d => {
      const rec = resolveShootoutKick(d, { zone, style })
      if (rec.scored && rec.side === 'home') playSfx('goal')
      else if (rec.saved && rec.side === 'away') playSfx('cheer')
      else playSfx('kick')
      announce(line(90, rec.text, rec.scored === (rec.side === 'home') ? 'golden' : 'highlight'))
    })
  }

  function handleShootoutAuto() {
    edit(d => {
      finishShootoutAuto(d)
      const last = d.events.at(-1)
      if (last?.type === 'shootout') announce(line(90, last.text, 'golden'))
    })
  }

  useLayoutEffect(() => {
    if (!replay) return
    if (replay.ace) setAce(replay.ace)
    replayTime.current = 0
    const e = replay.event
    if (replay.special || replay.power) playSfx('special')
    if (replay.review) return
    field.current?.start(m,{
      type: e.type === 'save' || e.type === 'miss' ? e.type : 'goal',
      side: e.side ?? 'home', playerId: e.playerId, scene: replay.scene,
    })
    playSfx('kick')
  },[replay])
  useEffect(() => { if (summary) playSfx('whistle') },[summary])

  // One RAF drives both the pitch and the minute accumulator. Refresh the callback
  // after each commit without restarting the clock on dock edits or speed changes.
  const frame = useRef<(dt: number) => void>(() => {})
  useLayoutEffect(() => {
    frame.current = dt => {
      if (summary) return
      if (replay) {
        const delta = paused ? 0 : dt*(replay.scene||goal(replay.event)?1:speed)
        field.current?.draw(m,delta,true)
        if (celebrate || paused) return
        replayTime.current += delta
        if (replayTime.current < (replay.review ? .1 : goal(replay.event) ? 1.12 : .8)) return
        replayTime.current = 0
        announce(replayLine(m,replay))
        if (goal(replay.event)) {
          playSfx('goal')
          playSfx('cheer')
        }
        setCelebrate(true)
        return
      }
      const step = paused || blocked ? 0 : dt*speed
      field.current?.draw(m,step)
      if(!step)return
      clock.current += step
      if (clock.current >= minuteSeconds) {
        clock.current -= minuteSeconds
        // Publish the new snapshot before another frame or user input can edit it.
        flushSync(() => edit(tickMatch))
      }
    }
  })
  useLayoutEffect(() => {
    const pitch = field.current = matchCanvas(canvas.current!,m,game.clubIdentity?.homeKit)
    let last = performance.now()
    let handle: number
    function animate(now: number) {
      frame.current(Math.min(.1, Math.max(0,now-last)/1000))
      last = now
      handle = requestAnimationFrame(animate)
    }
    handle = requestAnimationFrame(animate)
    return () => {cancelAnimationFrame(handle); pitch.destroy()}
  },[])

  return <section className="match">
    <header className="broadcast">
      <div className="match-tier">{m.tier === 'school_league' ? '高中学校联赛' : tiers[m.tier]}
        <span>{m.formation}</span></div>
      <div className="match-score">
        <strong><ClubCrestSvg crestId={crestId} primary={homeKit.primary} accent={crestColor} size={30}/>{home}</strong>
        <div><b>{shownScore('home')} ∶ {shownScore('away')}</b><time>{paused||drawer ? '暂停 ' : ''}{minuteLabel(m.minute)}</time></div>
        <strong>{opponent}<i style={{background:awayColor,color:kitInk(awayColor)}}>客</i></strong>
      </div>
      <div className="match-transport">
        <button aria-pressed={!skipBrief} onClick={toggleBrief} title="下场显示赛前简报">简报{skipBrief?'关':'开'}</button>
        <button aria-pressed={m.enableHalftimePause} disabled={m.minute>=45||!!replay}
          onClick={()=>edit(d=>{d.enableHalftimePause=!d.enableHalftimePause})}>中场{m.enableHalftimePause?'开':'关'}</button>
        {[1,2,3].map(n => <button key={n} aria-pressed={n===speed} onClick={() => setSpeed(n)}>{n}x</button>)}
        <button aria-label={paused ? '继续' : '暂停'} title={paused ? '继续' : '暂停'} onClick={() => setPaused(!paused)}>
          {paused ? <Play/> : <Pause/>}
        </button>
        <button disabled={!!rewards} onClick={skip} title="跳至终场，关键回合自动选择第一项"><FastForward/>完赛</button>
        <Sound {...sound}/>
      </div>
    </header>
    <StatsBar match={m} pressure={pressure}/>
    <div className="match-field">
      <canvas ref={canvas} aria-label={`绿茵球场，主队${home}，客队${opponent}`}/>
      {!briefing && leader && <LeaderBanner key={leader.id} player={leader}/>}
      {replay?.power && !celebrate && <div className="power-flash"/>}
    </div>
    <div className="match-feed"><b>实况</b><div role="log">
      {lines.slice().reverse().map((line,i) => <div className={line.tone} key={line.text+i}>{line.text}</div>)}
    </div></div>
    <footer className="touchline">
      <MentalityButtons match={m} disabled={blocked} change={mode=>edit(d=>setMentality(d,mode))}/>
      <button aria-expanded={drawer} aria-controls="match-subs"
        disabled={blocked || m.substitutions>=m.maxSubstitutions || !m.benchIds.length} onClick={() => setDrawer(!drawer)}>
        <ArrowLeftRight/>换人 {m.substitutions}/{m.maxSubstitutions}
      </button>
      <button className={cheers.length && !m.cheerUsed ? 'gold' : 'soft'}
        disabled={blocked || m.cheerUsed || !cheers.length}
        title={cheers.length ? '每场限触发 1 次已解锁女主声援技' : '任意女主羁绊达到 Lv.3 后解锁'}
        onClick={() => setCheerMenu(true)}>
        <Heart/>{m.cheerUsed ? '声援已用' : cheers.length ? `场边声援 (${cheers.length})` : '声援 Lv.3解锁'}
      </button>
      <button className={'match-burst' + (ready || active ? ' charged' : '')} disabled={blocked || !ready}
        onClick={() => { setCheerHeroine(heroine); edit(activateSpiritBurst) }}>
        <Zap/>青春燃魂　{active ? '至 ' + Math.min(90,m.burstUntil) + '′' : Math.floor(m.spirit) + '%'}
        <progress aria-label="燃魂充能" max={100} value={m.spirit}/>
      </button>
    </footer>
    {briefing && <PreMatchBriefing match={m} game={game} opponent={opponent} skip={skipBrief}
      toggle={toggleBrief} start={()=>setBriefing(false)}/>}
    {drawer && <Modal title="边线换人 · 比赛暂停" className="sub-drawer" close={()=>setDrawer(false)}>
      <Substitutions match={m} change={change}/>
    </Modal>}
    {cheerMenu && <Modal title="场边声援 · 每场限用 1 次" className="sub-drawer" close={()=>setCheerMenu(false)}>
      <div className="cards">{cheers.map(c=>{
        const def=heroineCheers[c.heroineId]
        return <article key={c.heroineId} className={'card'+(c.enhanced?' highlight':'')}>
          <h3>{heroines[c.heroineId].name} · {def.name} <span className="badge">{c.enhanced?'Lv.5 强化':'Lv.3 基础'}</span></h3>
          <span>{c.enhanced?def.enhancedSummary:def.baseSummary}</span>
          <button className="gold" onClick={()=>{
            setCheerHeroine(c.heroineId)
            setCheerMenu(false)
            edit(d=>activateHeroineCheer(d,c.heroineId))
          }}>立即发动声援</button>
        </article>
      })}</div>
    </Modal>}
    {swap && <div className="swap-banner" role="status"><b>↑ {swap.sub}</b><b>↓ {swap.out}</b></div>}
    {cheer && !drawer && <CheerCutIn heroine={cheerHeroine} dismiss={dismissCheer}/>}
    {ace && !summary && <AceSkillCutIn key={ace.minute+'-'+ace.player.id} skill={ace.skill} player={ace.player} dismiss={dismissAce}/>}
    {replay && celebrate && (goal(replay.event)?
      <GoalCutIn player={actor(m,replay.event)}
        partner={replay.event.partnerId ? m.home.find(p=>p.id===replay.event.partnerId) : undefined}
        event={replay.event} move={replay.move}
        score={shownScore('home')+' ∶ '+shownScore('away')}
        special={replay.special} review={replay.review} dismiss={finishReplay}/>:
      <ResultBanner save={replay.event.type==='save'} move={replay.move} dismiss={finishReplay}/>)}
    {!replay && m.keyMoment && <TacticalMoment match={m}
      choose={i=>edit(d=>resolveKeyMoment(d,i),i)}/>}
    {!replay && m.halftimePaused && <HalftimeDesk match={m} game={game} opponent={opponent}
      edit={edit} change={change} supply={supply}/>}
    {!replay && shootoutLive && <PenaltyShootoutModal match={m} homeName={home} opponent={opponent}
      kick={handleShootoutKick} autoFinish={handleShootoutAuto}/>}
    {summary && <Summary game={game} commit={commit} live={live} leave={leave}/>}
  </section>
}
