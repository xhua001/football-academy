import { formations } from '../data/formations'
import {
  chemistryPairKey, pairChemistryTier, tacticalLinks, weatherProfiles,
  type ChemistryTier, type MatchWeather, type TacticalLinkDefinition,
} from '../data/tactics'
import { equippedPlayer } from './loadout'
import type { FormationId, GameState, Grade, MatchRoles, MatchTier, Player, Position } from './types'

export { weatherProfiles, tacticalLinks, chemistryPairKey, pairChemistryTier }
export type { MatchWeather, ChemistryTier, TacticalLinkDefinition }

const isHighQuality = (p: Player) => p.quality === 'SR' || p.quality === 'SSR'
const fitsSlot = (p: Player, pos: Position) => !!p.allPositionMastery || p.position === pos || p.secondaryPosition === pos

export function resolveMatchWeather(
  year: Grade,
  week: number,
  tier: MatchTier,
  rivalId: string,
  round = 1,
): MatchWeather {
  if (tier === 'world_cup' || (tier === 'national_cup' && round >= 3) || (tier === 'city_cup' && round >= 3)) {
    return 'night'
  }
  if ((tier === 'practice' && week === 1) || (tier === 'school_league' && week === 6)) {
    return 'sunny'
  }
  let hash = year * 131 + week * 37 + round * 17
  for (let i = 0; i < rivalId.length; i++) hash = (hash * 31 + rivalId.charCodeAt(i)) % 10007
  const roll = Math.abs(hash) % 100
  if (week <= 14) {
    // Autumn: crisp sunny dominant with occasional rain/breeze
    return roll < 60 ? 'sunny' : roll < 80 ? 'rainy' : 'windy'
  }
  if (week <= 24) {
    // Winter: brisk wind & crisp sunny
    return roll < 45 ? 'windy' : roll < 90 ? 'sunny' : 'rainy'
  }
  if (week <= 38) {
    // Spring rainy season
    return roll < 45 ? 'rainy' : roll < 80 ? 'sunny' : 'windy'
  }
  // Summer: sunny, summer storms, warm evening floodlights
  return roll < 35 ? 'sunny' : roll < 70 ? 'rainy' : roll < 90 ? 'night' : 'windy'
}

export function autoAssignMatchRoles(roster: Player[], lineupIds: string[]): MatchRoles {
  const starters = lineupIds
    .map(id => roster.find(p => p.id === id))
    .filter((p): p is Player => !!p)
  const pool = starters.length ? starters : roster
  if (!pool.length) return {}
  const outfield = pool.filter(p => p.position !== 'GK')
  const kickers = outfield.length ? outfield : pool

  const captain = pool.find(p => p.isProtagonist)
    ?? [...pool].sort((a, b) => {
      const aLead = a.traits.includes('true_leader') ? 1 : 0
      const bLead = b.traits.includes('true_leader') ? 1 : 0
      if (bLead !== aLead) return bLead - aLead
      const aScore = a.morale + equippedPlayer(a).stats.passing + equippedPlayer(a).stats.defense
      const bScore = b.morale + equippedPlayer(b).stats.passing + equippedPlayer(b).stats.defense
      return bScore - aScore
    })[0]

  const penaltyTaker = [...kickers].sort((a, b) => {
    const score = (p: Player) => {
      const s = equippedPlayer(p).stats
      return s.shooting * 0.8 + p.morale * 0.2 + (p.traits.includes('goal_machine') ? 10 : p.traits.includes('finisher') ? 6 : 0)
    }
    return score(b) - score(a)
  })[0]

  const setPieceTaker = [...kickers].sort((a, b) => {
    const score = (p: Player) => {
      const s = equippedPlayer(p).stats
      return s.passing * 0.6 + s.shooting * 0.4 + (p.traits.includes('playmaker') ? 6 : 0)
    }
    return score(b) - score(a)
  })[0]

  return {
    captainId: captain?.id,
    penaltyTakerId: penaltyTaker?.id,
    setPieceTakerId: setPieceTaker?.id,
  }
}

export interface ActiveTacticalLink {
  def: TacticalLinkDefinition
  slotIndices: number[]
  playerIds: string[]
  edges: Array<[number, number]>
}

export interface ActivePairBond {
  aSlot: number
  bSlot: number
  aId: string
  bId: string
  matches: number
  tier: ChemistryTier
}

export interface LineupChemistryTotals {
  possessionBonus: number
  shotRateBonus: number
  conversionBonus: number
  opponentSuppression: number
  tackleBonus: number
  keyMomentBonus: number
  attackingKeyBonus: number
  comboGoalChance: number
  expMultiplier: number
  spiritChargeBonus: number
}

export interface LineupChemistrySummary {
  activeLinks: ActiveTacticalLink[]
  pairBonds: ActivePairBond[]
  strongestPair?: ActivePairBond
  totals: LineupChemistryTotals
}

function chainEdges(slots: number[]): Array<[number, number]> {
  const edges: Array<[number, number]> = []
  for (let i = 0; i + 1 < slots.length; i++) edges.push([slots[i], slots[i + 1]])
  return edges
}

export function evaluateLineupChemistry(
  playersBySlot: Array<Player | undefined>,
  formation: FormationId,
  chemistryPairs: Record<string, number> = {},
): LineupChemistrySummary {
  const slots = formations[formation].slots
  const entries = slots.map((slot, idx) => {
    const p = playersBySlot[idx]
    return { idx, pos: slot.position, player: p, fit: !!p && fitsSlot(p, slot.position) }
  })
  const filled = entries.filter((e): e is { idx: number; pos: Position; player: Player; fit: boolean } => !!e.player)

  const pairMatches = (a: string, b: string) => chemistryPairs[chemistryPairKey(a, b)] ?? 0
  const pairBonds: ActivePairBond[] = []
  for (let i = 0; i < filled.length; i++) {
    for (let j = i + 1; j < filled.length; j++) {
      const m = pairMatches(filled[i].player.id, filled[j].player.id)
      const tier = pairChemistryTier(m)
      if (tier.level > 0) {
        pairBonds.push({
          aSlot: filled[i].idx,
          bSlot: filled[j].idx,
          aId: filled[i].player.id,
          bId: filled[j].player.id,
          matches: m,
          tier,
        })
      }
    }
  }
  pairBonds.sort((a, b) => b.matches - a.matches)
  const strongestPair = pairBonds[0]

  const fitByPos = (pos: Position) => filled.filter(e => e.pos === pos && e.fit)
  const fws = fitByPos('FW')
  const mfs = fitByPos('MF')
  const dfs = fitByPos('DF')
  const gks = fitByPos('GK')
  const allFit = filled.length === 11 && filled.every(e => e.fit)

  const activeLinks: ActiveTacticalLink[] = []
  const linkDef = (id: TacticalLinkDefinition['id']) => tacticalLinks.find(t => t.id === id)!
  const pushLink = (id: TacticalLinkDefinition['id'], chosen: typeof filled, edges?: Array<[number, number]>) => {
    const slotIndices = chosen.map(c => c.idx)
    activeLinks.push({
      def: linkDef(id),
      slotIndices,
      playerIds: chosen.map(c => c.player.id),
      edges: edges ?? chainEdges(slotIndices),
    })
  }

  // 1. twin_strikers
  if (fws.length >= 2) {
    const hasQualityOrTrait = fws.every(e => isHighQuality(e.player)) ||
      fws.some(e => e.player.traits.includes('finisher') || e.player.traits.includes('goal_machine'))
    const hasPairBond = fws.some((a, i) => fws.slice(i + 1).some(b => pairMatches(a.player.id, b.player.id) >= 3))
    if (hasQualityOrTrait || hasPairBond) {
      pushLink('twin_strikers', fws)
    }
  }

  // 2. midfield_triangle
  if (mfs.length >= 3) {
    const avgPass = mfs.reduce((sum, e) => sum + equippedPlayer(e.player).stats.passing, 0) / mfs.length
    const hasCore = avgPass >= 50 || mfs.some(e => isHighQuality(e.player) || e.player.traits.includes('playmaker'))
    if (hasCore) {
      const edges = chainEdges(mfs.map(e => e.idx))
      if (mfs.length >= 3) edges.push([mfs[0].idx, mfs[mfs.length - 1].idx])
      pushLink('midfield_triangle', mfs, edges)
    }
  }

  // 3. iron_wall
  if (gks.length >= 1 && dfs.length >= 3) {
    const gk = gks[0]
    const group = [gk, ...dfs]
    const hasAnchor = group.some(e => isHighQuality(e.player) ||
      e.player.traits.includes('safe_hands') || e.player.traits.includes('stopper'))
    const hasBond = dfs.some(d => pairMatches(gk.player.id, d.player.id) >= 3)
    if (hasAnchor || hasBond) {
      const edges: Array<[number, number]> = dfs.map(d => [gk.idx, d.idx])
      pushLink('iron_wall', group, edges)
    }
  }

  // 4. wing_storm
  if (formation === '4-3-3' || formation === '3-5-2' || formation === '4-2-3-1') {
    const attackers = [...mfs, ...fws]
    if (attackers.length >= 5) {
      const avgSpeed = attackers.reduce((sum, e) => sum + equippedPlayer(e.player).stats.speed, 0) / attackers.length
      if (avgSpeed >= 55 || attackers.some(e => e.player.traits.includes('sprinter'))) {
        const leftWing = [mfs[0], fws[0]].filter(Boolean)
        const rightWing = [mfs[mfs.length - 1], fws[fws.length - 1]].filter(Boolean)
        const edges: Array<[number, number]> = []
        if (leftWing.length === 2) edges.push([leftWing[0].idx, leftWing[1].idx])
        if (rightWing.length === 2 && rightWing[0].idx !== leftWing[0]?.idx) edges.push([rightWing[0].idx, rightWing[1].idx])
        pushLink('wing_storm', attackers, edges)
      }
    }
  }

  // 5. classmates_bond
  const byGrade = new Map<Grade, typeof filled>()
  for (const e of filled) {
    if (!e.fit) continue
    const list = byGrade.get(e.player.grade) ?? []
    list.push(e)
    byGrade.set(e.player.grade, list)
  }
  let bestCohort: typeof filled = []
  for (const list of byGrade.values()) {
    if (list.length > bestCohort.length) bestCohort = list
  }
  if (bestCohort.length >= 5) {
    pushLink('classmates_bond', bestCohort)
  }

  // 6. ace_spine
  const spine = [gks, dfs, mfs, fws].map(group => group.find(e => isHighQuality(e.player)))
  if (spine.every((e): e is typeof filled[number] => !!e)) {
    pushLink('ace_spine', spine, chainEdges(spine.map(e => e.idx)))
  }

  // 7. mentor_legacy
  const seniors = filled.filter(e => e.fit && e.player.grade === 3)
  const freshmen = filled.filter(e => e.fit && e.player.grade === 1)
  if (seniors.length >= 2 && freshmen.length >= 2 && seniors.some(e => e.player.level >= 5 || isHighQuality(e.player))) {
    const group = [...seniors.slice(0, 2), ...freshmen.slice(0, 2)]
    pushLink('mentor_legacy', group, [[seniors[0].idx, freshmen[0].idx], [seniors[1].idx, freshmen[1].idx]])
  }

  // 8. all_star_eleven
  if (allFit && filled.filter(e => isHighQuality(e.player)).length >= 6) {
    const stars = filled.filter(e => isHighQuality(e.player))
    pushLink('all_star_eleven', stars, chainEdges(stars.map(e => e.idx)))
  }

  let possessionBonus = 0
  let shotRateBonus = 0
  let conversionBonus = 0
  let opponentSuppression = 0
  let tackleBonus = 0
  let keyMomentBonus = 0
  let attackingKeyBonus = 0
  let comboGoalChance = 0
  let expBonus = 0
  let spiritChargeBonus = 0

  for (const { def } of activeLinks) {
    const b = def.bonus
    possessionBonus += b.possessionBonus ?? 0
    shotRateBonus += b.shotRateBonus ?? 0
    conversionBonus += b.conversionBonus ?? 0
    opponentSuppression += b.opponentSuppression ?? 0
    tackleBonus += b.tackleBonus ?? 0
    keyMomentBonus += b.keyMomentBonus ?? 0
    attackingKeyBonus += b.attackingKeyBonus ?? 0
    comboGoalChance += b.comboGoalChance ?? 0
    expBonus += b.expBonus ?? 0
    spiritChargeBonus += b.spiritChargeBonus ?? 0
  }

  if (strongestPair) {
    comboGoalChance += strongestPair.tier.comboChance
    conversionBonus += strongestPair.tier.conversionBonus
  }

  return {
    activeLinks,
    pairBonds,
    strongestPair,
    totals: {
      possessionBonus: Math.min(0.10, possessionBonus),
      shotRateBonus: Math.min(0.06, shotRateBonus),
      conversionBonus: Math.min(0.12, conversionBonus),
      opponentSuppression: Math.min(0.08, opponentSuppression),
      tackleBonus: Math.min(0.09, tackleBonus),
      keyMomentBonus: Math.min(0.06, keyMomentBonus),
      attackingKeyBonus: Math.min(0.08, attackingKeyBonus),
      comboGoalChance: Math.min(0.42, comboGoalChance),
      expMultiplier: 1 + Math.min(0.20, expBonus),
      spiritChargeBonus: Math.min(0.20, spiritChargeBonus),
    },
  }
}

export function recordMatchChemistry(state: GameState, playedIds: string[]) {
  const unique = [...new Set(playedIds)].filter(id => state.roster.some(p => p.id === id))
  state.chemistryPairs ??= {}
  for (let i = 0; i < unique.length; i++) {
    for (let j = i + 1; j < unique.length; j++) {
      const key = chemistryPairKey(unique[i], unique[j])
      state.chemistryPairs[key] = Math.min(99, (state.chemistryPairs[key] ?? 0) + 1)
    }
  }
}

export function hydrateTactics(state: GameState, rawRoles: unknown, rawPairs: unknown) {
  const validIds = new Set(state.roster.map(p => p.id))
  const defaults = autoAssignMatchRoles(state.roster, state.lineupIds)
  const rolesData = rawRoles && typeof rawRoles === 'object' && !Array.isArray(rawRoles)
    ? rawRoles as Record<string, unknown> : null
  const pickRole = (value: unknown, fallback?: string) =>
    typeof value === 'string' && validIds.has(value) ? value : fallback
  state.matchRoles = {
    captainId: pickRole(rolesData?.captainId, defaults.captainId),
    penaltyTakerId: pickRole(rolesData?.penaltyTakerId, defaults.penaltyTakerId),
    setPieceTakerId: pickRole(rolesData?.setPieceTakerId, defaults.setPieceTakerId),
  }

  const pairs: Record<string, number> = {}
  if (rawPairs && typeof rawPairs === 'object' && !Array.isArray(rawPairs)) {
    for (const [rawKey, count] of Object.entries(rawPairs as Record<string, unknown>)) {
      if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 1) continue
      const parts = rawKey.split('|')
      if (parts.length !== 2 || parts[0] === parts[1]) continue
      if (!validIds.has(parts[0]) || !validIds.has(parts[1])) continue
      const key = chemistryPairKey(parts[0], parts[1])
      pairs[key] = Math.min(99, Math.max(pairs[key] ?? 0, count))
    }
  }
  state.chemistryPairs = pairs
}
