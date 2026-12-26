import { useState } from 'react'
import { Flame, MapPinned, Sparkles, Tent } from 'lucide-react'
import type { Position } from '../data/players'
import {
  awakeningCost, awakenings, campPrograms, canAwakenPlayer, canLearnSecondaryPosition, canRunTrainingCamp,
  awakenPlayer, findAwakening, getActiveCampWindow, learnSecondaryPosition, runTrainingCamp, secondaryPositionCost,
  campWindows, type CampReport,
} from '../engine/developmentEngine'
import type { Player } from '../engine/types'
import { cash, labels, playerName, type PlayProps } from './ui'

const positionNames: Record<Position, string> = { GK: 'GK 门将', DF: 'DF 后卫', MF: 'MF 中场', FW: 'FW 前锋' }

export function TrainingCampPanel({ game: g, commit }: Pick<PlayProps, 'game' | 'commit'>) {
  const [report, setReport] = useState<CampReport>()
  const active = getActiveCampWindow(g)
  const done = (key: string) => g.campTracker?.completedWindows.includes(key)
  return <div className="stack">
    <section className={'card' + (active && !active.completed ? ' highlight' : '')}>
      <h3><Tent/> 节假日特训合宿营</h3>
      <small>{active
        ? active.completed
          ? `本学年${active.window.name}已举办完毕，等待下一个节假日窗口。`
          : `当前处于「${active.window.name}」窗口（第 ${active.window.startWeek}–${active.window.endWeek} 周），本学年可举办 1 次。`
        : '当前非合宿窗口。国庆 / 寒假 / 五一 / 暑假期间开放，每个窗口每学年限 1 次。'}</small>
      <div className="row wrap">
        {campWindows.map(w => {
          const key = `Y${g.year}-${w.id}`
          return <span key={w.id} className={done(key) ? 'badge gold' : 'badge'}>
            {w.name} · W{w.startWeek}{w.endWeek !== w.startWeek ? '–' + w.endWeek : ''} {done(key) ? '· 已完成' : ''}
          </span>
        })}
      </div>
    </section>
    {report && <div className="notice">
      <strong>{report.windowName} · {report.programName} 圆满结营！</strong>
      <small>参训 {report.participants} 人{report.leveledUpNames.length ? ` · 升级：${report.leveledUpNames.join('、')}` : ''}
        {report.injuredNames.length ? ` · 负伤：${report.injuredNames.join('、')}` : ' · 全员安全'}</small>
    </div>}
    <div className="cards">
      {campPrograms.map(prog => {
        const check = canRunTrainingCamp(g, prog.id)
        return <article key={prog.id} className="card">
          <h3>{prog.name}</h3>
          <span>{prog.summary}</span>
          <b>{cash(prog.fundsCost)} · {prog.tpCost} TP · {prog.apCost} AP</b>
          <button className="primary" disabled={!check.ok} onClick={() => {
            let r: CampReport | undefined
            if (commit(s => { r = runTrainingCamp(s, prog.id) }, `${prog.name}开营！`)) setReport(r)
          }}>{check.ok ? '开启合宿' : check.reason}</button>
        </article>
      })}
    </div>
  </div>
}

export function PositionAwakenPanel({ game: g, commit, player: p }: Pick<PlayProps, 'game' | 'commit'> & { player: Player }) {
  const awakened = findAwakening(p.awakening)
  const positions: Position[] = ['GK', 'DF', 'MF', 'FW']
  return <div className="stack">
    <section className="card">
      <h3><MapPinned/> 副位置转职</h3>
      <small>主位置 {positionNames[p.position]} · 副位置 <b>{p.allPositionMastery ? '全位置精通' : p.secondaryPosition ? positionNames[p.secondaryPosition] : '未掌握'}</b>。
        副位置首发视同本位：无错位折损，并可激活战术连线。费用 {cash(secondaryPositionCost.funds)} · {secondaryPositionCost.tp} TP · {secondaryPositionCost.ap} AP（可重新转训覆盖）。</small>
      <div className="row wrap">
        {positions.filter(pos => pos !== p.position).map(pos => {
          const check = canLearnSecondaryPosition(g, p.id, pos)
          return <button key={pos} className="soft" aria-pressed={p.secondaryPosition === pos} disabled={!check.ok} title={check.reason}
            onClick={() => commit(s => { learnSecondaryPosition(s, p.id, pos) }, `${playerName(p)} 掌握副位置 ${pos}`)}>
            {p.secondaryPosition === pos ? `已掌握 ${pos}` : `转训 ${positionNames[pos]}`}
          </button>
        })}
      </div>
    </section>
    <section className={'card' + (awakened ? ' highlight' : '')}>
      <h3><Flame/> 王牌潜能觉醒 {awakened && <span className="badge gold"><Sparkles/> {awakened.name}</span>}</h3>
      {awakened
        ? <small>{awakened.effectText}。觉醒为终身定位，不可重复。</small>
        : <small>Lv.{awakeningCost.minLevel}+ 解锁（当前 Lv.{p.level}）。费用 {cash(awakeningCost.funds)} · {awakeningCost.tp} TP · {awakeningCost.ap} AP；觉醒后全属性上限 +{awakeningCost.capBonus}。</small>}
      {!awakened && <div className="trait-grid">
        {awakenings.map(a => {
          const check = canAwakenPlayer(g, p.id, a.id)
          const fit = a.recommendedPositions.includes(p.position)
          return <button key={a.id} className="trait-card" disabled={!check.ok} title={check.reason}
            onClick={() => commit(s => { awakenPlayer(s, p.id, a.id) }, `${playerName(p)} 觉醒为「${a.name}」！`)}>
            <div><strong>{a.name}{fit ? ' · 推荐' : ''}</strong><small>{a.effectText}</small></div>
            <b>{labels[a.stat]} +{a.statGain}</b>
          </button>
        })}
      </div>}
    </section>
  </div>
}
