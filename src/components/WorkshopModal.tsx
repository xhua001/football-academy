import { useState } from 'react'
import {
  ArrowRight, Award, Backpack, BookOpen, Check, Coins, Hammer, RotateCcw, Sparkles, WandSparkles,
} from 'lucide-react'
import { consumables } from '../data/consumables'
import { statKeys } from '../data/players'
import {
  applyAutoEquipTeam, claimItemMilestone, craftAllExactUpgrades, craftExactUpgrade,
  craftRandomUpgrade, itemMilestones, itemSellPrice, items, loadoutResonance,
  nextQualityItemId, previewAutoEquipTeam, previewBatchExactCraft, previewSellRedundant,
  sellInventoryItem, sellRedundantItems, unequipAll,
  type ItemDefinition, type ItemMilestone,
} from '../engine/loadout'
import type { GameState } from '../engine/types'
import { cash, labels, Modal, playerName, Tabs, type PlayProps } from './ui'

export type WorkshopTab = 'craft' | 'manage' | 'codex'

const itemById = new Map(items.map(item => [item.id, item]))
const consumableName = (id: string) => consumables.find(c => c.id === id)?.name ?? id
const statEffect = (item: ItemDefinition) => labels[item.stat] + ' +' + item.bonus

export function claimableMilestoneCount(g: GameState) {
  const discovered = g.discoveredItems?.length ?? 0
  const claimed = g.claimedItemMilestones ?? []
  return itemMilestones.filter(m => discovered >= m.count && !claimed.includes(m.count)).length
}

function formatMilestoneRewards(m: ItemMilestone) {
  const parts = [cash(m.funds), '训练点 +' + m.trainingPoints]
  if (m.consumables) {
    for (const [id, n] of Object.entries(m.consumables)) {
      parts.push(consumableName(id) + ' ×' + n)
    }
  }
  if (m.badge) parts.push('荣誉徽章「全图鉴收藏家」')
  return parts.join(' · ')
}

function ItemTag({ item }: { item: ItemDefinition }) {
  return <strong><em data-rarity={item.quality}>{item.quality}</em>{item.name}</strong>
}

export function TeamAutoEquipPanel({
  game, commit, onApplied,
}: Pick<PlayProps, 'game' | 'commit'> & { onApplied?: () => void }) {
  const preview = previewAutoEquipTeam(game)
  const ovrDelta = preview.afterAvgOvr - preview.beforeAvgOvr
  const resDelta = preview.afterResonanceCount - preview.beforeResonanceCount
  const starterById = new Map(game.roster.map(p => [p.id, p]))
  const totalPool = Object.values(game.inventory).reduce((n, v) => n + v, 0) +
    game.roster.reduce((n, p) => n + (p.loadout?.length ?? 0), 0)

  function apply() {
    let done = false
    commit(s => {
      applyAutoEquipTeam(s)
      done = true
    }, '已完成首发与替补最优配装')
    if (done) onApplied?.()
  }

  return <section className="card workshop-section">
    <div className="row wrap">
      <h3><WandSparkles/> 首发一键最优配装</h3>
      <small>汇集全队已装配与背包共 {totalPool} 件物品，优先满足首发 11 人，余量配给替补，物品总数严格守恒。</small>
    </div>
    <div className="auto-summary">
      <div>
        <small>首发平均 OVR</small>
        <strong>
          {preview.beforeAvgOvr} <ArrowRight/> {preview.afterAvgOvr}
          {ovrDelta !== 0 && <b className={ovrDelta > 0 ? 'gain' : 'red'}>
            {ovrDelta > 0 ? ' +' + ovrDelta : ' ' + ovrDelta}
          </b>}
        </strong>
      </div>
      <div>
        <small>首发激活共鸣</small>
        <strong>
          {preview.beforeResonanceCount} <ArrowRight/> {preview.afterResonanceCount}
          {resDelta !== 0 && <b className={resDelta > 0 ? 'gain' : 'red'}>
            {resDelta > 0 ? ' +' + resDelta : ' ' + resDelta}
          </b>}
        </strong>
      </div>
    </div>
    {preview.changes.length > 0 ? <div className="auto-preview-grid">
      {preview.changes.map(row => {
        const player = starterById.get(row.playerId)
        if (!player) return null
        const diff = row.afterOvr - row.beforeOvr
        const res = loadoutResonance({ loadout: row.loadout })
        return <div className="auto-preview-row" key={row.playerId}>
          <div>
            <b>{row.position}</b> <span>{playerName(player)}</span>
            {res.activeCount > 0 && <small className="gain">
              {[res.gearSet?.name, ...res.skillMasteries.map(m => m.name)].filter(Boolean).join(' · ')}
            </small>}
          </div>
          <strong>
            {row.beforeOvr} → {row.afterOvr}
            {diff !== 0 && <span className={diff > 0 ? 'gain' : 'red'}>
              {diff > 0 ? ' (+' + diff + ')' : ' (' + diff + ')'}
            </span>}
          </strong>
        </div>
      })}
    </div> : <small>当前暂无首发阵容，请先在「布阵」安排首发球员。</small>}
    <div className="row wrap">
      <button className="primary" disabled={game.completed || !preview.changes.length || totalPool === 0} onClick={apply}>
        <Sparkles/>确认首发一键最优配装
      </button>
    </div>
  </section>
}

type ForgeReveal = {
  title: string
  subtitle: string
  rarity: 'R' | 'SR' | 'SSR'
  isNew: boolean
}

export function WorkshopModal({
  game, commit, close, initialTab = 'craft',
}: PlayProps & { initialTab?: WorkshopTab }) {
  const [tab, setTab] = useState<WorkshopTab>(initialTab)
  const [keepOneCraft, setKeepOneCraft] = useState(false)
  const [randomTier, setRandomTier] = useState<'R' | 'SR'>('R')
  const [tray, setTray] = useState<string[]>([])
  const [reveal, setReveal] = useState<ForgeReveal>()
  const [confirmUnequip, setConfirmUnequip] = useState(false)
  const [confirmSellId, setConfirmSellId] = useState('')

  const discoveredSet = new Set(game.discoveredItems ?? [])
  const claimedSet = new Set(game.claimedItemMilestones ?? [])
  const claimable = claimableMilestoneCount(game)

  const tabs: Record<WorkshopTab, string> = {
    craft: '工坊合成',
    manage: '一键配装与出售',
    codex: `物品图鉴 ${discoveredSet.size}/${items.length}${claimable ? ' · 可领' : ''}`,
  }

  // Exact upgrade candidates (inventory >= 3 for R or SR)
  const exactCandidates = items.filter(item => item.quality !== 'SSR' && (game.inventory[item.id] ?? 0) >= 3)
  const batchSteps = previewBatchExactCraft(game, keepOneCraft ? 1 : 0)
  const batchTotalProduced = batchSteps.reduce((n, st) => n + st.produced, 0)

  // Random 3-into-1 tray state (defensively capped against current stock)
  const trayCounts = new Map<string, number>()
  const validTray: string[] = []
  for (const id of tray) {
    const def = itemById.get(id)
    const used = trayCounts.get(id) ?? 0
    if (def && def.quality === randomTier && (game.inventory[id] ?? 0) > used && validTray.length < 3) {
      validTray.push(id)
      trayCounts.set(id, used + 1)
    }
  }
  const randomPool = items.filter(item => item.quality === randomTier && (game.inventory[item.id] ?? 0) > 0)
  const trayDefs = validTray.map(id => itemById.get(id)!).filter(Boolean)
  const nextRandomTier = randomTier === 'R' ? 'SR' : 'SSR'
  const randomHint = validTray.length < 3
    ? `请从下方点击 3 件 ${randomTier} 物品放入锻造槽（可重复选择同款）`
    : trayDefs.every(d => d.kind === 'gear')
      ? `全装备投入 · 必出随机 ${nextRandomTier} 装备`
      : trayDefs.every(d => d.kind === 'skill')
        ? `全技能投入 · 必出随机 ${nextRandomTier} 技能`
        : `混合投入 · 产出随机 ${nextRandomTier} 装备或技能`

  // Redundant sell previews & stock list
  const sellRPlan = previewSellRedundant(game, 'R', 1)
  const sellSRPlan = previewSellRedundant(game, 'SR', 1)
  const bagStock = items.filter(item => (game.inventory[item.id] ?? 0) > 0)
  const equippedTotal = game.roster.reduce((n, p) => n + (p.loadout?.length ?? 0), 0)

  // Equipped count per item for codex view
  const equippedById = new Map<string, number>()
  for (const p of game.roster) {
    for (const id of p.loadout ?? []) equippedById.set(id, (equippedById.get(id) ?? 0) + 1)
  }

  function doExactCraft(item: ItemDefinition, times: number) {
    let produced: ReturnType<typeof craftExactUpgrade> | undefined
    if (commit(s => { produced = craftExactUpgrade(s, item.id, times) },
      `定向升品成功：获得 ${itemById.get(nextQualityItemId(item.id)!)?.name ?? ''} ×${times}`)) {
      setTray([])
      if (produced) {
        setReveal({
          title: `${produced.item.quality} ${produced.item.name} ×${produced.produced}`,
          subtitle: `定向升品 · ${statEffect(produced.item)}`,
          rarity: produced.item.quality,
          isNew: produced.isNew,
        })
      }
    }
  }

  function doBatchCraft() {
    let res: ReturnType<typeof craftAllExactUpgrades> | undefined
    if (commit(s => { res = craftAllExactUpgrades(s, keepOneCraft ? 1 : 0) },
      `全部定向合成完成，共获得 ${batchTotalProduced} 件高阶物品`)) {
      setTray([])
      if (res) {
        const producedItems = res.steps.map(st => itemById.get(st.to)!).filter(Boolean)
        const topRarity = producedItems.some(i => i.quality === 'SSR') ? 'SSR' : 'SR'
        const summary = res.steps.slice(0, 4)
          .map(st => `${itemById.get(st.to)?.name ?? st.to} ×${st.produced}`)
          .join('、') + (res.steps.length > 4 ? ` 等 ${res.steps.length} 项` : '')
        setReveal({
          title: `批量合成完成 · 共获得 ${res.totalProduced} 件`,
          subtitle: summary,
          rarity: topRarity,
          isNew: res.newIds.length > 0,
        })
      }
    }
  }

  function addToTray(id: string) {
    if (validTray.length >= 3) return
    const used = trayCounts.get(id) ?? 0
    if ((game.inventory[id] ?? 0) <= used) return
    setTray([...validTray, id])
  }

  function removeFromTray(index: number) {
    setTray(validTray.filter((_, i) => i !== index))
  }

  function doRandomCraft() {
    if (validTray.length !== 3) return
    let res: ReturnType<typeof craftRandomUpgrade> | undefined
    if (commit(s => { res = craftRandomUpgrade(s, validTray) }, '随机升品完成')) {
      setTray([])
      if (res) {
        setReveal({
          title: `${res.item.quality} ${res.item.name}`,
          subtitle: `随机升品产出 · ${res.item.slot ?? '被动技能'} · ${statEffect(res.item)}`,
          rarity: res.item.quality,
          isNew: res.isNew,
        })
      }
    }
  }

  function doSellOne(item: ItemDefinition, held: number) {
    if (item.quality === 'SSR' && held === 1 && confirmSellId !== item.id) {
      setConfirmSellId(item.id)
      return
    }
    setConfirmSellId('')
    commit(s => sellInventoryItem(s, item.id, 1), `已出售 ${item.name}，获得 ${cash(itemSellPrice[item.quality])}`)
  }

  const gearCatalog = items.filter(i => i.kind === 'gear')
  const skillCatalog = items.filter(i => i.kind === 'skill')

  return <Modal
    title="装备工坊与图鉴"
    className="workshop-sheet"
    close={close}
    tools={<>
      <span className="workshop-meta"><Coins/> {cash(game.funds)} · 图鉴 {discoveredSet.size}/{items.length}</span>
      {claimable > 0 && tab !== 'codex' && <button className="gold" onClick={() => setTab('codex')}>
        <Award/>可领 {claimable} 项里程碑
      </button>}
    </>}
  >
    <Tabs tabs={tabs} value={tab} change={next => { setTab(next); setConfirmUnequip(false); setConfirmSellId('') }}/>

    {tab === 'craft' && <div className="stack">
      {reveal && <div className="forge-reveal" data-rarity={reveal.rarity} role="status">
        <div>
          <div className="row wrap">
            <em data-rarity={reveal.rarity}>{reveal.rarity}</em>
            <strong>{reveal.title}</strong>
            {reveal.isNew && <span className="new-pill">NEW 图鉴点亮!</span>}
          </div>
          <small>{reveal.subtitle}</small>
        </div>
        <button className="soft" onClick={() => setReveal(undefined)}>收起</button>
      </div>}

      <section className="card workshop-section">
        <div className="row wrap">
          <h3><Hammer/> 定向三合一升品</h3>
          <small>3 件相同 R → 1 件同系 SR；3 件相同 SR → 1 件同系 SSR（不消耗 AP）。</small>
        </div>
        <div className="row wrap workshop-bar">
          <label className="workshop-check">
            <input type="checkbox" checked={keepOneCraft} onChange={e => setKeepOneCraft(e.target.checked)}/>
            批量合成时每种保留 1 件（保护共鸣）
          </label>
          <button className="gold" disabled={game.completed || !batchTotalProduced} onClick={doBatchCraft}>
            <Sparkles/>全部定向合成{batchTotalProduced > 0 ? `（预计产 ${batchTotalProduced} 件）` : ''}
          </button>
        </div>
        {exactCandidates.length > 0 ? <div className="workshop-grid">
          {exactCandidates.map(item => {
            const target = itemById.get(nextQualityItemId(item.id)!)!
            const held = game.inventory[item.id] ?? 0
            const maxTimes = Math.floor(held / 3)
            const targetIsNew = !discoveredSet.has(target.id)
            return <div className="craft-row" key={item.id} data-rarity={target.quality}>
              <div className="craft-pair">
                <div>
                  <ItemTag item={item}/>
                  <small>库存 ×{held} · {statEffect(item)}</small>
                </div>
                <ArrowRight className="craft-arrow"/>
                <div>
                  <div className="row wrap">
                    <ItemTag item={target}/>
                    {targetIsNew && <span className="new-pill">NEW</span>}
                  </div>
                  <small>{target.slot ?? '被动技能'} · {statEffect(target)}</small>
                </div>
              </div>
              <div className="row wrap">
                <button className="soft" disabled={game.completed} onClick={() => doExactCraft(item, 1)}>合成 ×1</button>
                {maxTimes > 1 && <button className="primary" disabled={game.completed} onClick={() => doExactCraft(item, maxTimes)}>
                  全部 ×{maxTimes}
                </button>}
              </div>
            </div>
          })}
        </div> : <small>当前背包没有库存 ≥ 3 的同款 R/SR 物品。可在下方使用「随机三合一」或通过户外探险获取。</small>}
      </section>

      <section className="card workshop-section">
        <div className="row wrap">
          <h3><Sparkles/> 随机三合一升品</h3>
          <div className="row">
            <button aria-pressed={randomTier === 'R'} onClick={() => { setRandomTier('R'); setTray([]) }}>R ×3 → 随机 SR</button>
            <button aria-pressed={randomTier === 'SR'} onClick={() => { setRandomTier('SR'); setTray([]) }}>SR ×3 → 随机 SSR</button>
          </div>
        </div>
        <div className="forge-tray">
          {[0, 1, 2].map(idx => {
            const id = validTray[idx]
            const def = id ? itemById.get(id) : undefined
            return def
              ? <button key={idx} className="forge-slot" data-rarity={def.quality} onClick={() => removeFromTray(idx)}>
                  <ItemTag item={def}/>
                  <small>{def.slot ?? '技能'} · 点此移除</small>
                </button>
              : <div key={idx} className="loadout-empty forge-slot-empty">锻造槽 {idx + 1}</div>
          })}
        </div>
        <div className="row wrap workshop-bar">
          <small>{randomHint}</small>
          <div className="row">
            <button disabled={!validTray.length} onClick={() => setTray([])}>清空</button>
            <button className="primary" disabled={game.completed || validTray.length !== 3} onClick={doRandomCraft}>
              随机升品
            </button>
          </div>
        </div>
        {randomPool.length > 0 ? <div className="loadout-grid">
          {randomPool.map(item => {
            const held = game.inventory[item.id] ?? 0
            const used = trayCounts.get(item.id) ?? 0
            const avail = held - used
            return <button key={item.id} className="loadout-option" data-rarity={item.quality}
              disabled={avail <= 0 || validTray.length >= 3} onClick={() => addToTray(item.id)}>
              <div>
                <ItemTag item={item}/>
                <small>{item.slot ?? '技能'} · {statEffect(item)} · 可选 {avail}/{held}</small>
              </div>
              <b>{used > 0 ? `已选 ×${used}` : '放入'}</b>
            </button>
          })}
        </div> : <small>背包暂无 {randomTier} 品质物品可供投入。</small>}
      </section>
    </div>}

    {tab === 'manage' && <div className="stack">
      <TeamAutoEquipPanel game={game} commit={commit}/>

      <section className="card workshop-section">
        <div className="row wrap workshop-bar">
          <div>
            <h3><RotateCcw/> 全队装备整理</h3>
            <small>当前全队已装配 {equippedTotal} 件物品。一键卸下将全部安全退回球队背包，方便重新合成或配装。</small>
          </div>
          {confirmUnequip ? <div className="row">
            <button className="danger" disabled={game.completed} onClick={() => {
              commit(s => unequipAll(s), '已卸下全队所有装备与技能')
              setConfirmUnequip(false)
            }}>确认卸下全部</button>
            <button onClick={() => setConfirmUnequip(false)}>取消</button>
          </div> : <button className="soft" disabled={game.completed || equippedTotal === 0} onClick={() => setConfirmUnequip(true)}>
            全队一键卸下
          </button>}
        </div>
      </section>

      <section className="card workshop-section">
        <div className="row wrap">
          <h3><Coins/> 冗余物品出售</h3>
          <small>回收单价：R {cash(itemSellPrice.R)} · SR {cash(itemSellPrice.SR)} · SSR {cash(itemSellPrice.SSR)}（批量出售默认每种保留 1 件以保护共鸣）。</small>
        </div>
        <div className="row wrap">
          <button className="soft" disabled={game.completed || !sellRPlan.soldCount}
            onClick={() => commit(s => sellRedundantItems(s, 'R', 1),
              `已出售 ${sellRPlan.soldCount} 件冗余 R 物品，获得 ${cash(sellRPlan.fundsGained)}`)}>
            出售多余 R（{sellRPlan.soldCount} 件 · +{cash(sellRPlan.fundsGained)}）
          </button>
          <button className="gold" disabled={game.completed || !sellSRPlan.soldCount}
            onClick={() => commit(s => sellRedundantItems(s, 'SR', 1),
              `已出售 ${sellSRPlan.soldCount} 件冗余 R/SR 物品，获得 ${cash(sellSRPlan.fundsGained)}`)}>
            出售多余 R/SR（{sellSRPlan.soldCount} 件 · +{cash(sellSRPlan.fundsGained)}）
          </button>
        </div>
        {bagStock.length > 0 ? <div className="sell-grid">
          {bagStock.map(item => {
            const held = game.inventory[item.id] ?? 0
            const unit = itemSellPrice[item.quality]
            const warnLastSsr = confirmSellId === item.id && item.quality === 'SSR' && held === 1
            return <div className="sell-row" key={item.id} data-rarity={item.quality}>
              <div>
                <ItemTag item={item}/>
                <small>{item.slot ?? '技能'} · {statEffect(item)} · 库存 ×{held} · 单价 {cash(unit)}</small>
              </div>
              <div className="row wrap">
                <button className={warnLastSsr ? 'danger' : 'soft'} disabled={game.completed}
                  onClick={() => doSellOne(item, held)}>
                  {warnLastSsr ? '确认卖最后1件SSR' : `卖 1 件 (+${cash(unit)})`}
                </button>
                {warnLastSsr && <button onClick={() => setConfirmSellId('')}>取消</button>}
                {held > 1 && <button disabled={game.completed}
                  onClick={() => {
                    setConfirmSellId('')
                    commit(s => sellInventoryItem(s, item.id, held - 1),
                      `已出售 ${item.name} ×${held - 1}，获得 ${cash(unit * (held - 1))}`)
                  }}>
                  留 1 卖 {held - 1} (+{cash(unit * (held - 1))})
                </button>}
              </div>
            </div>
          })}
        </div> : <small>当前球队背包为空，暂无可出售物品。</small>}
      </section>
    </div>}

    {tab === 'codex' && <div className="stack">
      <section className="card workshop-section">
        <div className="row wrap workshop-bar">
          <h3><BookOpen/> 全物品收集进度 · {discoveredSet.size} / {items.length}</h3>
          <small>曾通过初始背包、户外探险或工坊合成获取的物品将永久点亮图鉴，合成消耗或出售不会取消点亮。</small>
        </div>
        <progress value={discoveredSet.size} max={items.length}/>
        <div className="cards milestone-grid">
          {itemMilestones.map(m => {
            const claimed = claimedSet.has(m.count)
            const ready = discoveredSet.size >= m.count && !claimed
            return <article key={m.count} className={'card' + (ready ? ' highlight' : '')}>
              <div className="row wrap">
                <b>{m.count} / {items.length}</b>
                <h3>{m.title}</h3>
              </div>
              <small>{formatMilestoneRewards(m)}</small>
              <button className={ready ? 'gold' : 'soft'} disabled={game.completed || !ready}
                onClick={() => commit(s => claimItemMilestone(s, m.count), `已领取图鉴里程碑：${m.title}`)}>
                {claimed ? <><Check/>已领取</> : ready ? <><Award/>领取奖励</> : `还差 ${m.count - discoveredSet.size} 件`}
              </button>
            </article>
          })}
        </div>
      </section>

      <section className="card workshop-section">
        <h3><Backpack/> 装备图鉴（{gearCatalog.filter(i => discoveredSet.has(i.id)).length} / {gearCatalog.length}）</h3>
        <div className="codex-grid">
          {gearCatalog.map(item => {
            const unlocked = discoveredSet.has(item.id)
            const inBag = game.inventory[item.id] ?? 0
            const worn = equippedById.get(item.id) ?? 0
            return <div key={item.id} className="codex-card" data-rarity={item.quality} data-unlocked={unlocked}>
              <ItemTag item={item}/>
              <small>{item.slot} · {statEffect(item)}</small>
              <small>{unlocked ? `背包 ×${inBag} · 穿戴 ×${worn}` : '未点亮 · 探险掉落或工坊合成'}</small>
            </div>
          })}
        </div>
      </section>

      <section className="card workshop-section">
        <h3><Sparkles/> 被动技能图鉴（{skillCatalog.filter(i => discoveredSet.has(i.id)).length} / {skillCatalog.length}）</h3>
        {statKeys.map(stat => {
          const line = skillCatalog.filter(i => i.stat === stat)
          return <div className="codex-stat-group" key={stat}>
            <small className="codex-stat-head">{labels[stat]}系（装配 2 种品质 +2，3 种品质 +5）</small>
            <div className="codex-grid">
              {line.map(item => {
                const unlocked = discoveredSet.has(item.id)
                const inBag = game.inventory[item.id] ?? 0
                const worn = equippedById.get(item.id) ?? 0
                return <div key={item.id} className="codex-card" data-rarity={item.quality} data-unlocked={unlocked}>
                  <ItemTag item={item}/>
                  <small>{statEffect(item)}</small>
                  <small>{unlocked ? `背包 ×${inBag} · 穿戴 ×${worn}` : '未点亮 · 探险掉落或工坊合成'}</small>
                </div>
              })}
            </div>
          </div>
        })}
      </section>
    </div>}
  </Modal>
}
