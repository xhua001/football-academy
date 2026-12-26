import { useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Crown, Flame, Lock, MountainSnow, WandSparkles } from 'lucide-react'
import { consumables } from '../data/consumables'
import { traits } from '../data/trails'
import {
  eligibleStarters, expeditionParty, roleHints, rolePower, roles, runExpedition,
  runTowerExpedition, towerMilestoneReward, towerTrailForFloor, towerUnlocked, trails,
  type ExpeditionResult, type TowerExpeditionResult,
} from '../engine/expedition'
import { monster, scenery } from '../renderer/expeditionArt'
import { ExpeditionJourney } from './ExpeditionJourney'
import { cash, Modal, QPortrait, Tabs, type PlayProps } from './ui'
import './expedition.css'

const consumableName = (id: string) => consumables.find(c => c.id === id)?.name ?? id

export function ExpeditionCard({ game, open }: Pick<PlayProps, 'game'> & { open: () => void }) {
  const best = game.expedition.towerBest ?? 0
  return <article className="card trail-card">
    <h3><MountainSnow/> 户外探险与无尽塔</h3>
    <span>五人小队自动行进、寻宝，通关 12 关后解锁无尽试炼塔。</span>
    <small>常规路线 {game.expedition.cleared} / {trails.length}{towerUnlocked(game) ? ` · 无尽塔最高第 ${best} 层` : ''} · 每次 1 AP</small>
    <button className="gold" onClick={open}>选择路线</button>
  </article>
}

function TrailPreview({ stage, title, recommended, boss, trait, badge }: {
  stage: number
  title?: string
  recommended?: number
  boss?: string
  trait?: string
  badge?: string
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const trail = trails[stage - 1]
  useLayoutEffect(() => {
    const el = canvas.current!
    const ctx = el.getContext('2d')
    if (!ctx) return
    const paint = () => {
      if (!el.clientHeight) return
      const width = el.clientWidth * 200 / el.clientHeight
      el.width = Math.round(2 * width)
      el.height = 400
      ctx.scale(2, 2)
      scenery(ctx, width, stage, 37, .7)
      ctx.translate(width - 110, 108)
      ctx.scale(1.18, 1.18)
      monster(ctx, stage, .7, 'boss')
    }
    paint()
    const observer = new ResizeObserver(paint)
    observer.observe(el)
    return () => observer.disconnect()
  }, [stage])
  return <div className="trail-preview">
    <canvas ref={canvas} aria-hidden="true"/>
    <div>
      <b>{badge ?? `第 ${stage} 关`} · 推荐战力 {recommended ?? trail.recommended}</b>
      <h3>{title ?? trail.name}</h3>
      <span><Crown/> {boss ?? trail.foes[2]} · {trait ?? trail.trait}</span>
    </div>
  </div>
}

type RunResult = ExpeditionResult | TowerExpeditionResult
const isTowerResult = (r: RunResult): r is TowerExpeditionResult => 'floor' in r

export function Expedition({ game, commit, close, openRoster, openWorkshop }: PlayProps & {
  openRoster: () => void
  openWorkshop?: () => void
}) {
  const { cleared, runs, partyIds, towerBest = 0 } = game.expedition
  const unlockedTower = towerUnlocked(game)
  const next = Math.min(cleared + 1, trails.length)
  const [mode, setMode] = useState<'trails' | 'tower'>('trails')
  const [stage, choose] = useState(next)
  const [floor, setFloor] = useState(() => towerBest + 1)
  const [result, setResult] = useState<RunResult>()
  const [ids, setIds] = useState(() => partyIds && expeditionParty(game, partyIds) ? partyIds : undefined)
  const [fallback, setFallback] = useState(partyIds !== undefined && !ids)
  const party = expeditionParty(game, ids)
  const starters = eligibleStarters(game)
  const trail = trails[stage - 1]
  const locked = stage > cleared + 1
  const clampedFloor = Math.max(1, Math.min(floor, towerBest + 1))
  const towerTrail = towerTrailForFloor(clampedFloor)
  const nextMilestoneFloor = Math.ceil(clampedFloor / 5) * 5
  const nextMilestone = towerMilestoneReward(nextMilestoneFloor)

  function changeMember(slot: number, id: string) {
    if (!party) return
    const selected = party.members.map(m => m.player.id)
    const previous = selected.indexOf(id)
    if (previous >= 0) selected[previous] = selected[slot]
    selected[slot] = id
    setIds(selected)
    setFallback(false)
  }
  function startTrail() {
    let trip: ExpeditionResult | undefined
    if (commit(s => { trip = runExpedition(s, stage, runs, Math.random, ids) })) {
      setResult(trip)
      setFallback(false)
    }
  }
  function startTower() {
    let trip: TowerExpeditionResult | undefined
    if (commit(s => { trip = runTowerExpedition(s, clampedFloor, runs, Math.random, ids) })) {
      setResult(trip)
      setFallback(false)
    }
  }
  if (result) {
    const tower = isTowerResult(result)
    return <Modal key="journey" className="trail-sheet trail-live" title={result.trail.name}
      close={close} tools={<small>剩余 {game.actionPoints} AP</small>}>
      <ExpeditionJourney
        result={result}
        stage={tower ? result.visualStage : stage}
        towerFloor={tower ? result.floor : undefined}
        milestoneBonus={tower ? result.milestoneBonus : undefined}
        openRoster={openRoster}
        openWorkshop={openWorkshop}
        back={() => {
          if (tower && result.won) setFloor((game.expedition.towerBest ?? 0) + 1)
          else if (!tower && result.first) choose(next)
          setResult(undefined)
        }}
      />
    </Modal>
  }

  const partySection = party ? <>
    <div className="trail-team-title">
      <strong>{ids ? '手动' : '自动'}组队 · 战力 {party.power}</strong>
      <button className="soft" disabled={!ids} onClick={() => setIds(undefined)}><WandSparkles/>自动最优</button>
    </div>
    <div className="trail-members">{party.members.map(({ player, role, power }, i) =>
      <label key={role}>
        <b>{role} <span>{power}</span></b>
        <QPortrait p={player}/>
        <span>{player.name}<ChevronDown/></span>
        <select aria-label={'调整' + role} value={player.id} onChange={e => changeMember(i, e.target.value)}>
          <optgroup label={roleHints[i]}>{starters.map(p => {
            const assigned = party.members.findIndex(m => m.player.id === p.id)
            return <option key={p.id} value={p.id}>{p.name} · {rolePower(p, i)}
              {assigned !== -1 && assigned !== i ? '（交换' + roles[assigned] + '）' : ''}</option>
          })}</optgroup>
        </select>
      </label>)}</div>
    <small>{fallback ? '上次编队有队员无法出场，已自动重排。' : '点头像调整首发分工，已上阵者可互换。战力含装配加成。'}</small>
  </> : <p className="red">请先在布阵中安排至少五名可出场的首发队员。</p>

  const modeTabs = {
    trails: `常规路线 (${cleared}/${trails.length})`,
    tower: unlockedTower ? `无尽试炼塔 · 最高 ${towerBest} 层` : '无尽试炼塔 · 未解锁',
  }

  return <Modal key="setup" className="trail-sheet trail-setup" title="户外探险与无尽试炼塔"
    close={close} tools={<small>已通关 {cleared}/{trails.length}{unlockedTower ? ` · 试炼塔 ${towerBest} 层` : ''} · 剩余 {game.actionPoints} AP</small>}>
    <Tabs tabs={modeTabs} value={mode} change={setMode}/>
    {mode === 'trails' ? <div className="trail-planner">
      <nav className="trail-routes" aria-label="副本列表">
        {trails.map((t, i) => <button key={t.name} aria-pressed={stage === i + 1}
          data-locked={i > cleared} onClick={() => choose(i + 1)}>
          <b>{String(i + 1).padStart(2, '0')}</b><span>{t.name}</span>
          {i < cleared ? <Check aria-label="已通关"/> : i > cleared ? <Lock aria-label="未解锁"/> : <MountainSnow aria-label="待挑战"/>}
        </button>)}
      </nav>
      <section className="trail-details">
        <TrailPreview stage={stage}/>
        <small className="trail-rewards">{traits[trail.trait]}。<br/>
          {stage > cleared ? '首通加赠 ' + trail.first : '首通奖励已领'}
          {' · 装备与技能 '}{trail.common} {100 - trail.chance}% / {trail.rare} {trail.chance}%</small>
        {partySection}
        <button className="primary trail-go" disabled={!party || locked || game.actionPoints < 1} onClick={startTrail}>
          {locked ? '先通关' + trails[stage - 2].name : game.actionPoints < 1 ? '行动点不足' : '出发 · 自动探险 · 1 AP'}
        </button>
        <details><summary>通关获 3～8 件物品 · 查看探险规则</summary>
          <small>前锋射门主攻，突击手靠速度抢先手与连击。守卫防守减伤，守门员交替格挡。支援靠传控和体能治疗。手动分工在出发时保存，不改变比赛阵容。</small>
          <small>每战最多六回合。普通怪有机会掉落物品，精英必掉一件，首领必掉两件。路上可能遇到额外精英、营地或宝箱，宝箱还可能开出消耗品。品质概率按每次随机装备或技能掉落计算。</small>
          <small>出发时扣 1 AP 并结算。撤退保留沿途收获，关闭或快速完成不影响结果。物品可在「球员」或「装备工坊」中查看与合成。</small>
        </details>
      </section>
    </div> : <div className="tower-panel">
      {!unlockedTower ? <section className="card tower-locked">
        <h3><Lock/> 无尽试炼塔尚未解锁</h3>
        <p>通关全部 12 条常规探险路线（最终关「传奇幻境」）后，将开放无限层数试炼挑战！</p>
        <small>当前常规路线进度：{cleared} / {trails.length} · 挑战试炼塔可享 65%–90% SSR 高掉率，每首破 5 层额外赠送高额经费与觉醒盛宴。</small>
        <div className="row"><button className="primary" onClick={() => setMode('trails')}>返回常规路线</button></div>
      </section> : <section className="trail-details tower-details">
        <div className="row wrap tower-floor-bar">
          <div className="row wrap">
            <strong><Flame/> 选择挑战层数</strong>
            <button disabled={clampedFloor <= 1} onClick={() => setFloor(clampedFloor - 1)}>− 1 层</button>
            <span className="badge gold">第 {clampedFloor} 层{clampedFloor > towerBest ? ' · 新层' : ' · 重刷'}</span>
            <button disabled={clampedFloor >= towerBest + 1} onClick={() => setFloor(clampedFloor + 1)}>+ 1 层</button>
            {clampedFloor !== towerBest + 1 && <button className="soft" onClick={() => setFloor(towerBest + 1)}>
              前往最高新层（第 {towerBest + 1} 层）
            </button>}
          </div>
          <small>历史最高突破：第 {towerBest} 层</small>
        </div>
        <TrailPreview
          stage={towerTrail.visualStage}
          badge={`无尽试炼 · 第 ${clampedFloor} 层`}
          title={towerTrail.name}
          recommended={towerTrail.recommended}
          boss={towerTrail.foes[2]}
          trait={towerTrail.trait}
        />
        <small className="trail-rewards">
          {traits[towerTrail.trait]}。<br/>
          {clampedFloor > towerBest ? '首破额外加赠 1 件 SSR' : '重刷不重复发放首破奖励'}
          {' · 掉落概率 '}SR {100 - towerTrail.chance}% / SSR {towerTrail.chance}%
        </small>
        {nextMilestone && <div className="tower-milestone">
          <strong>第 {nextMilestone.floor} 层首次突破里程碑</strong>
          <small>
            {cash(nextMilestone.funds)} · 训练点 +{nextMilestone.trainingPoints} · {consumableName(nextMilestone.consumableId)} ×1
            {nextMilestone.badge ? ' · 荣誉徽章「试炼征服者」' : ''}
            {towerBest >= nextMilestone.floor ? '（已领取）' : ''}
          </small>
        </div>}
        {partySection}
        <button className="gold trail-go" disabled={!party || game.actionPoints < 1} onClick={startTower}>
          {game.actionPoints < 1 ? '行动点不足' : `攀登第 ${clampedFloor} 层 · 自动挑战 · 1 AP`}
        </button>
      </section>}
    </div>}
  </Modal>
}
