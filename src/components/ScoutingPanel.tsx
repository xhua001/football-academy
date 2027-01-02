import { useState } from 'react'
import { Compass, Sparkles, UserPlus, X } from 'lucide-react'
import { statKeys } from '../data/players'
import {
  canRunScout, dismissScoutOffer, runScout, scoutCost, scoutTierList, scoutTiers, signScoutCandidate,
  type ScoutTargetPosition, type ScoutTierId,
} from '../engine/scoutingEngine'
import { cash, gradeNames, labels, playerName, QPortrait, Quality, rating, traitName, type PlayProps } from './ui'

const positionOptions: Array<[ScoutTargetPosition, string]> = [
  ['any', '全位置随机'],
  ['GK', 'GK 门将'],
  ['DF', 'DF 后卫'],
  ['MF', 'MF 中场'],
  ['FW', 'FW 前锋'],
]

export function ScoutingPanel({ game: g, commit }: Pick<PlayProps, 'game' | 'commit'>) {
  const [targetPos, setTargetPos] = useState<ScoutTargetPosition>('any')
  const [replaceId, setReplaceId] = useState('')
  const offer = g.pendingScoutOffer
  const full = g.roster.length >= 28
  const replaceable = g.roster.filter(p => !p.isProtagonist)

  function launchScout(tierId: ScoutTierId) {
    commit(s => { runScout(s, tierId, targetPos) }, `${scoutTiers[tierId].name}试训名单已送达`)
  }

  function sign(candidateId: string, name: string) {
    if (commit(s => { signScoutCandidate(s, candidateId, full ? replaceId : undefined) }, `${name} 已正式加入球队！`)) {
      setReplaceId('')
    }
  }

  if (offer) {
    const tierCfg = scoutTiers[offer.tier]
    const posLabel = positionOptions.find(([k]) => k === offer.targetPosition)?.[1] ?? '全位置'
    return <div className="stack">
      <div className="notice row wrap scout-offer-bar">
        <div>
          <strong><Sparkles/> {tierCfg.name}试训名单（{posLabel}）· 3 选 1 签约</strong>
          <small>试训生独立于赛后挖人名单，可随时签约或放弃本批候选。当前阵容 {g.roster.length} / 28 人。</small>
        </div>
        <button className="soft" onClick={() => commit(s => dismissScoutOffer(s), '已放弃本批试训名单')}>
          <X/>放弃试训
        </button>
      </div>

      {full && <label className="row wrap scout-replace">
        <strong className="red">阵容已满 28 人 · 请先指定离队替换队员（保护队长）：</strong>
        <select value={replaceId} onChange={e => setReplaceId(e.target.value)} aria-label="选择要替换离队的非队长球员">
          <option value="">请选择要替换的队员</option>
          {replaceable.map(p => <option key={p.id} value={p.id}>
            {p.quality} {playerName(p)} · {p.position} · OVR {rating(p)}
          </option>)}
        </select>
      </label>}

      <div className="cards scout-candidates">
        {offer.candidates.map(c => <article key={c.id} className={'card' + (c.quality === 'SSR' ? ' highlight' : '')}>
          <div className="row wrap">
            <QPortrait p={c}/>
            <div>
              <h3>{playerName(c)}</h3>
              <small>{gradeNames[c.grade]} · {c.position} · OVR <b>{rating(c)}</b></small>
            </div>
            <Quality p={c}/>
          </div>
          <div className="scout-stats">
            {statKeys.map(k => <span key={k}>{labels[k]} <b>{c.stats[k]}</b></span>)}
          </div>
          <small>学业 {c.academics} · 特技：{c.traits.length ? c.traits.map(traitName).join(' / ') : '暂无（可在名册研修）'}</small>
          <button className={c.quality === 'SSR' ? 'gold' : 'primary'}
            disabled={g.completed || (full && !replaceId)}
            onClick={() => sign(c.id, playerName(c))}>
            <UserPlus/>{full ? '替换并签约' : '正式签约入队'}
          </button>
        </article>)}
      </div>
    </div>
  }

  return <div className="stack">
    <section className="card">
      <div className="row wrap">
        <h3><Compass/> 定向寻才位置</h3>
        <small>选择希望重点补强的位置，球探将带回 3 名试训生供你 3 选 1 签约（每次消耗 1 AP）。</small>
      </div>
      <div className="row wrap">
        {positionOptions.map(([key, label]) => <button key={key} aria-pressed={targetPos === key}
          onClick={() => setTargetPos(key)}>{label}</button>)}
      </div>
    </section>

    <div className="cards scout-tiers">
      {scoutTierList.map(cfg => {
        const check = canRunScout(g, cfg.id)
        const cost = scoutCost(g, cfg.id)
        return <article key={cfg.id} className={'card' + (cfg.id === 'elite' ? ' highlight' : '')}>
          <div className="row wrap">
            <h3>{cfg.name}</h3>
            <span className="badge">{cfg.minReputation ? `需人气 ${cfg.minReputation}` : '初始开放'}</span>
          </div>
          <small>{cfg.summary}</small>
          <b>费用 {cash(cost)}{cost === 0 && cfg.cost > 0 && `（人脉球探首免，原价 ${cash(cfg.cost)}）`} · 1 AP</b>
          <small>概率参考：{cfg.allSrPlus
            ? `SR ${Math.round(cfg.srChance * 100)}% / SSR ${Math.round(cfg.ssrChance * 100)}%`
            : `R ${Math.round((1 - cfg.srChance - cfg.ssrChance) * 100)}% / SR ${Math.round(cfg.srChance * 100)}% / SSR ${Math.round(cfg.ssrChance * 100)}%`}
            {cfg.guaranteedSrPlus === 1 ? '（保底 ≥1 SR+）' : ''}</small>
          <button className={cfg.id === 'elite' ? 'gold' : 'primary'} disabled={!check.ok}
            onClick={() => launchScout(cfg.id)}>
            <Compass/>{check.ok ? '派出球探 · 1 AP' : check.reason}
          </button>
        </article>
      })}
    </div>
  </div>
}
