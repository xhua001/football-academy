import { useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Crown, Lock, MountainSnow, WandSparkles } from 'lucide-react'
import { traits } from '../data/trails'
import {
  eligibleStarters, expeditionParty, roleHints, rolePower, roles, runExpedition, trails,
  type ExpeditionResult,
} from '../engine/expedition'
import { monster, scenery } from '../renderer/expeditionArt'
import { ExpeditionJourney } from './ExpeditionJourney'
import { Modal, QPortrait, type PlayProps } from './ui'
import './expedition.css'

export function ExpeditionCard({ game, open }: Pick<PlayProps, 'game'> & { open: () => void }) {
  return <article className="card trail-card">
    <h3><MountainSnow/> 户外探险</h3>
    <span>五人小队自动行进、寻宝，挑战沿途首领。</span>
    <small>已通关 {game.expedition.cleared} / {trails.length} 条路线 · 每次 1 AP</small>
    <button className="gold" onClick={open}>选择路线</button>
  </article>
}

function TrailPreview({ stage }: {stage: number}) {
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
      <b>第 {stage} 关 · 推荐战力 {trail.recommended}</b>
      <h3>{trail.name}</h3>
      <span><Crown/> {trail.foes[2]} · {trail.trait}</span>
    </div>
  </div>
}

export function Expedition({ game, commit, close, openRoster }: PlayProps & { openRoster: () => void }) {
  const { cleared, runs, partyIds } = game.expedition
  const next = Math.min(cleared + 1, trails.length)
  const [stage, choose] = useState(next)
  const [result, setResult] = useState<ExpeditionResult>()
  const [ids, setIds] = useState(() => partyIds && expeditionParty(game, partyIds) ? partyIds : undefined)
  const [fallback, setFallback] = useState(partyIds !== undefined && !ids)
  const party = expeditionParty(game, ids)
  const starters = eligibleStarters(game)
  const trail = trails[stage - 1]
  const locked = stage > cleared + 1
  function changeMember(slot: number, id: string) {
    if (!party) return
    const selected = party.members.map(m => m.player.id)
    const previous = selected.indexOf(id)
    if (previous >= 0) selected[previous] = selected[slot]
    selected[slot] = id
    setIds(selected)
    setFallback(false)
  }
  function start() {
    let trip: ExpeditionResult | undefined
    if (commit(s => { trip = runExpedition(s, stage, runs, Math.random, ids) })) {
      setResult(trip)
      setFallback(false)
    }
  }
  if (result) return <Modal key="journey" className="trail-sheet trail-live" title={result.trail.name}
    close={close} tools={<small>剩余 {game.actionPoints} AP</small>}>
    <ExpeditionJourney result={result} stage={stage} openRoster={openRoster}
      back={() => { if (result.first) choose(next); setResult(undefined) }}/>
  </Modal>

  return <Modal key="setup" className="trail-sheet trail-setup" title="户外探险"
    close={close} tools={<small>已通关 {cleared}/{trails.length} · 剩余 {game.actionPoints} AP</small>}>
    <div className="trail-planner">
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
        {party ? <>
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
        </> : <p className="red">请先在布阵中安排至少五名可出场的首发队员。</p>}
        <button className="primary trail-go" disabled={!party || locked || game.actionPoints < 1} onClick={start}>
          {locked ? '先通关' + trails[stage - 2].name : game.actionPoints < 1 ? '行动点不足' : '出发 · 自动探险 · 1 AP'}
        </button>
        <details><summary>通关获 3～8 件物品 · 查看探险规则</summary>
          <small>前锋射门主攻，突击手靠速度抢先手与连击。守卫防守减伤，守门员交替格挡。支援靠传控和体能治疗。手动分工在出发时保存，不改变比赛阵容。</small>
          <small>每战最多六回合。普通怪有机会掉落物品，精英必掉一件，首领必掉两件。路上可能遇到额外精英、营地或宝箱，宝箱还可能开出消耗品。品质概率按每次随机装备或技能掉落计算。</small>
          <small>出发时扣 1 AP 并结算。撤退保留沿途收获，关闭或快速完成不影响结果。物品可在「球员」中查看。</small>
        </details>
      </section>
    </div>
  </Modal>
}
