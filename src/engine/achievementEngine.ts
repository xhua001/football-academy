import { achievements, challengeModifiers, ngPlusPerks, type AchievementDefinition } from '../data/achievements'
import { difficulties, type Difficulty } from '../data/difficulties'
import { heroineIds } from '../data/heroines'
import type { StorageLike } from './saveManager'
import { evaluateLineupChemistry } from './tacticsEngine'
import type { GameState } from './types'

const storageKey = 'football-academy:achievements'

export interface AchievementMeta {
  unlockedIds: string[]
  bestScore: number
  totalGraduations: number
}

function knownIds(raw: unknown, definitions: readonly { id: string }[]): string[] {
  if (!Array.isArray(raw)) return []
  const valid = new Set(definitions.map(d => d.id))
  return [...new Set(raw.filter((id): id is string => typeof id === 'string' && valid.has(id)))]
}

export function hydrateRetentionOptions(
  state: GameState, rawPerks: unknown, rawChallenges: unknown, rawFreeScoutUsed: unknown,
) {
  state.activePerks = knownIds(rawPerks, ngPlusPerks)
  state.challengeModifiers = knownIds(rawChallenges, challengeModifiers)
  state.freeScoutUsed = rawFreeScoutUsed === true
}

function counter(n: unknown) {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : 0
}

function normalizeMeta(raw: unknown): AchievementMeta {
  const data = raw && typeof raw === 'object' ? raw as Partial<AchievementMeta> : {}
  return {
    unlockedIds: knownIds(data.unlockedIds, achievements),
    bestScore: counter(data.bestScore),
    totalGraduations: counter(data.totalGraduations),
  }
}

function readMeta(storage?: StorageLike): AchievementMeta {
  const raw = (storage ?? globalThis.localStorage)?.getItem(storageKey)
  if (!raw) return normalizeMeta(null)
  try { return normalizeMeta(JSON.parse(raw)) } catch { return normalizeMeta(null) }
}

export function loadAchievementMeta(storage?: StorageLike): AchievementMeta {
  try { return readMeta(storage) } catch { return normalizeMeta(null) }
}

export function saveAchievementMeta(meta: AchievementMeta, storage?: StorageLike) {
  ;(storage ?? globalThis.localStorage).setItem(storageKey, JSON.stringify(normalizeMeta(meta)))
}

export function totalAchievementPoints(unlockedIds: readonly string[]) {
  return achievements.reduce((sum, a) => sum + (unlockedIds.includes(a.id) ? a.points : 0), 0)
}

export function perkCost(perkIds: readonly string[]) {
  return ngPlusPerks.reduce((sum, p) => sum + (perkIds.includes(p.id) ? p.cost : 0), 0)
}

export function challengeScoreMultiplier(challenges: readonly string[] = []) {
  const product = challengeModifiers.reduce((value, c) => challenges.includes(c.id) ? value * c.multiplier : value, 1)
  // Four factors with two decimal places each. Drop floating-point noise before scoring.
  return Number(product.toFixed(8))
}

export function openingFunds(baseFunds: number, perks: readonly string[] = [], challenges: readonly string[] = []) {
  const funds = baseFunds + (perks.includes('extra_funds') ? 8000 : 0)
  return challenges.includes('tight_budget') ? Math.floor(funds / 2) : funds
}

export function seasonRules(difficulty: Difficulty, challenges: readonly string[] = []) {
  const base = difficulties[difficulty]
  return {
    redline: base.redline + (challenges.includes('strict_exam') ? 8 : 0),
    officialOpponentMultiplier: Number((base.opponentMultiplier + (challenges.includes('iron_schedule') ? 0.08 : 0)).toFixed(2)),
    scoreMultiplier: base.scoreMultiplier * challengeScoreMultiplier(challenges),
  }
}

export function evaluateAchievements(state: GameState, meta: AchievementMeta) {
  const next = normalizeMeta(meta)
  const { roster, trophies, expedition, clubCulture } = state
  const wins = state.missionState?.yearlyWins ?? 0
  const fans = clubCulture?.fans ?? 0
  const discovered = new Set(state.discoveredItems).size
  const tower = expedition.towerBest ?? 0
  const conditions: Record<typeof achievements[number]['id'], () => boolean> = {
    first_win: () => wins > 0 || state.clearedRivalIds.length > 0 || Object.values(state.rivalRecords ?? {}).some(r => r.wins > 0),
    school_champion: () => trophies.includes('school_league'),
    city_champion: () => trophies.includes('city_cup'),
    national_champion: () => trophies.includes('national_cup'),
    world_champion: () => trophies.includes('world_cup'),
    year_wins_15: () => wins >= 15,
    own_ssr: () => roster.some(p => p.quality === 'SSR'),
    level_30: () => roster.some(p => p.level >= 30),
    secondary_position: () => roster.some(p => !!p.secondaryPosition),
    awakening: () => roster.some(p => !!p.awakening),
    camps_3: () => new Set(state.campTracker?.completedWindows).size >= 3,
    links_4: () => {
      const starters = state.lineupIds.map(id => roster.find(p => p.id === id))
      return evaluateLineupChemistry(starters, state.formation, state.chemistryPairs).activeLinks.length >= 4
    },
    all_trails: () => expedition.cleared >= 12,
    tower_5: () => tower >= 5,
    tower_10: () => tower >= 10,
    items_18: () => discovered >= 18,
    items_27: () => discovered >= 27,
    // miniCupCompleted records participation, including a semifinal loss.
    mini_cup: () => state.badges.includes('mini_cup_champ') ||
      (state.youthAlbum?.some(m => m.category === 'cup' && m.id.startsWith('minicup-')) ?? false),
    bond_max: () => heroineIds.some(id => state.heroines[id].bondLevel >= 5),
    bonds_4: () => heroineIds.every(id => state.heroines[id].bondLevel >= 4),
    fans_500: () => fans >= 500,
    fans_1500: () => fans >= 1500,
    alumni: () => (clubCulture?.alumniWall.length ?? 0) > 0,
    graduate: () => state.completed || state.badges.includes('graduate') || next.totalGraduations > 0,
  }
  const newlyUnlocked: AchievementDefinition[] = achievements.filter(a =>
    !next.unlockedIds.includes(a.id) && conditions[a.id]())
  next.unlockedIds.push(...newlyUnlocked.map(a => a.id))
  if (state.completed) {
    const score = Math.max(0, Math.trunc(state.graduationScore))
    next.bestScore = Math.max(next.bestScore, score)
  }
  // A legacy save proves at least one graduation. Re-evaluation must not count it again.
  if (next.unlockedIds.includes('graduate')) next.totalGraduations = Math.max(1, next.totalGraduations)
  return { meta: next, newlyUnlocked, totalPoints: totalAchievementPoints(next.unlockedIds) }
}

export function syncAchievements(state: GameState, storage?: StorageLike, justGraduated = false) {
  // A failed read must not overwrite existing progress with a partial snapshot.
  const previous = readMeta(storage)
  const result = evaluateAchievements(state, previous)
  if (justGraduated && state.completed) result.meta.totalGraduations = previous.totalGraduations + 1
  if (result.newlyUnlocked.length || result.meta.bestScore !== previous.bestScore ||
      result.meta.totalGraduations !== previous.totalGraduations) {
    saveAchievementMeta(result.meta, storage)
  }
  return result
}
