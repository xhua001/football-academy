import {
  careServices, getMiniCupForWeek, miniCups,
  type CareServiceId, type MiniCupDefinition, type MiniCupId,
} from '../data/careAndCup'
import { formations } from '../data/formations'
import { statKeys } from '../data/players'
import { recordAlbumMemory } from './cheerAndAlbumEngine'
import { addClubFans } from './clubCultureEngine'
import { grantLoot } from './loadout'
import { effectiveStats, validateLineup } from './protagonist'
import type { GameState, Rng } from './types'

export { miniCups, careServices, getMiniCupForWeek }

export function miniCupKey(year: GameState['year'], id: MiniCupId): string {
  return `Y${year}-${id}`
}

export function getActiveMiniCup(state: GameState): { cup: MiniCupDefinition; key: string; completed: boolean } | null {
  const cup = getMiniCupForWeek(state.week)
  if (!cup) return null
  const key = miniCupKey(state.year, cup.id)
  const completed = state.miniCupCompleted?.includes(key) ?? false
  return { cup, key, completed }
}

export interface MiniCupMatchLog {
  round: '半决赛' | '决赛'
  opponent: string
  homeGoals: number
  awayGoals: number
  won: boolean
}

export interface MiniCupReport {
  cupId: MiniCupId
  cupName: string
  placement: 'champion' | 'runner_up' | 'semifinal'
  matches: MiniCupMatchLog[]
  fundsWon: number
  reputationWon: number
  fansWon: number
  lootItemId: string | null
}

function teamPower(state: GameState): number {
  const slots = formations[state.formation].slots
  let sum = 0
  let count = 0
  for (let i = 0; i < state.lineupIds.length; i++) {
    const p = state.roster.find(x => x.id === state.lineupIds[i])
    if (!p) continue
    const s = effectiveStats(p, slots[i]?.position ?? p.position)
    sum += statKeys.reduce((acc, k) => acc + s[k], 0) / statKeys.length
    count++
  }
  return count ? sum / count : 35
}

function simKnockoutRound(
  round: '半决赛' | '决赛',
  opponent: string,
  ourPower: number,
  oppPower: number,
  rng: Rng,
): MiniCupMatchLog {
  const diff = ourPower - oppPower
  const winProb = Math.max(0.15, Math.min(0.92, 0.52 + diff / 45))
  const won = rng() < winProb
  const baseWinnerGoals = 1 + Math.floor(rng() * 3)
  const loserGoals = Math.max(0, baseWinnerGoals - 1 - Math.floor(rng() * 2))
  return {
    round,
    opponent,
    homeGoals: won ? baseWinnerGoals : loserGoals,
    awayGoals: won ? loserGoals : baseWinnerGoals,
    won,
  }
}

export function canEnterMiniCup(state: GameState, cupId: MiniCupId): { ok: boolean; reason?: string } {
  if (state.completed) return { ok: false, reason: '已毕业' }
  const active = getActiveMiniCup(state)
  if (!active || active.cup.id !== cupId) return { ok: false, reason: '当前不在该交流杯开放窗口' }
  if (active.completed) return { ok: false, reason: `本学年已参加过${active.cup.name}` }
  if (!validateLineup(state).valid) return { ok: false, reason: '当前首发不满 11 名可用球员' }
  if (state.actionPoints < active.cup.apCost) return { ok: false, reason: `行动点不足（需 ${active.cup.apCost} AP）` }
  if (state.funds < active.cup.entryFee) return { ok: false, reason: `经费不足（需 ¥${active.cup.entryFee.toLocaleString()}）` }
  return { ok: true }
}

export function playMiniCup(state: GameState, cupId: MiniCupId, rng: Rng = Math.random): MiniCupReport {
  const check = canEnterMiniCup(state, cupId)
  if (!check.ok) throw new Error(check.reason ?? '无法报名交流杯')
  const active = getActiveMiniCup(state)!
  const cup = active.cup

  state.actionPoints -= cup.apCost
  state.funds -= cup.entryFee
  state.miniCupCompleted ??= []
  state.miniCupCompleted.push(active.key)

  const power = teamPower(state)
  const matches: MiniCupMatchLog[] = []
  const semi = simKnockoutRound('半决赛', cup.opponents[0], power, cup.semifinalPower, rng)
  matches.push(semi)

  let placement: MiniCupReport['placement'] = 'semifinal'
  if (semi.won) {
    const finalOpp = rng() < 0.5 ? cup.opponents[1] : cup.opponents[2]
    const fin = simKnockoutRound('决赛', finalOpp, power, cup.finalPower, rng)
    matches.push(fin)
    placement = fin.won ? 'champion' : 'runner_up'
  }

  let fundsWon = 0
  let reputationWon = 0
  let fansWon = 0
  let lootItemId: string | null = null

  if (placement === 'champion') {
    if (!state.badges.includes('mini_cup_champ')) state.badges.push('mini_cup_champ')
    fundsWon = cup.championFunds
    reputationWon = cup.championReputation
    fansWon = cup.championFans
    const quality = cup.guaranteedSsrLoot || rng() < 0.45 ? 'SSR' : 'SR'
    lootItemId = grantLoot(state, quality, rng).id
    recordAlbumMemory(state, {
      id: `minicup-${active.key}`,
      year: state.year,
      week: state.week,
      title: `${cup.name}夺冠`,
      detail: `第 ${state.year} 学年连克强敌捧起${cup.name}奖杯！`,
      category: 'cup',
    })
  } else if (placement === 'runner_up') {
    fundsWon = cup.runnerUpFunds
    reputationWon = cup.runnerUpReputation
    fansWon = cup.runnerUpFans
  } else {
    fundsWon = Math.round(cup.entryFee * 0.5)
    reputationWon = 2
    fansWon = 20
  }

  state.funds += fundsWon
  state.reputation += reputationWon
  addClubFans(state, fansWon, placement === 'champion' ? 10 : 4)
  for (const id of state.lineupIds) {
    const p = state.roster.find(x => x.id === id)
    if (p) p.fatigue = Math.min(100, p.fatigue + (placement === 'semifinal' ? 12 : 20))
  }

  return {
    cupId: cup.id,
    cupName: cup.name,
    placement,
    matches,
    fundsWon,
    reputationWon,
    fansWon,
    lootItemId,
  }
}

export function canUseCareService(
  state: GameState,
  serviceId: CareServiceId,
  playerId: string,
): { ok: boolean; reason?: string } {
  if (state.completed) return { ok: false, reason: '已毕业' }
  const svc = careServices[serviceId]
  const p = state.roster.find(x => x.id === playerId)
  if (!p) return { ok: false, reason: '球员不存在' }
  if (state.actionPoints < svc.apCost) return { ok: false, reason: '行动点不足' }
  if (state.funds < svc.cost) return { ok: false, reason: `经费不足（需 ¥${svc.cost.toLocaleString()}）` }
  if (serviceId === 'rehab_therapy') {
    if (p.injuryWeeks <= 0 && p.fatigue < 40) return { ok: false, reason: '未受伤且疲劳低于 40，无需理疗' }
  } else {
    if (p.academics >= 95 && p.suspendedWeeks <= 0) return { ok: false, reason: '学业优秀且未停赛，无需补习' }
  }
  return { ok: true }
}

export function applyCareService(state: GameState, serviceId: CareServiceId, playerId: string) {
  const check = canUseCareService(state, serviceId, playerId)
  if (!check.ok) throw new Error(check.reason ?? '无法安排服务')
  const svc = careServices[serviceId]
  const p = state.roster.find(x => x.id === playerId)!
  state.actionPoints -= svc.apCost
  state.funds -= svc.cost
  if (serviceId === 'rehab_therapy') {
    p.injuryWeeks = Math.max(0, p.injuryWeeks - 2)
    p.fatigue = Math.max(0, p.fatigue - 35)
    p.morale = Math.min(100, p.morale + 8)
  } else {
    p.academics = Math.min(100, p.academics + 18)
    if (p.suspendedWeeks > 0) p.suspendedWeeks = Math.max(0, p.suspendedWeeks - 1)
  }
  return p
}

export function hydrateMiniCups(state: GameState, raw: unknown) {
  const set = new Set<string>()
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && /^Y[123]-(winter_exchange|summer_international)$/.test(item)) {
        set.add(item)
      }
    }
  }
  state.miniCupCompleted = [...set]
}
