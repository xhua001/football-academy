import { seasonRules } from './achievementEngine'
import { getActiveCoach } from './managementEngine'
import { addCoachExp, coachLevelScale, getCoachProgress } from './draftAndCoachEngine'
import { calendar } from '../data/calendar'
import { consumables } from '../data/consumables'
import { priorities, statKeys } from '../data/players'
import { getCampusBonuses } from './campusEngine'
import { passiveBonuses } from './heroineEngine'
import { autoBestLineup, validateLineup } from './protagonist'
import type { GameState, Player, Rng, Stat } from './types'
export { rollDrop } from '../data/consumables'

export const expNeed = (level: number) => 60 + (level - 1) * 35
export const statCap = (player: Player) => (player.quality === 'SSR' ? 120 : 100) + (player.awakening ? 5 : 0)
const pointsPerLevel = { R: 3, SR: 5, SSR: 8 }

export function gainExp(player: Player, amount: number) {
  if (!Number.isSafeInteger(amount) || amount < 0) throw new Error('无效经验值')
  const start = player.level
  player.exp += amount
  while (player.level < 30 && player.exp >= expNeed(player.level)) {
    player.exp -= expNeed(player.level)
    player.level++
    player.growthPoints += pointsPerLevel[player.quality]
  }
  if (player.level === 30) player.exp = 0
  return player.level - start
}

export function allocateStat(player: Player, stat: Stat, amount = 1) {
  if (!Object.hasOwn(player.stats, stat) || !Number.isSafeInteger(amount) || amount < 1 ||
      amount > player.growthPoints || player.stats[stat] + amount > statCap(player)) {
    throw new Error('无效成长点分配')
  }
  player.stats[stat] += amount
  player.growthPoints -= amount
}

export function smartAllocate(player: Player) {
  const main = priorities[player.position]
  const order = [main[0], ...main]
  while (player.growthPoints > 0) {
    const preferred = order.filter(stat => player.stats[stat] < statCap(player))
    const targets = preferred.length ? preferred : statKeys.filter(stat => player.stats[stat] < statCap(player))
    if (!targets.length) break
    for (const stat of targets) {
      if (player.growthPoints && player.stats[stat] < statCap(player)) allocateStat(player, stat)
    }
  }
}

function itemFor(state: GameState, id: string) {
  const item = consumables.find(c => c.id === id)
  if (!item || state.completed) throw new Error('道具不可用')
  return item
}

export function buyConsumable(state: GameState, id: string, count = 1) {
  const cost = itemFor(state, id).price * count
  if (id === 'endurance' && !passiveBonuses(state).advancedDrink) throw new Error('校医特调尚未解锁')
  if (!Number.isSafeInteger(count) || count < 1 || cost > state.funds) throw new Error('购买失败')
  state.funds -= cost
  state.consumables[id] = (state.consumables[id] ?? 0) + count
}

export function useConsumable(state: GameState, id: string, playerId: string) {
  const { effect } = itemFor(state, id)
  const player = state.roster.find(p => p.id === playerId)
  if (!player || !(state.consumables[id] > 0)) throw new Error('没有该道具或球员')
  switch (effect.kind) {
    case 'feast':
      if (player.quality !== effect.from) throw new Error('品质不符')
      player.quality = effect.to
      break
    case 'trait': {
      const slots = player.level >= 10 ? 3 : 2
      if (player.traits.includes(effect.trait) || player.traits.length >= slots) throw new Error('无法追加特技')
      player.traits.push(effect.trait)
      break
    }
    case 'stat':
      if (player.stats[effect.stat] >= statCap(player)) throw new Error('属性已满')
      player.stats[effect.stat] = Math.min(statCap(player), player.stats[effect.stat] + 2)
      break
    case 'status': {
      const next = Math.max(0, Math.min(100, player[effect.stat] + effect.amount))
      if (next === player[effect.stat]) throw new Error('状态无需恢复')
      player[effect.stat] = next
      break
    }
  }
  state.consumables[id]--
}

export interface TrainingPreview {
  stat: Stat
  costPoints: number
  fatigueDelta: number
  baseMultiplier: number
  campusBonus: number
  heroineBonus: number
  coachBonus: number
  expBonus: number
  totalEfficiency: number
  expectedGrowth: number
  expectedExp: number
  eligibleIds: string[]
  unavailableIds: string[]
  injuryRiskIds: string[]
  academicRiskIds: string[]
  /** Individual predictions include grade bonuses and caps, even on a mixed team. */
  entries: Array<{
    playerId: string; expectedGrowth: number; expectedExp: number; youthBonus: number
    fatigueAfter: number; academicsAfter: number; injuryProbability: number; belowRedline: boolean
  }>
}

export interface TrainingReport {
  stat: Stat
  focusedPlayerId?: string
  entries: Array<{
    playerId: string; statBefore: number; statAfter: number
    expBefore: number; expAfter: number; levelBefore: number; levelAfter: number
    growthPointsGained: number; fatigueBefore: number; fatigueAfter: number
    injured: boolean; belowRedline: boolean
  }>
}

function absorbableExp(p: Player, award: number) {
  let remaining = -p.exp
  for (let level = Math.max(1, p.level); level < 30 && remaining < award; level++) remaining += expNeed(level)
  return Math.max(0, Math.min(award, remaining))
}

export function previewTrain(state: GameState, stat: Stat, playerId?: string): TrainingPreview {
  if (!statKeys.includes(stat)) throw new Error('未知训练项目')
  const focused = playerId !== undefined
  const campus = getCampusBonuses(state)
  const bond = passiveBonuses(state)
  const bonus = getActiveCoach(state).trainingBonus
  const scale = coachLevelScale(getCoachProgress(state).level)
  const baseMultiplier = calendar[state.week - 1].trainingMultiplier
  const campusBonus = campus[stat]
  const heroineBonus = bond.training
  const coachBonus = (bonus[stat] ?? 0) * scale
  const expBonus = (bonus.expBonus ?? 0) * scale
  const totalEfficiency = baseMultiplier * (1 + campusBonus + heroineBonus + coachBonus)
  const fatigueDelta = focused ? 24 : 16
  const duringTerm = state.week < 21 || (state.week > 24 && state.week < 45)
  const redline = seasonRules(state.difficulty, state.challengeModifiers).redline
  const expectedExp = Math.round((focused ? 45 : 20) * totalEfficiency * (1 + expBonus))
  const growth = (focused ? 3 : 1) * totalEfficiency
  const entries: TrainingPreview['entries'] = []
  const unavailableIds: string[] = []
  for (const p of state.roster) {
    if (focused && playerId !== p.id) continue
    if (p.suspendedWeeks || p.injuryWeeks || p.fatigue >= 100) {
      unavailableIds.push(p.id)
      continue
    }
    const fatigueAfter = Math.min(100, p.fatigue + fatigueDelta)
    const academicsAfter = Math.max(0, p.academics - (duringTerm ? 1 : 0))
    const youthBonus = p.grade < 3 ? (bonus.youthBonus ?? 0) * scale : 0
    const injuryProbability = Math.max(0, fatigueAfter - 70) / 100 * (1 - campus.injuryReduction) * (1 - bond.injuryReduction)
    entries.push({
      playerId: p.id, youthBonus, fatigueAfter, academicsAfter, injuryProbability,
      belowRedline: academicsAfter < redline,
      expectedGrowth: Math.max(0, Math.min(statCap(p) - p.stats[stat], Math.round(growth * (1 + youthBonus)))),
      expectedExp: absorbableExp(p, expectedExp),
    })
  }
  // Show the actual award when uniform, otherwise the standard award plus individual detail.
  const commonGrowth = entries.every(e => e.expectedGrowth === entries[0].expectedGrowth)
  const commonExp = entries.every(e => e.expectedExp === entries[0].expectedExp)
  return {
    stat, costPoints: focused ? 3 : 5, fatigueDelta, baseMultiplier, campusBonus, heroineBonus,
    coachBonus, expBonus, totalEfficiency, entries, unavailableIds,
    expectedGrowth: commonGrowth ? entries[0]?.expectedGrowth ?? 0 : Math.round(growth),
    expectedExp: commonExp ? entries[0]?.expectedExp ?? 0 : expectedExp,
    eligibleIds: entries.map(e => e.playerId),
    injuryRiskIds: entries.filter(e => e.injuryProbability > 0).map(e => e.playerId),
    academicRiskIds: entries.filter(e => e.belowRedline).map(e => e.playerId),
  }
}

export function train(state: GameState, stat: Stat, playerId?: string, rng: Rng = Math.random) {
  const plan = previewTrain(state, stat, playerId)
  if (state.completed || !plan.entries.length || state.actionPoints < 1 ||
      state.trainingPoints < plan.costPoints) throw new Error('无法安排本次训练')
  state.actionPoints--
  state.trainingPoints -= plan.costPoints
  const report: TrainingReport = { stat, focusedPlayerId: playerId, entries: [] }
  for (const entry of plan.entries) {
    const p = state.roster.find(p => p.id === entry.playerId)!
    const { exp, level, growthPoints, fatigue } = p
    const statBefore = p.stats[stat]
    gainExp(p, entry.expectedExp)
    p.stats[stat] += entry.expectedGrowth
    p.fatigue = entry.fatigueAfter
    p.academics = entry.academicsAfter
    const injured = entry.injuryProbability > 0 && rng() < entry.injuryProbability
    if (injured) p.injuryWeeks = 2
    report.entries.push({
      playerId: p.id, statBefore, statAfter: p.stats[stat], expBefore: exp, expAfter: p.exp,
      levelBefore: level, levelAfter: p.level, growthPointsGained: p.growthPoints - growthPoints,
      fatigueBefore: fatigue, fatigueAfter: p.fatigue, injured, belowRedline: entry.belowRedline,
    })
  }
  if (report.entries.some(e => e.injured) && !validateLineup(state).valid) {
    autoBestLineup(state)
  }
  addCoachExp(state, 18)
  return { exp: plan.expectedExp, growth: plan.expectedGrowth, trainedIds: plan.eligibleIds, report }
}
