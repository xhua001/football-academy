import { examWeeks } from '../data/calendar'
import {
  campusEventCategoryNames, campusEvents,
  type CampusEventChoice, type CampusEventDefinition,
} from '../data/campusEvents'
import { gainAffection } from './heroineEngine'
import { grantLoot, type ItemDefinition } from './loadout'
import { statCap } from './progressionEngine'
import type { GameState, Rng } from './types'

export { campusEvents, campusEventCategoryNames }
export type { CampusEventDefinition, CampusEventChoice }

const eventMap = new Map(campusEvents.map(e => [e.id, e]))

export const findCampusEvent = (id: string) => eventMap.get(id)

export function careerWeekOf(year: number, week: number) {
  return (year - 1) * 52 + week
}

function deterministicHash(s: GameState) {
  let h = s.year * 197 + s.week * 53 + Math.trunc(s.reputation) * 13 + (Math.trunc(s.funds / 500) % 97) * 7
  for (let i = 0; i < s.schoolName.length; i++) h = (h * 31 + s.schoolName.charCodeAt(i)) % 100003
  return Math.abs(h)
}

/**
 * Deterministic, zero-RNG-consumption weekly campus event trigger.
 * Automatically avoids exam weeks, official match weeks, Week 1 Year 1, and Week 52.
 */
export function maybeTriggerCampusEvent(state: GameState): CampusEventDefinition | null {
  state.activeCampusEvent = null
  state.eventTracker ??= { lastEventWeek: 0, recentIds: [], resolvedCount: 0 }
  if (state.completed || state.week === 52 || examWeeks.includes(state.week) || state.pendingMatch) {
    return null
  }
  const cw = careerWeekOf(state.year, state.week)
  if (cw <= 1) return null
  const since = cw - state.eventTracker.lastEventWeek
  if (since < 2) return null

  const hash = deterministicHash(state)
  if (since < 3 && (hash % 100) >= 58) return null

  const recent = new Set(state.eventTracker.recentIds)
  const fresh = campusEvents.filter(e => !recent.has(e.id))
  const pool = fresh.length ? fresh : campusEvents
  const picked = pool[hash % pool.length]
  state.activeCampusEvent = { eventId: picked.id, year: state.year, week: state.week }
  state.eventTracker.lastEventWeek = cw
  state.eventTracker.recentIds = [...state.eventTracker.recentIds.filter(id => id !== picked.id), picked.id].slice(-12)
  return picked
}

export interface CampusEventResolution {
  event: CampusEventDefinition
  choice: CampusEventChoice
  lootItem: ItemDefinition | null
}

export function resolveCampusEvent(
  state: GameState,
  choiceIndex: number,
  rng: Rng = Math.random,
): CampusEventResolution {
  if (state.completed) throw new Error('已毕业，无法处理校园事件')
  const active = state.activeCampusEvent
  if (!active) throw new Error('当前没有待处理的校园突发事件')
  const event = eventMap.get(active.eventId)
  if (!event || !Number.isInteger(choiceIndex) || !event.choices[choiceIndex]) {
    throw new Error('无效的事件选项')
  }
  const choice = event.choices[choiceIndex]
  const eff = choice.effect
  if (eff.funds && eff.funds < 0 && state.funds < -eff.funds) {
    throw new Error('社团经费不足，请选择其他方案')
  }

  if (eff.funds) state.funds = Math.max(0, state.funds + eff.funds)
  if (eff.trainingPoints) state.trainingPoints = Math.max(0, state.trainingPoints + eff.trainingPoints)
  if (eff.reputation) state.reputation = Math.max(0, state.reputation + eff.reputation)

  if (eff.teamFatigue || eff.teamMorale || eff.teamAcademics) {
    for (const p of state.roster) {
      if (eff.teamFatigue) p.fatigue = Math.max(0, Math.min(100, p.fatigue + eff.teamFatigue))
      if (eff.teamMorale) p.morale = Math.max(0, Math.min(100, p.morale + eff.teamMorale))
      if (eff.teamAcademics) p.academics = Math.max(0, Math.min(100, p.academics + eff.teamAcademics))
    }
  }

  if (eff.captainStat) {
    const captain = state.roster.find(p => p.isProtagonist) ?? state.roster[0]
    if (captain) {
      const cap = statCap(captain)
      captain.stats[eff.captainStat.stat] = Math.min(cap, captain.stats[eff.captainStat.stat] + eff.captainStat.amount)
    }
  }

  if (eff.consumables) {
    for (const [id, count] of Object.entries(eff.consumables)) {
      state.consumables[id] = (state.consumables[id] ?? 0) + count
    }
  }

  if (eff.heroine) {
    gainAffection(state, eff.heroine.id, eff.heroine.affection)
  }

  let lootItem: ItemDefinition | null = null
  if (eff.lootQuality) {
    lootItem = grantLoot(state, eff.lootQuality, rng)
  }

  state.eventTracker ??= { lastEventWeek: careerWeekOf(state.year, state.week), recentIds: [], resolvedCount: 0 }
  state.eventTracker.recentIds = [...state.eventTracker.recentIds.filter(id => id !== event.id), event.id].slice(-12)
  state.eventTracker.resolvedCount++
  state.activeCampusEvent = null

  return { event, choice, lootItem }
}
