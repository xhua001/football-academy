import { formations } from '../data/formations'
import { autoBestLineup, available, validateLineup } from './protagonist'
import { hydrateTactics } from './tacticsEngine'
import type { FormationId, GameState, LineupPreset, MatchRoles } from './types'

export const defaultPresetNames = ['主力冲冠', '全攻强压', '轮换练兵'] as const

export function ensurePresetSlots(state: GameState): Array<LineupPreset | null> {
  if (!Array.isArray(state.lineupPresets) || state.lineupPresets.length !== 3) {
    state.lineupPresets = [
      state.lineupPresets?.[0] ?? null,
      state.lineupPresets?.[1] ?? null,
      state.lineupPresets?.[2] ?? null,
    ]
  }
  return state.lineupPresets
}

export function saveLineupPreset(state: GameState, slot: 0 | 1 | 2, name?: string): LineupPreset {
  if (state.completed) throw new Error('已毕业')
  const slots = ensurePresetSlots(state)
  const label = (name?.trim() || slots[slot]?.name || defaultPresetNames[slot]).slice(0, 12)
  const preset: LineupPreset = {
    slot,
    name: label,
    formation: state.formation,
    lineupIds: state.lineupIds.slice(),
    benchIds: state.benchIds.slice(),
    matchRoles: state.matchRoles ? { ...state.matchRoles } : undefined,
  }
  slots[slot] = preset
  return preset
}

export function applyLineupPreset(state: GameState, slot: 0 | 1 | 2): { formation: FormationId; replacedCount: number } {
  if (state.completed) throw new Error('已毕业')
  const slots = ensurePresetSlots(state)
  const preset = slots[slot]
  if (!preset) throw new Error('该槽位尚未保存预设')
  state.formation = preset.formation

  const availIds = new Set(state.roster.filter(available).map(p => p.id))
  const used = new Set<string>()
  const keptLineup: Array<string | null> = Array.from({ length: 11 }, (_, i) => {
    const id = preset.lineupIds[i]
    if (id && availIds.has(id) && !used.has(id)) {
      used.add(id)
      return id
    }
    return null
  })

  const preferredPool = [
    ...preset.benchIds.filter(id => availIds.has(id) && !used.has(id)),
    ...state.roster.filter(p => availIds.has(p.id) && !used.has(p.id)).map(p => p.id),
  ]

  let replacedCount = 0
  const finalLineup: string[] = []
  for (let i = 0; i < 11; i++) {
    if (keptLineup[i]) {
      finalLineup.push(keptLineup[i]!)
    } else {
      const next = preferredPool.find(id => !used.has(id))
      if (next) {
        used.add(next)
        finalLineup.push(next)
        replacedCount++
      }
    }
  }

  const finalBench: string[] = []
  for (const id of [...preset.benchIds, ...preferredPool]) {
    if (finalBench.length >= 7) break
    if (availIds.has(id) && !used.has(id)) {
      used.add(id)
      finalBench.push(id)
    }
  }

  state.lineupIds = finalLineup
  state.benchIds = finalBench
  if (!validateLineup(state).valid) {
    autoBestLineup(state)
    replacedCount = Math.max(replacedCount, 1)
  }
  hydrateTactics(state, preset.matchRoles ?? state.matchRoles, state.chemistryPairs)
  return { formation: state.formation, replacedCount }
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const strings = (v: unknown): string[] => Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []

export function hydrateLineupPresets(state: GameState, raw: unknown) {
  const slots: Array<LineupPreset | null> = [null, null, null]
  if (Array.isArray(raw)) {
    for (let i = 0; i < 3; i++) {
      const item = raw[i]
      if (!isObj(item)) continue
      const formation = item.formation
      if (typeof formation !== 'string' || !Object.hasOwn(formations, formation)) continue
      const lineupIds = strings(item.lineupIds).slice(0, 11)
      const benchIds = strings(item.benchIds).slice(0, 7)
      const name = typeof item.name === 'string' && item.name.trim() ? item.name.trim().slice(0, 12) : defaultPresetNames[i]
      let matchRoles: MatchRoles | undefined
      if (isObj(item.matchRoles)) {
        const mr: MatchRoles = {}
        if (typeof item.matchRoles.captainId === 'string') mr.captainId = item.matchRoles.captainId
        if (typeof item.matchRoles.penaltyTakerId === 'string') mr.penaltyTakerId = item.matchRoles.penaltyTakerId
        if (typeof item.matchRoles.setPieceTakerId === 'string') mr.setPieceTakerId = item.matchRoles.setPieceTakerId
        matchRoles = mr
      }
      slots[i] = {
        slot: i as 0 | 1 | 2,
        name,
        formation: formation as FormationId,
        lineupIds,
        benchIds,
        ...(matchRoles ? { matchRoles } : {}),
      }
    }
  }
  state.lineupPresets = slots
}
