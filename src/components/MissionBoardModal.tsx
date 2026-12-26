import { useState } from 'react'
import { Award, Check, ClipboardList, Gift, Hammer, Trophy } from 'lucide-react'
import { consumables } from '../data/consumables'
import type { MissionReward } from '../data/missions'
import type { ItemDefinition } from '../engine/loadout'
import { claimMission, evaluateMissions, type MissionStatus } from '../engine/missionEngine'
import { cash, gradeNames, labels, Modal, Tabs, type PlayProps } from './ui'

type MissionTab = 'year' | 'career'

const consumableName = (id: string) => consumables.find(c => c.id === id)?.name ?? id

function formatReward(r: MissionReward) {
  const parts: string[] = []
  if (r.funds) parts.push(cash(r.funds))
  if (r.trainingPoints) parts.push('训练点 +' + r.trainingPoints)
  if (r.reputation) parts.push('人气 +' + r.reputation)
  if (r.consumables) {
    for (const [id, count] of Object.entries(r.consumables)) {
      parts.push(`${consumableName(id)} ×${count}`)
    }
  }
  if (r.lootQuality) parts.push(`随机 ${r.lootQuality} 装备/技能箱 ×1`)
  if (r.badge) parts.push('荣誉徽章「双冠传奇」')
  return parts.join(' · ')
}

export function MissionBoardModal({
  game, commit, close, openWorkshop,
}: PlayProps & { openWorkshop?: () => void }) {
  const { yearly, career, claimableCount } = evaluateMissions(game)
  const yearlyReady = yearly.filter(m => m.claimable).length
  const careerReady = career.filter(m => m.claimable).length
  const [tab, setTab] = useState<MissionTab>(() => (!yearlyReady && careerReady > 0 ? 'career' : 'year'))
  const [lootReveal, setLootReveal] = useState<{ title: string; item: ItemDefinition }>()

  const tabs: Record<MissionTab, string> = {
    year: `${gradeNames[game.year]}委托 (${yearly.filter(m => m.claimed).length}/${yearly.length})${yearlyReady ? ' · 可领' : ''}`,
    career: `生涯里程碑 (${career.filter(m => m.claimed).length}/${career.length})${careerReady ? ' · 可领' : ''}`,
  }

  function handleClaim(m: MissionStatus) {
    let loot: ItemDefinition | null = null
    if (commit(s => {
      const res = claimMission(s, m.def.id)
      loot = res.lootItem
    }, `已领取委托奖励：${m.def.title}`)) {
      if (loot) setLootReveal({ title: m.def.title, item: loot })
    }
  }

  const list = tab === 'year' ? yearly : career

  return <Modal
    title="赛季委托任务板"
    className="mission-sheet"
    close={close}
    tools={<>
      <span className="badge"><ClipboardList/> {gradeNames[game.year]} 第 {game.week} 周</span>
      {claimableCount > 0 && <span className="badge gold"><Award/> 可领 {claimableCount} 项</span>}
    </>}
  >
    <Tabs tabs={tabs} value={tab} change={setTab}/>

    {lootReveal && <div className="forge-reveal" data-rarity={lootReveal.item.quality} role="status">
      <div>
        <div className="row wrap">
          <em data-rarity={lootReveal.item.quality}>{lootReveal.item.quality}</em>
          <strong>委托宝箱开启：{lootReveal.item.name}</strong>
        </div>
        <small>来自「{lootReveal.title}」· {lootReveal.item.slot ?? '被动技能'} · {labels[lootReveal.item.stat]} +{lootReveal.item.bonus}</small>
      </div>
      <div className="row">
        {openWorkshop && <button className="gold" onClick={openWorkshop}><Hammer/>装备工坊</button>}
        <button className="soft" onClick={() => setLootReveal(undefined)}>收起</button>
      </div>
    </div>}

    <small className="mission-tip">
      {tab === 'year'
        ? '每学年自动更新 4 项阶段目标，助力高效规划胜场、校园建设、探险与考试。请在本学年结束前及时领奖。'
        : '8 项贯穿高中三年的长期里程碑，串联校园相性、教练招募、装备图鉴、黄金搭档与突发事件。'}
    </small>

    <div className="cards mission-list">
      {list.map(m => <article key={m.def.id} className={'card mission-card' + (m.claimable ? ' highlight' : '')}>
        <div className="row wrap mission-head">
          <h3>{m.def.scope === 'career' ? <Trophy/> : <ClipboardList/>} {m.def.title}</h3>
          <span className={m.completed ? 'badge gold' : 'badge'}>{m.current} / {m.target}</span>
        </div>
        <small>{m.def.description}</small>
        <progress value={m.current} max={m.target}/>
        <div className="mission-reward">
          <small>奖励：{formatReward(m.def.reward)}</small>
        </div>
        <button
          className={m.claimable ? 'gold' : 'soft'}
          disabled={!m.claimable}
          onClick={() => handleClaim(m)}
        >
          {m.claimed ? <><Check/>已领取</> : m.claimable ? <><Gift/>领取奖励</> : '进行中'}
        </button>
      </article>)}
    </div>
  </Modal>
}
