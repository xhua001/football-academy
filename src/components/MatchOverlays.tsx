import { useEffect, useState, type CSSProperties } from 'react'
import { CloudRain, FastForward, Link2, Moon, Sparkles, Sun, Wind } from 'lucide-react'
import { assetManifest, assetSources, characterSources, v2Assets } from '../data/assetManifest'
import { defaultCoach, findCoach } from '../data/coaches'
import { consumables } from '../data/consumables'
import { formations, type FormationId } from '../data/formations'
import { forms } from '../data/persona'
import { getRivalDeclaration } from '../data/rivalQuotes'
import { passiveBonuses } from '../engine/heroineEngine'
import { publicPlayerName as playerName } from '../engine/protagonist'
import { heroines } from '../data/heroines'
import {
  activateCoachHalftimeTactic, effectiveLineup, matchChemistry, previewKeyMoment,
  previewShootoutKick, resumeFromHalftime, setMatchFormation, setMentality, weatherProfiles,
  type MatchEvent, type MatchState, type MatchWeather, type Mentality, type ShootoutStyle, type ShootoutZone,
} from '../engine/matchEngine'
import type { GameState, HeroineId, Player, Position } from '../engine/types'
import { opposingForward } from '../renderer/matchCanvas'
import { ArtImage } from '../renderer/ArtImage'
import { Modal, Tabs, percent, rating, tiers, useOverlay } from './ui'

const weatherIcons = { sunny: Sun, rainy: CloudRain, windy: Wind, night: Moon }
export function WeatherBadge({ weather }: { weather: MatchWeather }) {
  const Icon = weatherIcons[weather]
  const cfg = weatherProfiles[weather]
  return <span className={'weather-pill weather-' + weather} title={cfg.description}>
    <Icon/> {cfg.name}
  </span>
}

const moments = {
  one_on_one: '单刀赴会', free_kick: '禁区前沿任意球', penalty: '点球决胜',
  keeper_save: '门前险情', corner: '最后的角球',
}

export function PlayerArt({ player }: { player: Player }) {
  const sources = player.isHiddenHuaTangtang ? characterSources('awakened')
    : player.isProtagonist ? characterSources('protagonist')
    : assetSources(assetManifest.portraits[player.portraitId])
  return <ArtImage sources={sources} className={player.isProtagonist ? 'match-hero' : 'match-face'}/>
}

export function AceSkillCutIn({skill, player, dismiss}: {
  skill: NonNullable<MatchEvent['aceSkill']>; player: Player; dismiss: () => void
}) {
  useEffect(() => {
    const timer = window.setTimeout(dismiss, 1700)
    return () => window.clearTimeout(timer)
  }, [dismiss, skill])
  return <div className="ace-banner" role="status" style={{'--ace':skill.color} as CSSProperties}>
    <button onClick={dismiss} title="点击跳过" aria-label={skill.playerName+' · '+skill.title+'，点击跳过'}>
      <PlayerArt player={player}/>
      <span className="ace-lines">
        <span>{player.jerseyNumber && <b>#{player.jerseyNumber}</b>} {skill.playerName} · 觉醒</span>
        <strong>{skill.title}</strong>
        <span>“{skill.quote}”</span>
      </span>
      <span className="ace-skip" aria-hidden="true">跳过 »</span>
    </button>
  </div>
}

export function LeaderBanner({player}: {player: Player}) {
  const [visible,setVisible] = useState(true)
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 3600)
    return () => window.clearTimeout(timer)
  }, [])
  if (!visible) return null
  return <div className="leader-banner" role="status">
    {playerName(player)} 的领袖气场笼罩全场，对方全员参数 -10%！
  </div>
}

export function GoalCutIn({event, player, partner, special, review, move, score, dismiss}: {
  event: MatchEvent; player: Player; partner?: Player; special: boolean; review: boolean; move?: string; score: string; dismiss: () => void
}) {
  const button = useOverlay<HTMLButtonElement>()
  useEffect(() => {
    const timer = window.setTimeout(dismiss, 1800)
    return () => window.clearTimeout(timer)
  }, [dismiss])
  const combo = !!(event.linkName && partner)
  return <button ref={button} className={'match-cut goal-cut ' + (special ? 'finisher' : event.side)}
    onClick={dismiss} onKeyDown={e => {if (e.key === 'Escape') dismiss()}}>
    <ArtImage className="cutin-bg" sources={assetSources(v2Assets.matchCutin, assetManifest.backgrounds.night)}/>
    <span className="match-slash"/>
    <PlayerArt player={player}/>
    <span className="match-caption">
      <span>{event.minute}′　{review ? '回看确认' : combo ? `连携配合 · ${event.linkName}` : event.side === 'home' ? '主队' : '客队'} · {combo ? `${playerName(partner!)} 妙传 ${playerName(player)}` : playerName(player)}</span>
      <strong>{special ? '进球机器 · 必杀破门!' : combo ? '连携破门!' : 'GOAL!'}</strong>
      <span className="cut-score">{move && move+' · '}{score}</span>
      <span>点击跳过</span>
    </span>
  </button>
}

export function CheerCutIn({heroine, dismiss}: {heroine: HeroineId; dismiss: () => void}) {
  useEffect(() => {
    const timer = window.setTimeout(dismiss, 1800)
    return () => window.clearTimeout(timer)
  }, [dismiss])
  return <div className="match-cut cheer-cut">
    <div className="match-slash"/>
    <ArtImage sources={characterSources(heroine,'happy')} className="match-hero"/>
    <button className="match-caption" onClick={dismiss} aria-label="跳过应援">
      <span>{heroines[heroine].name} · 大家，一鼓作气！</span>
      <strong>青春燃魂</strong>
      <span>+15% 全队属性爆发!　持续 15 分钟</span>
    </button>
  </div>
}


export function ResultBanner({save, move, dismiss}: {save:boolean; move?:string; dismiss:()=>void}) {
  useEffect(() => {
    const id = window.setTimeout(dismiss,900)
    return () => window.clearTimeout(id)
  },[dismiss])
  return <div role="status" className={'result-banner '+(save?'saved':'wide')}>
    {move && move+' · '}{save ? '门将神扑化解！' : '差之毫厘，擦柱而出！'}
  </div>
}

export function TacticalMoment({match, choose}: {match: MatchState; choose: (index: number) => void}) {
  const moment = match.keyMoment!
  const actor = effectiveLineup(match).find(p => p.id === moment.playerId)!
  const save = moment.kind === 'keeper_save'
  const rivals = match.away.slice(0,11)
  // On keeper decisions the engine picks a scorer only after a failed save.
  const rival = save ? opposingForward(match) : rivals[0]
  const threat = save ? rivals.reduce((sum,p)=>sum+p.stats.shooting,0)/rivals.length : rival.stats.gk
  function face(p:Player, keeper:boolean, away=false) {
    return <div className={'duel-face'+(away?' away':'')}>
      <PlayerArt player={p}/>
      <strong>{p.position} · {playerName(p)}</strong>
      <b>{keeper?'守门 '+p.stats.gk:'射门 '+p.stats.shooting} · 速度 {p.stats.speed}</b>
      <small>{away ? save?'对方锋线代表':'对方门将' : '士气 '+p.morale+' · 体力 '+Math.round(100-p.fatigue)+'%'}</small>
    </div>
  }
  return <Modal className="match-decision" title={match.minute+'′　'+moments[moment.kind]}>
    {face(actor,save)}
    <div className="match-options">
      <strong>{save?'扑救':'进球'}概率 · 对手{save?'平均射门':'守门'} {Number(threat.toFixed(1))} × {match.opponentMultiplier}</strong>
      {previewKeyMoment(match).map(({label,estimatedRate,tier,primaryHint,fatigueCost},i)=>
        <button key={label} onClick={()=>choose(i)}>
          <span>{label}<small>{primaryHint} · 疲劳 +{fatigueCost}</small></span>
          <b className={'rate '+tier}>{({high:'高',medium:'中',low:'低'})[tier]} {percent(estimatedRate)}</b>
        </button>)}
    </div>
    {face(rival,!save,true)}
  </Modal>
}

export function MatchBackdrop({stadium=false}:{stadium?:boolean}) {
  return <ArtImage className="tv-backdrop" sources={stadium
    ? assetSources(v2Assets.backgrounds.stadium_match,assetManifest.backgrounds.pitch)
    : assetSources(v2Assets.backgrounds.locker_room,assetManifest.backgrounds.club)}/>
}

export const coachFor = (m:MatchState)=>findCoach(m.coachId) ?? defaultCoach
function CoachBadge({match}:{match:MatchState}) {
  const coach=coachFor(match)
  return <div className="coach-badge">
    <ArtImage sources={assetSources(v2Assets.coaches[coach.id])}/>
    <span>主教练 · {coach.name}<small>{coach.title}</small></span>
  </div>
}

export function possession(m:MatchState) {
  const {homePossessionTicks:h,awayPossessionTicks:a}=m.stats
  return h+a ? Math.round(h*100/(h+a)) : 50
}
function Compare({label,home,away,unit=''}:{label:string;home:number;away:number;unit?:string}) {
  const ratio=home+away ? home/(home+away) : .5
  return <div className="tv-compare">
    <b>{home}{unit}</b><i><em style={{width:percent(ratio)}}/></i>
    <span>{label}</span>
    <i><em style={{width:percent(1-ratio)}}/></i><b>{away}{unit}</b>
  </div>
}
export function MatchComparison({match:m}:{match:MatchState}) {
  const s=m.stats, h=possession(m)
  return <div className="tv-stats">
    <Compare label="控球" home={h} away={100-h} unit="%"/>
    <Compare label="射门" home={s.homeShots} away={s.awayShots}/>
    <Compare label="射正" home={s.homeShotsOnTarget} away={s.awayShotsOnTarget}/>
    <Compare label="抢断" home={s.homeTackles} away={s.awayTackles}/>
    <Compare label="扑救" home={s.homeSaves} away={s.awaySaves}/>
  </div>
}

export function PreMatchBriefing({match:m,game,opponent,skip,toggle,start}:{
  match:MatchState;game:GameState;opponent:string;skip:boolean;toggle:()=>void;start:()=>void
}) {
  const home=effectiveLineup(m), away=m.away.slice(0,11)
  function strength(team:Player[], scale=1) {
    const mean=(attr:keyof Player['stats'])=>team.reduce((sum,p)=>sum+p.stats[attr],0)/team.length
    return [(mean('shooting')+mean('speed'))/2,mean('passing'),(mean('defense')+team[0].stats.gk)/2]
      .map(value=>Math.round(value*scale))
  }
  const ours=strength(home), theirs=strength(away,m.opponentMultiplier)
  const labels=['进攻','中场','防守']
  const threat=away.reduce((a,b)=>a.stats.shooting>b.stats.shooting?a:b)
  const round=game.pendingMatch?.round
  const rivalId=game.pendingMatch?.rivalId??opponent
  const declaration=m.tier!=='practice'
    ? getRivalDeclaration(m.tier,rivalId,round??1,game.rivalRecords?.[rivalId])
    : null
  const weatherCfg=weatherProfiles[m.weather]
  const chem=matchChemistry(m)
  const roleName=(id?:string)=>{
    const p=m.home.find(t=>t.id===id)
    return p?playerName(p):'自动'
  }
  return <Modal className="tv-sheet tv-brief" title="赛前简报" tools={<CoachBadge match={m}/>}>
    <MatchBackdrop/>
    <div className="brief-title">
      <ArtImage sources={assetSources(v2Assets.tournamentBadges[m.tier],assetManifest.ui.trophy)}/>
      {tiers[m.tier]} {m.tier!=='practice' && round ? '第 '+round+' 轮':''}
      <WeatherBadge weather={m.weather}/>
    </div>
    <div className="tv-card">
      <div className="result-score">
        <strong>{game.schoolName}<small>主场　{m.formation}</small></strong>
        <b>VS</b>
        <strong>{opponent}<small>客场　4-4-2</small></strong>
      </div>
      {declaration&&<blockquote className="rival-quote">
        <strong>{declaration.stage} · 宿敌宣言</strong>
        <span>{opponent}：“{declaration.quote}”</span>
        {declaration.history&&<small>{declaration.history}</small>}
      </blockquote>}
      {labels.map((label,i)=><Compare key={label} label={label} home={ours[i]} away={theirs[i]}/>)}
      <div className="brief-forms" aria-label="首发状态">
        <b>首发状态</b>
        {home.map(p=>{
          const form=forms[p.form??'normal']
          return <span key={p.id} className={'form-badge '+(p.form??'normal')} title={form.label}>
            #{p.jerseyNumber} {playerName(p)} {form.arrow}
          </span>
        })}
      </div>
      <div className="brief-tactics">
        <div><strong>天气 · {weatherCfg.name}</strong><small>{weatherCfg.description}</small></div>
        <div>
          <strong><Link2/> 战术连携（{chem.activeLinks.length}）</strong>
          <small>{chem.activeLinks.length?chem.activeLinks.map(l=>`${l.def.name}（${l.def.summary}）`).join(' · '):'未激活团队连携'}
            {chem.strongestPair?` · 最高默契：${chem.strongestPair.tier.name}（${chem.strongestPair.matches}场）`:''}</small>
        </div>
        <div>
          <strong>赛场职责</strong>
          <small>队长：{roleName(m.matchRoles.captainId)} · 点球手：{roleName(m.matchRoles.penaltyTakerId)} · 定位球：{roleName(m.matchRoles.setPieceTakerId)}</small>
        </div>
        <div>
          <strong>赛前情报</strong>
          <small>{m.intelCounter
            ? `已侦察：推荐心态「${({attack:'全力进攻',balanced:'攻守平衡',defend:'防守反击'} as const)[m.intelCounter]}」，心态一致时触发情报克制（转化 +4% · 压制 +3% · 控球 +2%）`
            : '未侦察该对手，可在「部室经营 · 荣誉与情报」中派出情报员'}
            {(m.fanKeyMomentBonus??0)>0?` · 主场助威：关键时刻 +${Math.round((m.fanKeyMomentBonus??0)*100)}%`:''}</small>
        </div>
      </div>
      <small>进攻看射门与速度，中场看传控，防守看防守与守门。客队已计入难度系数。</small>
      {passiveBonuses(game).scouting && <p>白若溪 · 提防{playerName(threat)}的射门，对方{labels[theirs.indexOf(Math.min(...theirs))]}相对薄弱。</p>}
    </div>
    <div className="brief-actions">
      <label><input type="checkbox" checked={skip} onChange={toggle}/>下次跳过赛前简报</label>
      <button className="gold big" onClick={start}>开始比赛</button>
    </div>
  </Modal>
}

const member=(m:MatchState,id:string)=>m.home.find(p=>p.id===id)!
const energy=(m:MatchState,p:Player)=>Math.max(0,Math.round(100-p.fatigue-m.fatigue[p.id]))
const fits=(p:Player,pos:Position)=>p.allPositionMastery||p.position===pos||p.secondaryPosition===pos
const slotAt=(m:MatchState,id:string)=>formations[m.formation].slots[m.lineupIds.indexOf(id)]?.position

function Energy({match,player}:{match:MatchState;player:Player}) {
  const value=energy(match,player)
  return <span className={'tv-energy'+(value<35?' tired':'')}>
    <progress aria-label="实时体力" value={value} max={100}/>{value}%
  </span>
}

type Change=(out:string,sub:string)=>void
export function Substitutions({match:m,change}:{match:MatchState;change:Change}) {
  const [selected,setSelected]=useState('')
  const [incoming,setIncoming]=useState('')
  const out=m.lineupIds.includes(selected)?selected:m.lineupIds.reduce((a,b)=>energy(m,member(m,a))<=energy(m,member(m,b))?a:b)
  const pos=slotAt(m,out)
  const bench=m.benchIds.map(id=>member(m,id)).sort((a,b)=>Number(fits(b,pos))-Number(fits(a,pos)))
  const sub=bench.find(p=>p.id===incoming)
  const full=m.substitutions>=m.maxSubstitutions
  function row(p:Player,on:boolean) {
    const slot=on?slotAt(m,p.id):pos
    const fit=fits(p,slot)
    const goals=m.events.filter(e=>e.side==='home'&&e.playerId===p.id&&(e.type==='goal'||e.type==='goal_machine')).length
    return <button key={p.id} className={'tv-player'+(!on&&fit?' fits':'')} disabled={full}
      aria-pressed={p.id===(on?out:incoming)}
      onClick={()=>{if(on){setSelected(p.id);setIncoming('')}else setIncoming(p.id)}}>
      <span>#{p.jerseyNumber??m.home.indexOf(p)+1} {on?slot:p.position}　{playerName(p)} {forms[p.form??'normal'].arrow} {goals>0?'⚽'+goals:''}</span>
      <small>{!fit ? m.formationReliefIds.includes(p.id)?'错位已豁免':'错位 ↓' : !on?'适配':'在场'} · OVR {rating(p)}</small>
      <Energy match={m} player={p}/>
    </button>
  }
  return <div id="match-subs">
    <div className="sub-columns">
      <section><h3>场上 {m.lineupIds.length} 人 · 选换下</h3>
        <div>{m.lineupIds.map(id=>row(member(m,id),true))}</div></section>
      <section><h3>替补席 · 补入 {pos}</h3>
        <div>{bench.length?bench.map(p=>row(p,false)):<small>没有可用替补</small>}</div></section>
    </div>
    <div className="sub-confirm">
      <b>已用 {m.substitutions}/{m.maxSubstitutions}</b>
      <span>{full?'整场换人名额已用完':sub?<>{playerName(member(m,out))} → {playerName(sub)}
        {!fits(sub,pos)&&<strong className="red">　错位衰减预警 · {sub.position} → {pos}</strong>}</>:'选择替补，绿色为适配位置'}</span>
      <button className="primary" disabled={full||!sub} onClick={()=>{if(sub){change(out,sub.id);setIncoming('')}}}>确认换人</button>
    </div>
  </div>
}

const modes={attack:'全力进攻',balanced:'平衡',defend:'稳守反击'}
export function MentalityButtons({match,disabled,change}:{
  match:MatchState;disabled?:boolean;change:(mode:Mentality)=>void
}) {
  return <div className="match-modes">
    {(Object.keys(modes) as Mentality[]).map(mode=><button key={mode} disabled={disabled}
      aria-pressed={match.mentality===mode} onClick={()=>change(mode)}>{modes[mode]}</button>)}
  </div>
}

type Supply=(itemId:string,playerId:string)=>void
function Supplies({match:m,game,supply}:{match:MatchState;game:GameState;supply:Supply}) {
  const [selected,setSelected]=useState('')
  const items=consumables.filter(({id,effect})=>game.consumables[id]>0&&(
    id==='noodles'||id==='electrolyte'||(effect.kind==='status'&&(effect.stat==='fatigue'||effect.stat==='morale'))))
  const item=items.find(c=>c.id===selected)
  const morale=item?.effect.kind==='status'&&item.effect.stat==='morale'
  const limit=m.halftimeUsedSupplies>=3
  const bonus=coachFor(m).supplyBonus
  return <>
    <h3>本场已补给 {m.halftimeUsedSupplies}/3 · 每人限一份 {bonus?' · 恢复量 +'+percent(bonus):''}</h3>
    {items.length?<div className="supply-items">{items.map(c=>
      <button key={c.id} disabled={limit} aria-pressed={c===item} onClick={()=>setSelected(c.id)}>
        {c.name} ×{game.consumables[c.id]} <small>{c.effect.kind==='status'&&c.effect.stat==='morale'?'士气':'体力'}</small>
      </button>)}</div>:<p>当前背包无食物或饮水补给，可赛后前往商店采购。</p>}
    <small>{limit?'本场补给已达上限':item?'点击球员立即使用一份'+item.name:'先选择补给品。体力补给仅恢复本场消耗。'}</small>
    <small>使用后立即扣除库存。刷新或退出会丢失本场临时状态。</small>
    <div className="supply-grid">{[...m.lineupIds,...m.benchIds].map(id=>{
      const p=member(m,id)
      const used=m.halftimeSuppliedIds.includes(id)
      const full=morale?p.morale>=100:m.fatigue[id]<=0
      return <button key={id} className="tv-player" disabled={!item||limit||used||full}
        onClick={()=>{if(item)supply(item.id,id)}}>
        <span>{m.lineupIds.includes(id)?slotAt(m,id):'替补'} · {playerName(p)}</span>
        <small>士气 {p.morale} {used?'已补给':item&&full?'无需补充':''}</small>
        <Energy match={m} player={p}/>
      </button>
    })}</div>
  </>
}

const deskTabs={strategy:'教练战术',subs:'换人',supply:'食物与水'}
export function HalftimeDesk({match:m,game,opponent,edit,change,supply}:{
  match:MatchState;game:GameState;opponent:string;edit:(action:(draft:MatchState)=>void)=>void
  change:Change;supply:Supply
}) {
  const [tab,setTab]=useState<keyof typeof deskTabs>('strategy')
  const coach=coachFor(m), tactic=coach.halftimeTactic
  const onField=m.lineupIds.map(id=>member(m,id))
  const tired=[...onField].sort((a,b)=>energy(m,a)-energy(m,b)).slice(0,3)
  const displaced=onField.filter(p=>!fits(p,slotAt(m,p.id)))
  const advice=energy(m,tired[0])<35?'先给'+playerName(tired[0])+'补充体力，或安排替补上场。'
    :m.homeGoals>m.awayGoals?'我们领先了，守好两翼，留人打反击。'
    :m.homeGoals<m.awayGoals?'需要追分，可以增加一名前锋，看看变阵后有没有错位。'
    :m.stats.homeShotsOnTarget===0?'还没有射正，试试全力进攻，给前锋更多机会。':'比分胶着，留一个换人名额给最后的冲刺吧。'
  return <Modal className="tv-sheet half-desk" title="45′　中场更衣室" tools={
    <button className="gold" onClick={()=>edit(resumeFromHalftime)}>开始下半场（46′）</button>}>
    <MatchBackdrop/>
    <div className="tv-columns">
      <aside className="tv-card">
        <div className="result-score"><strong>{game.schoolName}</strong><b>{m.homeGoals} ∶ {m.awayGoals}</b><strong>{opponent}</strong></div>
        <MatchComparison match={m}/>
        <h3>体力关注 · 场上最低三人</h3>
        {tired.map(p=><div className="watch-player" key={p.id}>{playerName(p)}<Energy match={m} player={p}/></div>)}
        <CoachBadge match={m}/>
        <p>白若溪 · {advice}</p>
      </aside>
      <section className="tv-card">
        <Tabs<keyof typeof deskTabs> tabs={{...deskTabs,subs:'换人 '+m.substitutions+'/'+m.maxSubstitutions}} value={tab} change={setTab}/>
        {tab==='strategy'&&<div className="desk-tactics">
          <h3>攻防心态</h3>
          <MentalityButtons match={m} change={mode=>edit(d=>setMentality(d,mode))}/>
          <h3>即时变阵 · 仅本场</h3>
          <div className="row wrap">{(Object.keys(formations) as FormationId[]).map(id=>
            <button key={id} aria-pressed={m.formation===id} onClick={()=>edit(d=>setMatchFormation(d,id))}>{id}</button>)}</div>
          {displaced.length?displaced.map(p=><small className="red" key={p.id}>
            {playerName(p)}　{p.position} → {slotAt(m,p.id)} · {m.formationReliefIds.includes(p.id)?'错位已豁免':'错位衰减'}</small>):<small>全员位置适配</small>}
          <h3>主教练指令 · 每场一次</h3>
          <small>{tactic.description}</small>
          <button className="primary" disabled={m.coachTacticActivated||tactic.id==='none'}
            onClick={()=>edit(activateCoachHalftimeTactic)}>
            {tactic.id==='none'?'代理教练暂无指令':m.coachTacticActivated?tactic.name+' · 生效至 '+m.coachTacticUntil+'′':'发动 · '+tactic.name}
          </button>
        </div>}
        {tab==='subs'&&<Substitutions match={m} change={change}/>}
        {tab==='supply'&&<Supplies match={m} game={game} supply={supply}/>}
      </section>
    </div>
  </Modal>
}

export function PenaltyShootoutModal({match, homeName, opponent, kick, autoFinish}: {
  match: MatchState
  homeName: string
  opponent: string
  kick: (zone: ShootoutZone, style?: ShootoutStyle) => void
  autoFinish: () => void
}) {
  const [style, setStyle] = useState<ShootoutStyle>('placed')
  const so = match.shootout!
  const preview = previewShootoutKick(match)
  const totalSlots = Math.max(5, so.homeKicks.length, so.awayKicks.length, so.round)
  const slots = Array.from({ length: totalSlots }, (_, i) => i)
  const zones: Array<[ShootoutZone, string]> = [['left', '左路死角'], ['center', '中路直攻'], ['right', '右路死角']]
  const saveZones: Array<[ShootoutZone, string]> = [['left', '飞扑左路'], ['center', '稳守中路'], ['right', '飞扑右路']]

  return <Modal
    className="tv-sheet shootout-modal"
    title={so.suddenDeath ? `点球大战 · 突然死亡第 ${so.round} 轮` : `点球大战 · 第 ${so.round} / 5 轮`}
    tools={<button className="soft" onClick={autoFinish}><FastForward/>一键快进结算</button>}
  >
    <MatchBackdrop stadium/>
    <div className="tv-card shootout-board">
      <div className="result-score">
        <strong>{homeName}</strong>
        <b>{so.homeScore} ∶ {so.awayScore}</b>
        <strong>{opponent}</strong>
      </div>
      <div className="shootout-lamps">
        <div className="lamp-row">
          <span>{homeName}</span>
          <div>{slots.map(i => {
            const r = so.homeKicks[i]
            return <i key={i} className={r ? (r.scored ? 'hit' : 'miss') : 'wait'} title={r?.text}>
              {r ? (r.scored ? '●' : '✕') : '○'}
            </i>
          })}</div>
        </div>
        <div className="lamp-row">
          <span>{opponent}</span>
          <div>{slots.map(i => {
            const r = so.awayKicks[i]
            return <i key={i} className={r ? (r.scored ? 'hit' : 'miss') : 'wait'} title={r?.text}>
              {r ? (r.scored ? '●' : '✕') : '○'}
            </i>
          })}</div>
        </div>
      </div>
      {so.lastKick && <div className={'shootout-last ' + (so.lastKick.scored === (so.lastKick.side === 'home') ? 'good' : 'bad')} role="status">
        {so.lastKick.text}
      </div>}
    </div>

    {preview && <div className="tv-card shootout-duel">
      <div className="row wrap shootout-actors">
        <div className="duel-face">
          <PlayerArt player={preview.turn === 'home' ? preview.kicker : preview.keeper}/>
          <strong>{preview.turn === 'home' ? '主罚 · ' + playerName(preview.kicker) : '守门 · ' + playerName(preview.keeper)}</strong>
          <b>{preview.turn === 'home' ? `射门 ${preview.kicker.stats.shooting} · 体能 ${preview.kicker.stats.stamina}` : `守门 ${preview.keeper.stats.gk}`}</b>
          {preview.isSpecialist && <span className="badge"><Sparkles/> 点球主罚手 +6%</span>}
        </div>
        <div className="shootout-controls">
          {preview.turn === 'home' ? <>
            <h3>我方主罚 · 选择射门方式与方向</h3>
            <div className="row wrap">
              <button aria-pressed={style === 'placed'} onClick={() => setStyle('placed')}>
                稳健推射 · 预计 {percent(preview.placedRate)}
                <small>骗过门将极稳，被猜中易被扑</small>
              </button>
              <button aria-pressed={style === 'power'} onClick={() => setStyle('power')}>
                暴力爆射 · 预计 {percent(preview.powerRate)}
                <small>猜中也难扑出，略增打飞风险</small>
              </button>
            </div>
            <div className="shootout-goal">
              <div className="shootout-zones">{zones.map(([z, label]) =>
                <button key={z} className="primary" onClick={() => kick(z, style)}>{label}</button>
              )}</div>
            </div>
          </> : <>
            <h3>我方守门 · 预判客队射门方向</h3>
            <small>猜中方向扑救率约 <b>{percent(preview.saveMatchRate)}</b>，未猜中约 {percent(preview.saveMissRate)}。</small>
            <div className="shootout-goal defend">
              <div className="shootout-zones">{saveZones.map(([z, label]) =>
                <button key={z} className="gold" onClick={() => kick(z)}>{label}</button>
              )}</div>
            </div>
          </>}
        </div>
        <div className="duel-face away">
          <PlayerArt player={preview.turn === 'home' ? preview.keeper : preview.kicker}/>
          <strong>{preview.turn === 'home' ? '对方门将 · ' + playerName(preview.keeper) : '客队主罚 · ' + playerName(preview.kicker)}</strong>
          <b>{preview.turn === 'home' ? `守门 ${preview.keeper.stats.gk}` : `射门 ${preview.kicker.stats.shooting}`}</b>
        </div>
      </div>
    </div>}
  </Modal>
}
