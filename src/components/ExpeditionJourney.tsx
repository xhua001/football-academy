import { useEffect, useRef, useState } from 'react'
import { Backpack, Check, Coins, Crown, Dumbbell, Flag, Gift, Shield, SkipForward, Swords, Tent, Trophy } from 'lucide-react'
import { consumables } from '../data/consumables'
import { trails } from '../data/trails'
import type { ExpeditionFrame, ExpeditionResult, TowerMilestoneBonus } from '../engine/expedition'
import { drawExpedition } from '../renderer/expeditionCanvas'
import { cash, labels } from './ui'
import './journey.css'

type JourneyProps = {
  result: ExpeditionResult
  stage: number
  towerFloor?: number
  milestoneBonus?: TowerMilestoneBonus | null
  back: () => void
  openRoster: () => void
  openWorkshop?: () => void
}
const symbols = { mob: Swords, elite: Shield, camp: Tent, chest: Gift, boss: Crown, end: Flag }
const itemTypes = { gear: '装备', skill: '技能', consumable: '消耗品' }

// Playback is read-only. Only the simulation owns rewards, progress and AP.
function useJourney(result: ExpeditionResult, stage: number, speed: number) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const rate = useRef(speed)
  const [position, setPosition] = useState({ index: 0, distance: 0 })
  useEffect(() => { rate.current = speed }, [speed])
  useEffect(() => {
    const element = canvas.current!
    const context = element.getContext('2d')
    const players = result.party.members.map(member => member.player)
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let index = 0, time = 0, elapsed = 0, last = performance.now()
    let shown = -1, distance = -1, request = 0
    function animate(now: number) {
      // Suspend playback while the webview is in the background.
      const delta = Math.max(0, Math.min(now - last, 100)) * rate.current
      last = now
      elapsed += delta
      time += delta
      const frames = result.frames
      while (index < frames.length && elapsed >= frames[index].duration) {
        elapsed -= frames[index++].duration
      }
      const frame = frames[index]
      if (!frame) {
        setPosition({ index, distance })
        return
      }
      const progress = elapsed / frame.duration
      const percent = Math.floor(frame.from + progress * (frame.distance - frame.from))
      const changed = index !== shown
      if (changed || distance !== percent) {
        shown = index
        distance = percent
        setPosition({ index, distance })
      }
      const w = element.clientWidth, h = element.clientHeight
      if (context && w && h) {
        const scale = Math.min(window.devicePixelRatio || 1, 2)
        const width = Math.round(w * scale), height = Math.round(h * scale)
        const resized = element.width !== width || element.height !== height
        if (resized) {
          element.width = width
          element.height = height
        }
        if (!reduced || changed || resized) {
          context.setTransform(scale, 0, 0, scale, 0, 0)
          drawExpedition(context, w, h, stage, players, frame, reduced ? .5 : progress, time)
        }
      }
      request = requestAnimationFrame(animate)
    }
    request = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(request)
  }, [result, stage])
  return { ...position, canvas }
}

function JourneyTrack({ result, frame, distance }: {
  result: ExpeditionResult; frame: ExpeditionFrame; distance: number
}) {
  return <div className="journey-track">
    <strong>探索 {distance}%</strong>
    <div className="journey-path" role="progressbar" aria-label="探索进度" aria-valuenow={distance}>
      <div style={{ width: distance + '%' }}/>
      {result.nodes.map(({ kind, name, distance: at }, index) => {
        // The boss and the exit share one marker, leaving room for short screens.
        if (kind === 'end') return null
        const passed = frame.node > index
        const Icon = passed ? Check : symbols[kind]
        return <span key={index} title={name}
          className={passed ? 'passed' : frame.node === index ? 'current' : ''}
          style={{ left: at + '%' }}><Icon/></span>
      })}
    </div>
  </div>
}

function Gains({ points, funds, count }: { points: number; funds: number; count: number }) {
  return <div className="journey-gains">
    <span><Backpack/>战利品 {count} 件</span>
    <span><Coins/>{cash(funds)}</span>
    <span><Dumbbell/>训练点 +{points}</span>
  </div>
}

function Report({ result, stage, towerFloor, milestoneBonus, back, openRoster, openWorkshop }: JourneyProps) {
  const { won, first, reason, frames, points, funds, loot } = result
  const last = frames[frames.length - 1]
  const Icon = won ? Trophy : Flag
  const unlock = towerFloor
    ? `第 ${towerFloor + 1} 层无尽试炼已解锁！`
    : trails[stage] ? '新路线已解锁 · ' + trails[stage].name : '全部 ' + trails.length + ' 个副本已通关 · 无尽试炼塔已解锁！'
  const milestoneItemName = milestoneBonus
    ? consumables.find(c => c.id === milestoneBonus.consumableId)?.name ?? milestoneBonus.consumableId : ''
  return <section className="journey-report">
    <div className="journey-verdict" data-won={won} role="status">
      <Icon/>
      <div>
        <h3>{won ? first ? '首次通关！' : '再次通关！' : '小队撤退'} · 探索 {last.distance}%</h3>
        <small>{won ? first ? unlock : '重游奖励已入库' : reason + '。已保留沿途收获。'}</small>
      </div>
    </div>
    {milestoneBonus && <div className="notice">
      <strong>第 {milestoneBonus.floor} 层首破里程碑奖励！</strong>
      <small>{cash(milestoneBonus.funds)} · 训练点 +{milestoneBonus.trainingPoints} · {milestoneItemName} ×1
        {milestoneBonus.badge ? ' · 荣誉徽章「试炼征服者」' : ''}</small>
    </div>}
    <Gains count={loot.length} points={points} funds={funds}/>
    {loot.length > 0 ? <div className="journey-inventory">
      {loot.map((item, index) => <div key={index} data-rarity={item.quality}>
        <b>{item.quality}</b>
        <div><strong>{item.name}</strong>
          <small>{first && index === loot.length - 1 ? '首通加赠 · ' : ''}{itemTypes[item.kind]}
            {item.kind !== 'consumable' && ' · ' + labels[item.stat] + ' +' + item.bonus}</small></div>
      </div>)}
    </div> : <small>尚未获得物品。试试调整分工或提升球员能力。</small>}
    <div className="journey-actions">
      <button onClick={back}>返回路线</button>
      {openWorkshop && <button onClick={openWorkshop} className="gold">装备工坊</button>}
      <button onClick={openRoster} className="primary">前往球员</button>
    </div>
  </section>
}

export function ExpeditionJourney(props: JourneyProps) {
  const [skipped, setSkipped] = useState(false)
  return skipped ? <Report {...props}/> : <Playback {...props} finish={() => setSkipped(true)}/>
}

function Playback({ result, stage, finish, ...actions }: JourneyProps & { finish: () => void }) {
  const [speed, setSpeed] = useState(1)
  const { index, distance, canvas } = useJourney(result, stage, speed)
  const frame = result.frames[index]
  if (!frame) return <Report result={result} stage={stage} {...actions}/>
  const node = result.nodes[frame.node]
  const latest = result.loot[frame.lootCount - 1]
  const fighting = frame.enemyMax > 0 && frame.action !== 'walk'
  return <section className="journey-live">
    <JourneyTrack result={result} frame={frame} distance={distance}/>
    <div className="journey-status">
      <div>小队体力 <b>{frame.health} / {result.party.health}</b>
        <progress aria-label="小队体力" value={frame.health} max={result.party.health}/></div>
      <div>{frame.action === 'walk' && '前往 '}{node.name}
        {fighting && <><b>{frame.enemy} / {frame.enemyMax}</b>
          <progress aria-label="魔物体力" value={frame.enemy} max={frame.enemyMax}/></>}</div>
    </div>
    <div className="journey-window">
      <canvas className="journey-scene" ref={canvas} aria-label="五人探险小队"/>
    </div>
    <div className="journey-log">
      <strong>{frame.message}</strong>
      {latest && <span data-rarity={latest.quality}>最近入手 · {latest.quality} {latest.name}</span>}
    </div>
    <div className="journey-footer">
      <Gains count={frame.lootCount} points={frame.points} funds={frame.funds}/>
      <div className="journey-actions">
        {[1, 2].map(n => <button key={n} onClick={() => setSpeed(n)} aria-pressed={speed === n}>{n}×</button>)}
        <button className="soft" onClick={finish}><SkipForward/>快速完成</button>
      </div>
    </div>
  </section>
}
