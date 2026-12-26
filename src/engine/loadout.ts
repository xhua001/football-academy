import { formations } from '../data/formations'
import {
  gearSetBonuses, gearSlots, itemMilestones, itemSellPrice, items, skillMasteryBonuses,
  type ItemDefinition, type ItemMilestone,
} from '../data/loadout'
import { mapStats, priorities, statKeys } from '../data/players'
import { traitStats } from '../data/traits'
import type { GameState, Player, Position, Quality, Rng, Stat } from './types'

export {
  items, gearSlots, itemSellPrice, gearSetBonuses, skillMasteryBonuses, itemMilestones,
  type ItemDefinition, type ItemMilestone,
}

const definitions = new Map(items.map(item => [item.id, item]))
const catalogOrder = new Map(items.map((item, i) => [item.id, i]))
const qualityRank: Record<Quality, number> = { R: 0, SR: 1, SSR: 2 }
const statNames: Record<Stat, string> = {
  shooting: '射门', passing: '传控', speed: '速度', defense: '防守', stamina: '体能', gk: '守门',
}

export const skillLimit = (q: Quality) => ({ R: 3, SR: 5, SSR: 10 })[q]
export const starterInventory = (): Record<string, number> => ({ 'boots-R': 1, 'shot-R': 1, 'pass-R': 1 })

export function nextQualityItemId(id: string): string | null {
  const item = definitions.get(id)
  if (!item || item.quality === 'SSR') return null
  const prefix = id.slice(0, id.lastIndexOf('-'))
  const next = prefix + '-' + (item.quality === 'R' ? 'SR' : 'SSR')
  return definitions.has(next) ? next : null
}

function sortDiscovered(ids: Iterable<string>) {
  return [...new Set(ids)]
    .filter(id => definitions.has(id))
    .sort((a, b) => (catalogOrder.get(a) ?? 0) - (catalogOrder.get(b) ?? 0))
}

export function recordDiscovered(s: GameState, ...ids: string[]) {
  const before = new Set(s.discoveredItems ?? [])
  let added = false
  for (const id of ids) {
    if (definitions.has(id) && !before.has(id)) {
      before.add(id)
      added = true
    }
  }
  s.discoveredItems = sortDiscovered(before)
  return added
}

export function pickLoot(quality: Quality, rng: Rng) {
  const pool = items.filter(item => item.quality === quality)
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))]
}

export function grantLoot(s: GameState, quality: Quality, rng: Rng) {
  const item = pickLoot(quality, rng)
  addToBag(s, item.id)
  recordDiscovered(s, item.id)
  return item
}

function addToBag(s: GameState, id: string, count = 1) {
  if (count <= 0) return
  s.inventory[id] = (s.inventory[id] ?? 0) + count
}

function takeFromBag(bag: Record<string, number>, id: string, count = 1) {
  bag[id] = (bag[id] ?? 0) - count
  if (bag[id] <= 0) delete bag[id]
}

function member(s: GameState, id: string) {
  const p = s.roster.find(p => p.id === id)
  if (!p || s.completed) throw new Error('队员不在队中或已毕业')
  return p
}

export interface LoadoutResonance {
  gearSet: { tier: Quality; name: string; allStatBonus: number; staminaSaveRate: number } | null
  skillMasteries: Array<{ stat: Stat; tier: 2 | 3; name: string; bonus: number }>
  itemStatBonus: Record<Stat, number>
  resonanceStatBonus: Record<Stat, number>
  totalStatBonus: Record<Stat, number>
  activeCount: number
}

export function loadoutResonance(p: Pick<Player, 'loadout'>): LoadoutResonance {
  const itemStatBonus = mapStats(() => 0)
  const resonanceStatBonus = mapStats(() => 0)
  const equippedGear: ItemDefinition[] = []
  const skillByStat = new Map<Stat, Set<Quality>>()
  for (const id of p.loadout ?? []) {
    const item = definitions.get(id)
    if (!item) continue
    itemStatBonus[item.stat] += item.bonus
    if (item.kind === 'gear') equippedGear.push(item)
    else {
      let set = skillByStat.get(item.stat)
      if (!set) { set = new Set(); skillByStat.set(item.stat, set) }
      set.add(item.quality)
    }
  }
  let gearSet: LoadoutResonance['gearSet'] = null
  const coveredSlots = new Set(equippedGear.map(g => g.slot).filter(Boolean))
  if (gearSlots.every(slot => coveredSlots.has(slot))) {
    const minRank = Math.min(...equippedGear.map(g => qualityRank[g.quality]))
    const tier: Quality = minRank === 2 ? 'SSR' : minRank === 1 ? 'SR' : 'R'
    const cfg = gearSetBonuses[tier]
    gearSet = { tier, ...cfg }
    for (const k of statKeys) resonanceStatBonus[k] += cfg.allStatBonus
  }
  const skillMasteries: LoadoutResonance['skillMasteries'] = []
  for (const stat of statKeys) {
    const count = skillByStat.get(stat)?.size ?? 0
    if (count >= 2) {
      const tier: 2 | 3 = count >= 3 ? 3 : 2
      const bonus = skillMasteryBonuses[tier]
      skillMasteries.push({
        stat, tier, bonus,
        name: statNames[stat] + (tier === 3 ? '大成 III' : '专精 II'),
      })
      resonanceStatBonus[stat] += bonus
    }
  }
  const totalStatBonus = mapStats(k => itemStatBonus[k] + resonanceStatBonus[k])
  return {
    gearSet, skillMasteries, itemStatBonus, resonanceStatBonus, totalStatBonus,
    activeCount: (gearSet ? 1 : 0) + skillMasteries.length,
  }
}

export function equip(s: GameState, playerId: string, itemId: string, replaceId?: string) {
  const p = member(s, playerId)
  const item = definitions.get(itemId)
  const held = p.loadout ?? []
  if (!item || !(s.inventory[itemId] > 0)) throw new Error('背包中没有该物品')
  if (held.includes(itemId)) throw new Error('已装配，不可重复')
  const skills = held.filter(id => definitions.get(id)?.kind === 'skill')
  if (item.kind === 'gear') {
    const previous = held.find(id => definitions.get(id)?.slot === item.slot)
    if (replaceId !== undefined && replaceId !== previous) throw new Error('原装备已变更')
    replaceId = previous
  } else if (replaceId !== undefined) {
    if (!skills.includes(replaceId)) throw new Error('请选择已装备的技能')
  } else if (skills.length >= skillLimit(p.quality)) {
    throw new Error('技能栏已满，请先选择要替换的技能')
  }
  // Validate everything before transferring ownership between player and bag.
  if (replaceId !== undefined) addToBag(s, replaceId)
  p.loadout = replaceId === undefined ? [...held, itemId] : held.map(id => id === replaceId ? itemId : id)
  takeFromBag(s.inventory, itemId, 1)
  recordDiscovered(s, itemId)
}

export function unequip(s: GameState, playerId: string, itemId: string) {
  const p = member(s, playerId)
  if (!p.loadout?.includes(itemId)) throw new Error('该物品未装配')
  addToBag(s, itemId)
  p.loadout = p.loadout.filter(id => id !== itemId)
  if (!p.loadout.length) delete p.loadout
}

export function returnLoadout(s: GameState, p: Player) {
  for (const id of p.loadout ?? []) addToBag(s, id)
  delete p.loadout
}

export function unequipAll(s: GameState) {
  if (s.completed) throw new Error('已毕业')
  for (const p of s.roster) returnLoadout(s, p)
}

/** Derive bonuses (items + set/mastery resonance) without writing into training stats or NG+ genes. */
export function equippedPlayer(p: Player): Player {
  if (!p.loadout?.length) return p
  const { totalStatBonus } = loadoutResonance(p)
  const stats = mapStats(k => p.stats[k] + totalStatBonus[k])
  return { ...p, stats }
}

export function craftExactUpgrade(s: GameState, itemId: string, times = 1) {
  if (s.completed) throw new Error('已毕业')
  const targetId = nextQualityItemId(itemId)
  if (!targetId) throw new Error('该物品不可继续升品')
  if (!Number.isSafeInteger(times) || times < 1) throw new Error('无效合成次数')
  if ((s.inventory[itemId] ?? 0) < 3 * times) throw new Error('同款库存不足 3 件')
  takeFromBag(s.inventory, itemId, 3 * times)
  addToBag(s, targetId, times)
  const isNew = recordDiscovered(s, targetId)
  return { from: itemId, to: targetId, produced: times, item: definitions.get(targetId)!, isNew }
}

export interface BatchCraftStep { from: string; to: string; consumed: number; produced: number }

export function previewBatchExactCraft(s: GameState, keepEach = 0): BatchCraftStep[] {
  const bag: Record<string, number> = { ...s.inventory }
  const steps: BatchCraftStep[] = []
  for (const quality of ['R', 'SR'] as const) {
    for (const def of items) {
      if (def.quality !== quality) continue
      const targetId = nextQualityItemId(def.id)
      if (!targetId) continue
      const spare = (bag[def.id] ?? 0) - keepEach
      const times = Math.floor(spare / 3)
      if (times < 1) continue
      takeFromBag(bag, def.id, times * 3)
      bag[targetId] = (bag[targetId] ?? 0) + times
      steps.push({ from: def.id, to: targetId, consumed: times * 3, produced: times })
    }
  }
  return steps
}

export function craftAllExactUpgrades(s: GameState, keepEach = 0) {
  if (s.completed) throw new Error('已毕业')
  const steps = previewBatchExactCraft(s, keepEach)
  if (!steps.length) throw new Error('没有可定向升品的物品')
  const newIds: string[] = []
  for (const step of steps) {
    const res = craftExactUpgrade(s, step.from, step.produced)
    if (res.isNew) newIds.push(step.to)
  }
  return { steps, totalProduced: steps.reduce((n, st) => n + st.produced, 0), newIds }
}

export function craftRandomUpgrade(s: GameState, itemIds: readonly string[], rng: Rng = Math.random) {
  if (s.completed) throw new Error('已毕业')
  if (itemIds.length !== 3) throw new Error('需选择 3 件同品质物品')
  const defs = itemIds.map(id => definitions.get(id))
  if (defs.some(d => !d)) throw new Error('包含无效物品')
  const quality = defs[0]!.quality
  if (quality === 'SSR' || defs.some(d => d!.quality !== quality)) throw new Error('仅支持 3 件同品质 R 或 SR 物品')
  const needed = new Map<string, number>()
  for (const id of itemIds) needed.set(id, (needed.get(id) ?? 0) + 1)
  for (const [id, count] of needed) {
    if ((s.inventory[id] ?? 0) < count) throw new Error('背包库存不足')
  }
  const nextQuality: Quality = quality === 'R' ? 'SR' : 'SSR'
  const allGear = defs.every(d => d!.kind === 'gear')
  const allSkill = defs.every(d => d!.kind === 'skill')
  const pool = items.filter(d => d.quality === nextQuality &&
    (allGear ? d.kind === 'gear' : allSkill ? d.kind === 'skill' : true))
  const picked = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))]
  for (const [id, count] of needed) takeFromBag(s.inventory, id, count)
  addToBag(s, picked.id, 1)
  const isNew = recordDiscovered(s, picked.id)
  return { item: picked, isNew }
}

export function sellInventoryItem(s: GameState, itemId: string, count = 1) {
  if (s.completed) throw new Error('已毕业')
  const def = definitions.get(itemId)
  if (!def || !Number.isSafeInteger(count) || count < 1 || (s.inventory[itemId] ?? 0) < count) {
    throw new Error('库存不足，无法出售')
  }
  const fundsGained = itemSellPrice[def.quality] * count
  takeFromBag(s.inventory, itemId, count)
  s.funds += fundsGained
  return { itemId, soldCount: count, fundsGained }
}

export function previewSellRedundant(s: GameState, maxQuality: 'R' | 'SR' = 'R', keepEach = 1) {
  const maxRank = qualityRank[maxQuality]
  const rows: Array<{ id: string; count: number; funds: number }> = []
  let soldCount = 0, fundsGained = 0
  for (const def of items) {
    if (qualityRank[def.quality] > maxRank) continue
    const held = s.inventory[def.id] ?? 0
    const excess = held - keepEach
    if (excess <= 0) continue
    const funds = itemSellPrice[def.quality] * excess
    rows.push({ id: def.id, count: excess, funds })
    soldCount += excess
    fundsGained += funds
  }
  return { soldCount, fundsGained, items: rows }
}

export function sellRedundantItems(s: GameState, maxQuality: 'R' | 'SR' = 'R', keepEach = 1) {
  if (s.completed) throw new Error('已毕业')
  const plan = previewSellRedundant(s, maxQuality, keepEach)
  if (!plan.soldCount) throw new Error('没有可出售的冗余物品')
  for (const row of plan.items) takeFromBag(s.inventory, row.id, row.count)
  s.funds += plan.fundsGained
  return plan
}

function slotPositionFor(s: GameState, playerId: string, fallback: Position): Position {
  const slotIndex = s.lineupIds.indexOf(playerId)
  return slotIndex >= 0 ? formations[s.formation].slots[slotIndex]?.position ?? fallback : fallback
}

function playerOvrForPos(p: Player, pos: Position) {
  const fit = p.allPositionMastery || p.position === pos ? 1 : pos === 'GK' || p.position === 'GK' ? .55 : .8
  const fatigue = 1 - Math.max(0, p.fatigue - 50) * .006
  const stats = equippedPlayer(p).stats
  return Math.round(priorities[pos].reduce((sum, key, i) => {
    const val = Math.round(stats[key] * fit * fatigue * (p.traits.some(t => traitStats[t] === key) ? 1.05 : 1))
    return sum + val * (3 - i)
  }, 0) / 6)
}

function weightedLoadoutScore(pos: Position, loadout: string[]) {
  const res = loadoutResonance({ loadout })
  const weights = priorities[pos]
  const statWeight = (k: Stat) => {
    const idx = weights.indexOf(k)
    return idx >= 0 ? (3 - idx) * 10 : 2
  }
  let score = 0
  for (const k of statKeys) score += res.totalStatBonus[k] * statWeight(k)
  if (res.gearSet?.staminaSaveRate) score += 12
  return score
}

function chooseBestLoadout(p: Player, pos: Position, bag: Record<string, number>): string[] {
  const bySlot = gearSlots.map(slot => [
    null as string | null,
    ...items.filter(d => d.kind === 'gear' && d.slot === slot && (bag[d.id] ?? 0) > 0).map(d => d.id),
  ])
  let bestGear: string[] = []
  let bestGearScore = -1
  for (const g0 of bySlot[0]) {
    for (const g1 of bySlot[1]) {
      for (const g2 of bySlot[2]) {
        const picked = [g0, g1, g2].filter((x): x is string => !!x)
        const score = weightedLoadoutScore(pos, picked) * 100 + picked.reduce((n, id) => n + definitions.get(id)!.bonus, 0)
        if (score > bestGearScore) { bestGearScore = score; bestGear = picked }
      }
    }
  }
  for (const id of bestGear) takeFromBag(bag, id, 1)

  const chosen = [...bestGear]
  const limit = skillLimit(p.quality)
  let skillCount = 0
  while (skillCount < limit) {
    const availableSkills = items.filter(d => d.kind === 'skill' && (bag[d.id] ?? 0) > 0 && !chosen.includes(d.id))
    if (!availableSkills.length) break
    const baseScore = weightedLoadoutScore(pos, chosen)
    let bestPick: string | null = null
    let bestGain = -1
    const remSlots = limit - skillCount
    for (const cand of availableSkills) {
      let gain = weightedLoadoutScore(pos, [...chosen, cand.id]) - baseScore
      // Lookahead: reward starting a 2-tier or 3-tier mastery in a high-priority stat when partner is in bag.
      if (remSlots >= 2) {
        const partners = availableSkills.filter(other => other.id !== cand.id && other.stat === cand.stat)
        if (partners.length) {
          const pairGain = (weightedLoadoutScore(pos, [...chosen, cand.id, partners[0].id]) - baseScore) / 2
          if (pairGain > gain) gain = pairGain
        }
      }
      const tie = qualityRank[cand.quality] * 0.01
      if (gain + tie > bestGain) { bestGain = gain + tie; bestPick = cand.id }
    }
    if (!bestPick) break
    chosen.push(bestPick)
    takeFromBag(bag, bestPick, 1)
    skillCount++
  }
  return chosen
}

export function autoEquipPlayer(s: GameState, playerId: string) {
  const p = member(s, playerId)
  const pos = slotPositionFor(s, p.id, p.position)
  const beforeOvr = playerOvrForPos(p, pos)
  const bag: Record<string, number> = { ...s.inventory }
  for (const id of p.loadout ?? []) bag[id] = (bag[id] ?? 0) + 1
  const next = chooseBestLoadout(p, pos, bag)
  if (next.length) p.loadout = next
  else delete p.loadout
  s.inventory = bag
  return { playerId: p.id, beforeOvr, afterOvr: playerOvrForPos(p, pos), loadout: next }
}

export interface AutoEquipPreview {
  beforeAvgOvr: number
  afterAvgOvr: number
  beforeResonanceCount: number
  afterResonanceCount: number
  changes: Array<{ playerId: string; position: Position; beforeOvr: number; afterOvr: number; loadout: string[] }>
}

function runTeamAutoEquip(s: GameState): AutoEquipPreview {
  const starters = s.lineupIds
    .map(id => s.roster.find(p => p.id === id))
    .filter((p): p is Player => !!p)
  const beforeMap = new Map<string, { pos: Position; ovr: number }>()
  let beforeResonanceCount = 0
  for (const p of starters) {
    const pos = slotPositionFor(s, p.id, p.position)
    beforeMap.set(p.id, { pos, ovr: playerOvrForPos(p, pos) })
    beforeResonanceCount += loadoutResonance(p).activeCount
  }
  const beforeAvgOvr = starters.length
    ? Math.round(starters.reduce((sum, p) => sum + beforeMap.get(p.id)!.ovr, 0) / starters.length) : 0

  // Gather every equipped item + shared inventory into one conserved pool.
  const bag: Record<string, number> = { ...s.inventory }
  for (const p of s.roster) {
    for (const id of p.loadout ?? []) bag[id] = (bag[id] ?? 0) + 1
    delete p.loadout
  }

  const starterOrder = [...starters].sort((a, b) =>
    Number(!!b.isProtagonist) - Number(!!a.isProtagonist) ||
    qualityRank[b.quality] - qualityRank[a.quality] ||
    playerOvrForPos(b, beforeMap.get(b.id)!.pos) - playerOvrForPos(a, beforeMap.get(a.id)!.pos)
  )
  for (const p of starterOrder) {
    const pos = beforeMap.get(p.id)!.pos
    const next = chooseBestLoadout(p, pos, bag)
    if (next.length) p.loadout = next
  }

  const bench = s.benchIds
    .map(id => s.roster.find(p => p.id === id))
    .filter((p): p is Player => !!p)
    .sort((a, b) => qualityRank[b.quality] - qualityRank[a.quality] ||
      playerOvrForPos(b, b.position) - playerOvrForPos(a, a.position))
  for (const p of bench) {
    const next = chooseBestLoadout(p, p.position, bag)
    if (next.length) p.loadout = next
  }

  s.inventory = bag
  let afterResonanceCount = 0
  const changes = starters.map(p => {
    const { pos, ovr: beforeOvr } = beforeMap.get(p.id)!
    const afterOvr = playerOvrForPos(p, pos)
    afterResonanceCount += loadoutResonance(p).activeCount
    return { playerId: p.id, position: pos, beforeOvr, afterOvr, loadout: [...(p.loadout ?? [])] }
  })
  const afterAvgOvr = changes.length
    ? Math.round(changes.reduce((sum, c) => sum + c.afterOvr, 0) / changes.length) : 0
  return { beforeAvgOvr, afterAvgOvr, beforeResonanceCount, afterResonanceCount, changes }
}

export function previewAutoEquipTeam(s: GameState): AutoEquipPreview {
  return runTeamAutoEquip(structuredClone(s))
}

export function applyAutoEquipTeam(s: GameState): AutoEquipPreview {
  if (s.completed) throw new Error('已毕业')
  return runTeamAutoEquip(s)
}

export function claimItemMilestone(s: GameState, count: number) {
  if (s.completed) throw new Error('已毕业')
  const milestone = itemMilestones.find(m => m.count === count)
  if (!milestone) throw new Error('无效图鉴里程碑')
  const discovered = s.discoveredItems?.length ?? 0
  if (discovered < milestone.count) throw new Error('尚未达成该收集进度')
  s.claimedItemMilestones ??= []
  if (s.claimedItemMilestones.includes(count)) throw new Error('该里程碑奖励已领取')
  s.claimedItemMilestones = [...s.claimedItemMilestones, count].sort((a, b) => a - b)
  s.funds += milestone.funds
  s.trainingPoints += milestone.trainingPoints
  if (milestone.consumables) {
    for (const [id, n] of Object.entries(milestone.consumables)) {
      s.consumables[id] = (s.consumables[id] ?? 0) + n
    }
  }
  if (milestone.badge && !s.badges.includes(milestone.badge)) {
    s.badges.push(milestone.badge)
  }
  return milestone
}

// A loaded item already belongs to the player. Do not deduct it from stock again.
export function hydrateLoadouts(
  s: GameState,
  inventory: unknown,
  savedDiscovered?: unknown,
  savedMilestones?: unknown,
) {
  if (inventory && typeof inventory === 'object' && !Array.isArray(inventory)) {
    s.inventory = {}
    for (const [id, n] of Object.entries(inventory)) {
      if (definitions.has(id) && Number.isSafeInteger(n) && n > 0) s.inventory[id] = n
    }
  }
  for (const p of s.roster) {
    const slots = new Set<string>()
    let skills = 0
    const held: string[] = []
    for (const id of new Set(p.loadout)) {
      const item = definitions.get(id)
      if (!item) continue
      if (item.slot ? slots.has(item.slot) : skills >= skillLimit(p.quality)) {
        addToBag(s, id)
        continue
      }
      if (item.slot) slots.add(item.slot)
      else skills++
      held.push(id)
    }
    if (held.length) p.loadout = held
    else delete p.loadout
  }
  const hasSavedDiscovered = Array.isArray(savedDiscovered)
  const discovered = new Set<string>(
    hasSavedDiscovered ? savedDiscovered.filter((x): x is string => typeof x === 'string') : []
  )
  if (!hasSavedDiscovered) {
    for (const id of Object.keys(s.inventory)) discovered.add(id)
    for (const p of s.roster) for (const id of p.loadout ?? []) discovered.add(id)
  }
  s.discoveredItems = sortDiscovered(discovered)
  const validMilestones = new Set(itemMilestones.map(m => m.count))
  s.claimedItemMilestones = Array.isArray(savedMilestones)
    ? [...new Set(savedMilestones.filter((n): n is number => typeof n === 'number' && validMilestones.has(n)))].sort((a, b) => a - b)
    : []
}
