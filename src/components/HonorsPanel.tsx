import { useState } from 'react'
import { Award, Binoculars, Swords } from 'lucide-react'
import { rivals } from '../data/rivals'
import { canScoutRival, getActiveRivalIntel, mentalityLabels, rivalScoutCost, scoutRival, yearlyAwardRewards } from '../engine/honorsEngine'
import { cash, labels, Tabs, type PlayProps } from './ui'

const gradeLabel = ['', '高一', '高二', '高三']

export function HonorsPanel({ game: g, commit }: Pick<PlayProps, 'game' | 'commit'>) {
  const [tab, setTab] = useState<'intel' | 'stats' | 'awards'>('intel')
  const upcoming = g.pendingMatch?.rivalId
  const knownIds = new Set<string>([
    ...(upcoming ? [upcoming] : []),
    ...g.leagueState.standings.map(s => s.id),
    ...Object.keys(g.rivalRecords ?? {}),
    ...(['city_cup', 'national_cup', 'world_cup'] as const).flatMap(t => g.cupBrackets[t]?.rounds.flat() ?? []),
  ])
  const list = rivals.filter(r => knownIds.has(r.id))
  const stats = Object.values(g.seasonStats ?? {}).filter(s => s.appearances > 0)
    .sort((a, b) => b.goals - a.goals || b.assists - a.assists || b.ratingSum / b.appearances - a.ratingSum / a.appearances)
  return <div className="stack">
    <Tabs tabs={{ intel: '宿敌侦察', stats: '赛季数据榜', awards: '年度奖项墙' }} value={tab} change={setTab}/>
    {tab === 'intel' && <>
      <small><Binoculars/> 侦察费用 {cash(rivalScoutCost.funds)} · {rivalScoutCost.ap} AP，本学年有效。比赛中心态与「推荐克制」一致时触发情报克制：转化 +4%、压制 +3%、控球 +2%。</small>
      <div className="cards">
        {list.map(r => {
          const intel = getActiveRivalIntel(g, r.id)
          const rec = g.rivalRecords?.[r.id]
          const check = canScoutRival(g, r.id)
          return <article key={r.id} className={'card' + (r.id === upcoming ? ' highlight' : '')}>
            <h3>{r.name}{r.id === upcoming ? ' · 本周对手' : ''}</h3>
            <small><Swords/> 交锋 {rec ? `${rec.wins}胜 ${rec.draws}平 ${rec.losses}负 · 进 ${rec.gf} 失 ${rec.ga}` : '尚无交手记录'}</small>
            {intel ? <>
              <span>阵型 {intel.formation} · 弱点 {labels[intel.weakStat]}</span>
              <span>核心：{intel.topPlayers.join('、')}</span>
              <b>推荐克制：{mentalityLabels[intel.counterMentality]}</b>
            </> : <button className="soft" disabled={!check.ok}
              onClick={() => commit(s => { scoutRival(s, r.id) }, `已取得${r.name}的情报`)}>{check.ok ? '派出情报员 · 1 AP' : check.reason}</button>}
          </article>
        })}
      </div>
    </>}
    {tab === 'stats' && (stats.length ? <table className="honor-table">
      <thead><tr><th>球员</th><th>位置</th><th>出场</th><th>进球</th><th>助攻</th><th>扑救</th><th>场均分</th></tr></thead>
      <tbody>{stats.map(s => <tr key={s.playerId}>
        <td>{s.name}</td><td>{s.position}</td><td>{s.appearances}</td><td>{s.goals}</td><td>{s.assists}</td><td>{s.saves}</td>
        <td>{(s.ratingSum / s.appearances).toFixed(1)}</td>
      </tr>)}</tbody>
    </table> : <small>本学年尚无比赛数据，踢完第一场比赛后自动统计。</small>)}
    {tab === 'awards' && <>
      <small><Award/> 每学年结束自动评选：{Object.values(yearlyAwardRewards).map(a => `${a.title}（${cash(a.funds)} · 粉丝 +${a.fans}）`).join(' / ')}</small>
      {(g.awardHistory ?? []).length ? <div className="cards">
        {(g.awardHistory ?? []).map(rec => <article key={rec.year} className="card">
          <h3>{gradeLabel[rec.year]}学年</h3>
          {(['goldenBoot', 'assistKing', 'goldenGlove', 'mvp'] as const).map(k => <span key={k}>
            {yearlyAwardRewards[k].title}：{rec[k] ? `${rec[k]!.name}（${rec[k]!.value}）` : '空缺'}
          </span>)}
        </article>)}
      </div> : <small>尚未有历届获奖记录。</small>}
    </>}
  </div>
}
