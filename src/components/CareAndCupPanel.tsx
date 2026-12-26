import { useState } from 'react'
import { BookOpenCheck, HeartPulse, Trophy } from 'lucide-react'
import {
  applyCareService, canEnterMiniCup, canUseCareService, careServices, getActiveMiniCup, miniCups, playMiniCup,
  type MiniCupReport,
} from '../engine/careAndCupEngine'
import { items } from '../engine/loadout'
import { cash, playerName, type PlayProps } from './ui'

const placeText = { champion: '冠军 🏆', runner_up: '亚军 🥈', semifinal: '止步半决赛' }

export function CareAndCupPanel({ game: g, commit }: Pick<PlayProps, 'game' | 'commit'>) {
  const [report, setReport] = useState<MiniCupReport>()
  const [targetId, setTargetId] = useState(g.roster[0]?.id ?? '')
  const active = getActiveMiniCup(g)
  const target = g.roster.find(p => p.id === targetId) ?? g.roster[0]
  const rehabCheck = target ? canUseCareService(g, 'rehab_therapy', target.id) : { ok: false, reason: '无球员' }
  const tutorCheck = target ? canUseCareService(g, 'academic_tutoring', target.id) : { ok: false, reason: '无球员' }

  return <div className="stack">
    <section className={'card' + (active && !active.completed ? ' highlight' : '')}>
      <h3><Trophy/> 寒暑假迷你交流杯（4 队快节奏淘汰赛）</h3>
      <small>{active
        ? active.completed
          ? `本学年「${active.cup.name}」已完赛，等待下个假期窗口。`
          : `当前开放「${active.cup.name}」（第 ${active.cup.startWeek}–${active.cup.endWeek} 周），本学年可报名 1 次。`
        : '寒假（W21–24）与暑假（W45–51）开放 4 队迷你交流杯，夺冠赢稀有装备箱与高额声望/粉丝。'}</small>
      {report && <div className="notice">
        <strong>{report.cupName} · {placeText[report.placement]}</strong>
        <small>{report.matches.map(m => `${m.round} vs ${m.opponent} ${m.homeGoals}:${m.awayGoals}`).join(' ｜ ')}</small>
        <small>奖励：{cash(report.fundsWon)} · 人气 +{report.reputationWon} · 粉丝 +{report.fansWon}
          {report.lootItemId ? ` · 装备箱：${items.find(i => i.id === report.lootItemId)?.name ?? report.lootItemId}` : ''}</small>
      </div>}
      <div className="cards">
        {miniCups.map(cup => {
          const check = canEnterMiniCup(g, cup.id)
          const done = g.miniCupCompleted?.includes(`Y${g.year}-${cup.id}`)
          return <article key={cup.id} className="card">
            <h3>{cup.name} <span className="badge">W{cup.startWeek}–{cup.endWeek}{done ? ' · 已完赛' : ''}</span></h3>
            <span>{cup.summary}</span>
            <b>报名费 {cash(cup.entryFee)} · {cup.apCost} AP</b>
            <button className="primary" disabled={!check.ok} onClick={() => {
              let r: MiniCupReport | undefined
              if (commit(s => { r = playMiniCup(s, cup.id) }, `${cup.name}战报已出炉！`)) setReport(r)
            }}>{check.ok ? '报名参赛' : check.reason}</button>
          </article>
        })}
      </div>
    </section>

    <section className="card">
      <h3><HeartPulse/> 校医室定向理疗 & 名师一对一补习</h3>
      <label className="row wrap">
        <span>选择队员：</span>
        <select value={target?.id ?? ''} onChange={e => setTargetId(e.target.value)} aria-label="选择理疗或补习队员">
          {g.roster.map(p => <option key={p.id} value={p.id}>
            {playerName(p)}（{p.position} · 疲劳 {p.fatigue} · 学业 {p.academics}{p.injuryWeeks ? ` · 伤 ${p.injuryWeeks}周` : ''}{p.suspendedWeeks ? ` · 停 ${p.suspendedWeeks}周` : ''}）
          </option>)}
        </select>
      </label>
      <div className="cards">
        <article className="card">
          <h3><HeartPulse/> {careServices.rehab_therapy.name}</h3>
          <span>{careServices.rehab_therapy.summary}</span>
          <b>{cash(careServices.rehab_therapy.cost)} · 1 AP</b>
          <button className="soft" disabled={!rehabCheck.ok}
            onClick={() => target && commit(s => { applyCareService(s, 'rehab_therapy', target.id) }, `${playerName(target)} 完成定向理疗！`)}>
            {rehabCheck.ok ? '立即安排理疗' : rehabCheck.reason}
          </button>
        </article>
        <article className="card">
          <h3><BookOpenCheck/> {careServices.academic_tutoring.name}</h3>
          <span>{careServices.academic_tutoring.summary}</span>
          <b>{cash(careServices.academic_tutoring.cost)} · 1 AP</b>
          <button className="soft" disabled={!tutorCheck.ok}
            onClick={() => target && commit(s => { applyCareService(s, 'academic_tutoring', target.id) }, `${playerName(target)} 完成考前补习！`)}>
            {tutorCheck.ok ? '立即安排补习' : tutorCheck.reason}
          </button>
        </article>
      </div>
    </section>
  </div>
}
