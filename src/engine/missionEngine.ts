import { formations } from '../data/formations'
import {
  allMissions, careerMissions, yearlyMissions,
  type MissionDefinition,
} from '../data/missions'
import { campusEvents } from '../data/campusEvents'
import { detectActiveCombos } from './campusEngine'
import { grantLoot, type ItemDefinition } from './loadout'
import { evaluateLineupChemistry } from './tacticsEngine'
import type { GameState, Rng } from './types'

export { allMissions, yearlyMissions, careerMissions }
export type { MissionDefinition }

const missionMap = new Map(allMissions.map(m => [m.id, m]))
const eventIdSet = new Set(campusEvents.map(e => e.id))

export interface MissionStatus {
  def: MissionDefinition
  current: number
  target: number
  completed: boolean
  claimed: boolean
  claimable: boolean
}

function progressFor(s: GameState, id: string): number {
  const ms = s.missionState
  switch (id) {
    case 'y1_wins':
    case 'y2_wins':
    case 'y3_wins':
      return ms?.yearlyWins ?? 0
    case 'y1_campus': {
      const combos = detectActiveCombos(s.facilities).length
      return combos >= 2 ? 5 : s.facilities.length
    }
    case 'y1_expedition':
    case 'y2_expedition':
    case 'y3_expedition':
      return s.expedition.cleared
    case 'y1_exam':
      return ms?.yearlyExamPassed ? 1 : 0
    case 'y2_chemistry': {
      const bySlot = formations[s.formation].slots.map((_, i) => s.roster.find(p => p.id === s.lineupIds[i]))
      const chem = evaluateLineupChemistry(bySlot, s.formation, s.chemistryPairs)
      const hasLv2 = chem.pairBonds.some(b => b.tier.level >= 2)
      return hasLv2 ? 2 : chem.activeLinks.length
    }
    case 'y2_city':
      return s.cupBrackets.city_cup || s.trophies.includes('city_cup') || s.leaguePodium ? 1 : 0
    case 'y3_allstar':
      return s.roster.filter(p => p.quality === 'SR' || p.quality === 'SSR').length
    case 'y3_national':
      return s.nationalSemifinal || !!s.cupBrackets.world_cup ||
        s.trophies.includes('national_cup') || s.trophies.includes('world_cup') ? 1 : 0
    case 'career_combo_5':
      return detectActiveCombos(s.facilities).length
    case 'career_coach_3':
      return s.hiredCoachIds.length
    case 'career_rivals_10':
      return s.clearedRivalIds.length
    case 'career_bond_4':
      return Math.max(1, ...Object.values(s.heroines).map(h => h.bondLevel))
    case 'career_codex_15':
      return s.discoveredItems?.length ?? 0
    case 'career_duo_gold':
      return Math.max(0, ...Object.values(s.chemistryPairs ?? {}))
    case 'career_events_8':
      return s.eventTracker?.resolvedCount ?? 0
    case 'career_trophy_2':
      return s.trophies.filter(t => t !== 'practice').length
    default:
      return 0
  }
}

export function evaluateMission(state: GameState, def: MissionDefinition): MissionStatus {
  const claimed = state.missionState?.claimedIds.includes(def.id) ?? false
  const raw = progressFor(state, def.id)
  const current = Math.min(def.target, Math.max(0, raw))
  const activeScope = def.scope === 'career' || def.year === state.year
  const completed = activeScope && current >= def.target
  return {
    def,
    current,
    target: def.target,
    completed,
    claimed,
    claimable: completed && !claimed && !state.completed,
  }
}

export function evaluateMissions(state: GameState) {
  const yearly = yearlyMissions
    .filter(m => m.year === state.year)
    .map(m => evaluateMission(state, m))
  const career = careerMissions.map(m => evaluateMission(state, m))
  const claimableCount = [...yearly, ...career].filter(m => m.claimable).length
  return { yearly, career, claimableCount }
}

export function claimMission(
  state: GameState,
  missionId: string,
  rng: Rng = Math.random,
): { def: MissionDefinition; lootItem: ItemDefinition | null } {
  if (state.completed) throw new Error('已毕业，无法领取委托奖励')
  const def = missionMap.get(missionId)
  if (!def) throw new Error('无效的委托项目')
  if (def.scope === 'year' && def.year !== state.year) throw new Error('非本学年委托')
  const status = evaluateMission(state, def)
  if (!status.completed) throw new Error('委托目标尚未达成')
  if (status.claimed) throw new Error('该委托奖励已领取')

  state.missionState ??= { yearlyWins: 0, yearlyExamPassed: false, claimedIds: [] }
  state.missionState.claimedIds = [...state.missionState.claimedIds, def.id].sort()

  const r = def.reward
  if (r.funds) state.funds += r.funds
  if (r.trainingPoints) state.trainingPoints += r.trainingPoints
  if (r.reputation) state.reputation += r.reputation
  if (r.consumables) {
    for (const [id, count] of Object.entries(r.consumables)) {
      state.consumables[id] = (state.consumables[id] ?? 0) + count
    }
  }
  let lootItem: ItemDefinition | null = null
  if (r.lootQuality) {
    lootItem = grantLoot(state, r.lootQuality, rng)
  }
  if (r.badge && !state.badges.includes(r.badge)) {
    state.badges.push(r.badge)
  }
  return { def, lootItem }
}

export function hydrateEventsAndMissions(
  state: GameState,
  rawActive: unknown,
  rawTracker: unknown,
  rawMission: unknown,
) {
  if (rawActive && typeof rawActive === 'object' && !Array.isArray(rawActive)) {
    const obj = rawActive as Record<string, unknown>
    if (
      typeof obj.eventId === 'string' && eventIdSet.has(obj.eventId) &&
      (obj.year === 1 || obj.year === 2 || obj.year === 3) &&
      typeof obj.week === 'number' && Number.isInteger(obj.week) && obj.week >= 1 && obj.week <= 52 &&
      !state.completed
    ) {
      state.activeCampusEvent = { eventId: obj.eventId, year: obj.year, week: obj.week }
    } else {
      state.activeCampusEvent = null
    }
  } else {
    state.activeCampusEvent = null
  }

  const tr = rawTracker && typeof rawTracker === 'object' && !Array.isArray(rawTracker)
    ? rawTracker as Record<string, unknown> : null
  const recentIds = Array.isArray(tr?.recentIds)
    ? [...new Set(tr!.recentIds.filter((id): id is string => typeof id === 'string' && eventIdSet.has(id)))].slice(-12)
    : []
  state.eventTracker = {
    lastEventWeek: typeof tr?.lastEventWeek === 'number' && Number.isSafeInteger(tr.lastEventWeek) && tr.lastEventWeek >= 0
      ? tr.lastEventWeek : 0,
    recentIds,
    resolvedCount: typeof tr?.resolvedCount === 'number' && Number.isSafeInteger(tr.resolvedCount) && tr.resolvedCount >= 0
      ? tr.resolvedCount : 0,
  }

  const ms = rawMission && typeof rawMission === 'object' && !Array.isArray(rawMission)
    ? rawMission as Record<string, unknown> : null
  const claimedIds = Array.isArray(ms?.claimedIds)
    ? [...new Set(ms!.claimedIds.filter((id): id is string => typeof id === 'string' && missionMap.has(id)))].sort()
    : []
  state.missionState = {
    yearlyWins: typeof ms?.yearlyWins === 'number' && Number.isSafeInteger(ms.yearlyWins) && ms.yearlyWins >= 0
      ? ms.yearlyWins : 0,
    yearlyExamPassed: ms?.yearlyExamPassed === true,
    claimedIds,
  }
}
