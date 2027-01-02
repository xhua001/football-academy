import {
  awakeningCost, awakenings, campPrograms, campWindows, findAwakening, getCampWindowForWeek, secondaryPositionCost,
  type AwakeningId, type CampProgramId, type CampWindow,
} from '../data/development'
import { statKeys } from '../data/players'
import { seasonRules } from './achievementEngine'
import { getCampusBonuses } from './campusEngine'
import { passiveBonuses } from './heroineEngine'
import { gainExp, statCap } from './progressionEngine'
import { autoBestLineup, validateLineup } from './protagonist'
import type { GameState, Player, Position, Rng } from './types'

export { campPrograms, campWindows, awakenings, secondaryPositionCost, awakeningCost, findAwakening }

export function playerFitsPosition(player: Player, pos: Position): boolean {
  return !!player.allPositionMastery || player.position === pos || player.secondaryPosition === pos
}

export function campWindowKey(year: GameState['year'], windowId: CampWindow['id']): string {
  return `Y${year}-${windowId}`
}

export function getActiveCampWindow(state: GameState): { window: CampWindow; key: string; completed: boolean } | null {
  const win = getCampWindowForWeek(state.week)
  if (!win) return null
  const key = campWindowKey(state.year, win.id)
  const completed = state.campTracker?.completedWindows.includes(key) ?? false
  return { window: win, key, completed }
}

export interface CampReport {
  windowName: string
  programName: string
  participants: number
  injuredNames: string[]
  leveledUpNames: string[]
}

export function canRunTrainingCamp(state: GameState, programId: CampProgramId): { ok: boolean; reason?: string } {
  if (state.completed) return { ok: false, reason: '已毕业' }
  const active = getActiveCampWindow(state)
  if (!active) return { ok: false, reason: '当前非节假日合宿窗口（仅国庆/寒假/五一/暑假开放）' }
  if (active.completed) return { ok: false, reason: `本学年${active.window.name}已举办过` }
  const prog = campPrograms.find(p => p.id === programId)
  if (!prog) return { ok: false, reason: '未知合宿方案' }
  if (state.actionPoints < prog.apCost) return { ok: false, reason: `行动点不足（需 ${prog.apCost} AP）` }
  if (state.funds < prog.fundsCost) return { ok: false, reason: `经费不足（需 ¥${prog.fundsCost.toLocaleString()}）` }
  if (state.trainingPoints < prog.tpCost) return { ok: false, reason: `训练点不足（需 ${prog.tpCost} TP）` }
  const eligible = state.roster.filter(p => !p.suspendedWeeks && !p.injuryWeeks && p.fatigue < 100)
  if (!eligible.length) return { ok: false, reason: '没有可参训队员' }
  return { ok: true }
}

export function runTrainingCamp(state: GameState, programId: CampProgramId, rng: Rng = Math.random): CampReport {
  const check = canRunTrainingCamp(state, programId)
  if (!check.ok) throw new Error(check.reason ?? '无法开启合宿营')
  const active = getActiveCampWindow(state)!
  const prog = campPrograms.find(p => p.id === programId)!
  const campus = getCampusBonuses(state)
  const bond = passiveBonuses(state)
  const eligible = state.roster.filter(p => !p.suspendedWeeks && !p.injuryWeeks && p.fatigue < 100)

  state.actionPoints -= prog.apCost
  state.funds -= prog.fundsCost
  state.trainingPoints -= prog.tpCost
  state.campTracker ??= { completedWindows: [] }
  state.campTracker.completedWindows.push(active.key)

  const injuredNames: string[] = []
  const leveledUpNames: string[] = []
  const redline = seasonRules(state.difficulty, state.challengeModifiers).redline

  for (const p of eligible) {
    const cap = statCap(p)
    for (const k of statKeys) {
      const gain = prog.statGains[k] ?? 0
      if (gain > 0) p.stats[k] = Math.min(cap, p.stats[k] + gain)
    }
    const lvUp = gainExp(p, prog.expGain)
    if (lvUp > 0) leveledUpNames.push(p.name)
    p.fatigue = Math.max(0, Math.min(100, p.fatigue + prog.fatigueDelta))
    p.morale = Math.max(0, Math.min(100, p.morale + prog.moraleDelta))
    p.academics = Math.max(0, Math.min(100, p.academics + prog.academicsDelta))
    if (!prog.injurySafe) {
      const prob = Math.max(0, p.fatigue - 70) / 100 * (1 - campus.injuryReduction) * (1 - bond.injuryReduction)
      if (prob > 0 && rng() < prob) {
        p.injuryWeeks = 2
        injuredNames.push(p.name)
      }
    } else if (p.academics < redline) {
      p.academics = Math.min(100, p.academics + 2)
    }
  }

  if (injuredNames.length && !validateLineup(state).valid) {
    autoBestLineup(state)
  }

  return {
    windowName: active.window.name,
    programName: prog.name,
    participants: eligible.length,
    injuredNames,
    leveledUpNames,
  }
}

export function canLearnSecondaryPosition(state: GameState, playerId: string, pos: Position): { ok: boolean; reason?: string } {
  if (state.completed) return { ok: false, reason: '已毕业' }
  const p = state.roster.find(x => x.id === playerId)
  if (!p) return { ok: false, reason: '球员不存在' }
  if (p.allPositionMastery) return { ok: false, reason: '该球员已精通全位置' }
  if (p.suspendedWeeks || p.injuryWeeks) return { ok: false, reason: '伤病或停赛中无法转训' }
  if (p.position === pos) return { ok: false, reason: '该位置已是主位置' }
  if (p.secondaryPosition === pos) return { ok: false, reason: '已掌握该副位置' }
  if (state.actionPoints < secondaryPositionCost.ap) return { ok: false, reason: '行动点不足' }
  if (state.trainingPoints < secondaryPositionCost.tp) return { ok: false, reason: `训练点不足（需 ${secondaryPositionCost.tp} TP）` }
  if (state.funds < secondaryPositionCost.funds) return { ok: false, reason: `经费不足（需 ¥${secondaryPositionCost.funds.toLocaleString()}）` }
  return { ok: true }
}

export function learnSecondaryPosition(state: GameState, playerId: string, pos: Position) {
  const check = canLearnSecondaryPosition(state, playerId, pos)
  if (!check.ok) throw new Error(check.reason ?? '无法学习副位置')
  const p = state.roster.find(x => x.id === playerId)!
  state.actionPoints -= secondaryPositionCost.ap
  state.trainingPoints -= secondaryPositionCost.tp
  state.funds -= secondaryPositionCost.funds
  p.secondaryPosition = pos
  return p
}

export function canAwakenPlayer(state: GameState, playerId: string, awakeningId: AwakeningId): { ok: boolean; reason?: string } {
  if (state.completed) return { ok: false, reason: '已毕业' }
  const p = state.roster.find(x => x.id === playerId)
  if (!p) return { ok: false, reason: '球员不存在' }
  if (p.awakening) return { ok: false, reason: '该球员已完成潜能觉醒' }
  if (p.level < awakeningCost.minLevel) return { ok: false, reason: `需达到 Lv.${awakeningCost.minLevel} 才可觉醒` }
  if (p.suspendedWeeks || p.injuryWeeks) return { ok: false, reason: '伤病或停赛中无法觉醒' }
  if (!findAwakening(awakeningId)) return { ok: false, reason: '未知觉醒方向' }
  if (state.actionPoints < awakeningCost.ap) return { ok: false, reason: '行动点不足' }
  if (state.trainingPoints < awakeningCost.tp) return { ok: false, reason: `训练点不足（需 ${awakeningCost.tp} TP）` }
  if (state.funds < awakeningCost.funds) return { ok: false, reason: `经费不足（需 ¥${awakeningCost.funds.toLocaleString()}）` }
  return { ok: true }
}

export function awakenPlayer(state: GameState, playerId: string, awakeningId: AwakeningId) {
  const check = canAwakenPlayer(state, playerId, awakeningId)
  if (!check.ok) throw new Error(check.reason ?? '无法进行王牌觉醒')
  const p = state.roster.find(x => x.id === playerId)!
  const def = findAwakening(awakeningId)!
  state.actionPoints -= awakeningCost.ap
  state.trainingPoints -= awakeningCost.tp
  state.funds -= awakeningCost.funds
  p.awakening = awakeningId
  const cap = statCap(p)
  p.stats[def.stat] = Math.min(cap, p.stats[def.stat] + def.statGain)
  return { player: p, awakening: def }
}

export interface AwakeningMatchTotals {
  conversion: number
  possession: number
  shotRate: number
  tackle: number
  suppression: number
  keyMoment: number
}

export function evaluateAwakeningMatchBonuses(onField: readonly Player[]): AwakeningMatchTotals {
  let conversion = 0
  let possession = 0
  let shotRate = 0
  let tackle = 0
  let suppression = 0
  let keyMoment = 0
  for (const p of onField) {
    const def = findAwakening(p.awakening)
    if (!def) continue
    conversion += def.matchBonus.conversion ?? 0
    possession += def.matchBonus.possession ?? 0
    shotRate += def.matchBonus.shotRate ?? 0
    tackle += def.matchBonus.tackle ?? 0
    suppression += def.matchBonus.suppression ?? 0
    keyMoment += def.matchBonus.keyMoment ?? 0
  }
  return {
    conversion: Math.min(0.06, conversion),
    possession: Math.min(0.05, possession),
    shotRate: Math.min(0.04, shotRate),
    tackle: Math.min(0.05, tackle),
    suppression: Math.min(0.04, suppression),
    keyMoment: Math.min(0.06, keyMoment),
  }
}

export function hydrateCampTracker(state: GameState, raw: unknown) {
  const validSet = new Set<string>()
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : null
  const list = Array.isArray(obj?.completedWindows) ? obj.completedWindows : []
  for (const item of list) {
    if (typeof item === 'string' && /^Y[123]-(national|winter|mayday|summer)$/.test(item)) {
      validSet.add(item)
    }
  }
  state.campTracker = { completedWindows: [...validSet] }
}
