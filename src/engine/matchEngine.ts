import { difficulties } from '../data/difficulties'
import { seasonRules } from './achievementEngine'
import { defaultCoach, findCoach } from '../data/coaches'
import { consumables } from '../data/consumables'
import { formations } from '../data/formations'
import { statKeys, type AwakeningId } from '../data/players'
import { aceSkillCutIns } from '../data/persona'
import { formMultiplier } from './personaEngine'
import { generateRivalSquad } from '../data/rivals'
import { getCampusBonuses } from './campusEngine'
import { passiveBonuses } from './heroineEngine'
import { loadoutResonance } from './loadout'
import { bestLineupIds, effectiveStats, publicPlayerName, validateLineup } from './protagonist'
import { getActiveCoach } from './managementEngine'
import { coachLevelScale, getCoachProgress } from './draftAndCoachEngine'
import { heroines } from '../data/heroines'
import { evaluateAwakeningMatchBonuses, findAwakening } from './developmentEngine'
import { getUnlockedCheers, heroineCheers } from './cheerAndAlbumEngine'
import { getActiveRivalIntel } from './honorsEngine'
import { homeAtmosphereBonus } from './clubCultureEngine'
import { counterTacticBonus } from '../data/honors'
import type { HeroineId } from '../data/heroines'
import {
  autoAssignMatchRoles, chemistryPairKey, evaluateLineupChemistry, resolveMatchWeather, weatherProfiles,
  type LineupChemistrySummary, type MatchWeather,
} from './tacticsEngine'
import type { CoachProgress, GameState, MatchRoles, MatchTier, Player, Rng, Stat } from './types'

export { settleMatchResult } from './settlement'
export { weatherProfiles }
export type { MatchWeather }

export type Mentality = 'attack' | 'balanced' | 'defend'
export type ShootoutZone = 'left' | 'center' | 'right'
export type ShootoutStyle = 'placed' | 'power'
export const maxSubstitutions = 3

export interface ShootoutKickRecord {
  round: number
  side: 'home' | 'away'
  kickerId: string
  kickerName: string
  zone: ShootoutZone
  keeperZone: ShootoutZone
  style: ShootoutStyle
  scored: boolean
  saved: boolean
  text: string
}

export interface PenaltyShootoutState {
  round: number
  turn: 'home' | 'away'
  homeScore: number
  awayScore: number
  homeOrder: string[]
  awayOrder: string[]
  homeKicks: ShootoutKickRecord[]
  awayKicks: ShootoutKickRecord[]
  suddenDeath: boolean
  finished: boolean
  winner: 'home' | 'away' | null
  lastKick?: ShootoutKickRecord
}

export interface ShootoutPreview {
  turn: 'home' | 'away'
  kicker: Player
  keeper: Player
  isSpecialist: boolean
  placedRate: number
  powerRate: number
  saveMatchRate: number
  saveMissRate: number
}

export interface CreateMatchOptions {
  enableHalftimePause?: boolean
  enableInteractiveShootout?: boolean
  weather?: MatchWeather
}

export interface MatchStats {
  homePossessionTicks: number
  awayPossessionTicks: number
  homeShots: number
  awayShots: number
  homeShotsOnTarget: number
  awayShotsOnTarget: number
  homeTackles: number
  awayTackles: number
  homeSaves: number
  awaySaves: number
  keyMoments: number
  keyMomentSuccesses: number
}

export interface KeyMomentOptionPreview {
  label: string
  estimatedRate: number
  tier: 'high' | 'medium' | 'low'
  primaryHint: string
  fatigueCost: number
}

const prompts = {
  one_on_one: ['推射远角', '冷静过门将', '暴力抽射'],
  free_kick: ['弧线绕墙', '快发短传', '重炮穿墙'],
  penalty: ['推射死角', '节奏假动作', '大力轰门'],
  keeper_save: ['守住近角', '预判封堵', '飞身出击'],
  corner: ['抢点头球', '战术短角球', '倒钩绝杀'],
} as const

type MomentKind = keyof typeof prompts
interface KeyMoment {
  kind: MomentKind
  playerId: string
  choices: readonly [string, string, string]
}
export interface MatchEvent {
  minute: number
  aceSkill?: { awakeningId: AwakeningId; title: string; quote: string; color: string; playerName: string }
  type: 'true_leader' | 'goal' | 'goal_machine' | 'save' | 'miss' | 'substitution' | 'burst' | 'shootout'
  playerId?: string
  partnerId?: string
  linkName?: string
  side?: 'home' | 'away'
  text: string
}
export interface MatchState {
  matchId: string
  tier: MatchTier
  minute: number
  finished: boolean
  homeGoals: number
  awayGoals: number
  home: Player[]
  away: Player[]
  rawAway: Player[]
  leaderId?: string
  lineupIds: string[]
  benchIds: string[]
  formation: GameState['formation']
  weather: MatchWeather
  matchRoles: MatchRoles
  chemistryPairs: Record<string, number>
  chemistryExpMultiplier: number
  enableInteractiveShootout: boolean
  shootout: PenaltyShootoutState | null
  substitutions: number
  maxSubstitutions: typeof maxSubstitutions
  subbedInIds: string[]
  stats: MatchStats
  savesByPlayer: Record<string, number>
  keySuccessesByPlayer: Record<string, number>
  coachId: string
  coachLevel: CoachProgress['level']
  coachTacticActivated: boolean
  coachTacticUntil: number
  formationReliefIds: string[]
  enableHalftimePause: boolean
  halftimePaused: boolean
  halftimeDone: boolean
  halftimeUsedSupplies: number
  halftimeSuppliedIds: string[]
  mentality: Mentality
  minutes: Record<string, number>
  keeperMinutes: Record<string, number>
  /** Match fatigue deltas, applied to the roster only at settlement. */
  fatigue: Record<string, number>
  spirit: number
  burstUntil: number
  spiritBonus: number
  tacticsBonus: number
  opponentMultiplier: number
  events: MatchEvent[]
  keyMoment: KeyMoment | null
  momentSchedule: Partial<Record<number, MomentKind>>
  guaranteeMinute: number
  checkedIds: string[]
  /** v1.7: scouted counter-mentality for this opponent (null when not scouted). */
  intelCounter?: Mentality | null
  /** v1.7: home fan atmosphere key-moment bonus. */
  fanKeyMomentBonus?: number
  /** v1.8: unlocked heroine sideline cheer skills (once per match). */
  availableCheers?: Array<{ heroineId: HeroineId; enhanced: boolean }>
  cheerUsed?: boolean
  activeCheer?: { heroineId: HeroineId; enhanced: boolean; untilMinute: number } | null
}

const bound = (n: number) => Math.max(0.03, Math.min(0.97, n))
const index = (length: number, rng: Rng) => Math.min(length - 1, Math.floor(rng() * length))

export function calculateEffectiveOpponents(opponents: Player[], onField: Player[]): Player[] {
  const pressure = onField.some(p => p.traits.includes('true_leader'))
  return opponents.map(p => {
    const stats = { ...p.stats }
    if (pressure) {
      for (const key of statKeys) stats[key] = Math.round(stats[key] * 0.9)
    }
    return { ...p, stats, traits: [...p.traits] }
  })
}

function updatePressure(match: MatchState) {
  const starters = match.home.filter(p => match.lineupIds.includes(p.id))
  const leader = starters.find(p => p.traits.includes('true_leader'))
  match.away = calculateEffectiveOpponents(match.rawAway, starters)
  if (leader && !match.leaderId) {
    match.events.push({ minute: match.minute, type: 'true_leader', playerId: leader.id,
      text: '领袖气场笼罩全场，对方全员六项能力降低 10%！' })
  }
  match.leaderId = leader?.id
}

function scheduleMoments(rng: Rng) {
  const schedule: MatchState['momentSchedule'] = {}
  const kinds: MomentKind[] = ['one_on_one', 'free_kick', 'penalty', 'keeper_save']
  const count = 2 + index(3, rng)
  for (let i = 1; i < count; i++) {
    const minute = Math.floor(i * 78 / count) + index(9, rng)
    schedule[minute] = kinds.splice(index(kinds.length, rng), 1)[0]
  }
  schedule[86 + index(5, rng)] = 'corner'
  return schedule
}

export function createMatch(state: GameState, rng: Rng = Math.random,
  options: CreateMatchOptions | boolean = {}): MatchState {
  const fixture = state.pendingMatch
  if (!fixture || state.completed) throw new Error('没有待进行的比赛')
  const validation = validateLineup(state)
  if (!validation.valid) throw new Error(validation.errors.join('，'))
  const bonuses = passiveBonuses(state)
  const ids = [...state.lineupIds, ...state.benchIds]
  const opts: CreateMatchOptions = typeof options === 'boolean' ? { enableHalftimePause: options } : options
  const weather = opts.weather ?? resolveMatchWeather(state.year, state.week, fixture.tier, fixture.rivalId, fixture.round)
  const defaultRoles = autoAssignMatchRoles(state.roster, state.lineupIds)
  const matchRoles: MatchRoles = {
    captainId: state.matchRoles?.captainId && ids.includes(state.matchRoles.captainId)
      ? state.matchRoles.captainId : defaultRoles.captainId,
    penaltyTakerId: state.matchRoles?.penaltyTakerId && ids.includes(state.matchRoles.penaltyTakerId)
      ? state.matchRoles.penaltyTakerId : defaultRoles.penaltyTakerId,
    setPieceTakerId: state.matchRoles?.setPieceTakerId && ids.includes(state.matchRoles.setPieceTakerId)
      ? state.matchRoles.setPieceTakerId : defaultRoles.setPieceTakerId,
  }
  const coachId = getActiveCoach(state).id
  const match: MatchState = {
    matchId: fixture.id, tier: fixture.tier, minute: 0, finished: false, homeGoals: 0, awayGoals: 0,
    home: state.roster.filter(p => ids.includes(p.id)).map(p => ({
      ...p, stats: { ...p.stats }, traits: [...p.traits], loadout: p.loadout?.slice(),
    })),
    rawAway: generateRivalSquad(fixture.rivalId,state.roster), away: [],
    lineupIds: [...state.lineupIds], benchIds: [...state.benchIds], formation: state.formation,
    weather, matchRoles, chemistryPairs: { ...(state.chemistryPairs ?? {}) }, chemistryExpMultiplier: 1,
    enableInteractiveShootout: opts.enableInteractiveShootout ?? false, shootout: null,
    substitutions: 0, mentality: 'balanced', spirit: 0, burstUntil: 0,
    spiritBonus: bonuses.spirit + homeAtmosphereBonus(state).spiritBonus,
    intelCounter: getActiveRivalIntel(state, fixture.rivalId)?.counterMentality ?? null,
    fanKeyMomentBonus: homeAtmosphereBonus(state).keyMomentBonus,
    availableCheers: getUnlockedCheers(state).map(c => ({ heroineId: c.heroineId, enhanced: c.enhanced })),
    cheerUsed: false,
    activeCheer: null,
    maxSubstitutions, subbedInIds: [], formationReliefIds: [],
    coachId, coachLevel: getCoachProgress(state, coachId).level, coachTacticActivated: false, coachTacticUntil: 0,
    enableHalftimePause: opts.enableHalftimePause ?? false,
    halftimePaused: false, halftimeDone: false, halftimeUsedSupplies: 0, halftimeSuppliedIds: [],
    stats: {
      homePossessionTicks: 0, awayPossessionTicks: 0, homeShots: 0, awayShots: 0,
      homeShotsOnTarget: 0, awayShotsOnTarget: 0, homeTackles: 0, awayTackles: 0,
      homeSaves: 0, awaySaves: 0, keyMoments: 0, keyMomentSuccesses: 0,
    },
    savesByPlayer: {}, keySuccessesByPlayer: {},
    minutes: Object.fromEntries(ids.map(id => [id, 0])),
    keeperMinutes: {},
    fatigue: Object.fromEntries(ids.map(id => [id, 0])),
    tacticsBonus: getCampusBonuses(state).tactics + (fixture.tier === 'practice' ? 0 : bonuses.tactics),
    opponentMultiplier: fixture.tier === 'practice' ? difficulties[state.difficulty].opponentMultiplier
      : seasonRules(state.difficulty, state.challengeModifiers).officialOpponentMultiplier,
    events: [], keyMoment: null, momentSchedule: scheduleMoments(rng),
    guaranteeMinute: 76 + index(15, rng), checkedIds: [],
  }
  match.chemistryExpMultiplier = matchChemistry(match).totals.expMultiplier
  updatePressure(match)
  return match
}

export function matchChemistry(match: MatchState): LineupChemistrySummary {
  const bySlot = match.lineupIds.map(id => match.home.find(p => p.id === id))
  return evaluateLineupChemistry(bySlot, match.formation, match.chemistryPairs)
}

function requireLivePlay(match: MatchState) {
  if (match.finished || match.keyMoment || (match.shootout && !match.shootout.finished)) {
    throw new Error('当前无法进行临场指挥')
  }
}

export function setMentality(match: MatchState, mentality: Mentality) {
  requireLivePlay(match)
  match.mentality = mentality
}

export function substitute(match: MatchState, outId: string, inId: string) {
  requireLivePlay(match)
  const slot = match.lineupIds.indexOf(outId)
  const seat = match.benchIds.indexOf(inId)
  if (match.substitutions >= maxSubstitutions || slot < 0 || seat < 0) throw new Error('无法换人')
  match.lineupIds[slot] = inId
  match.benchIds.splice(seat, 1)
  match.substitutions++
  match.subbedInIds.push(inId)
  if (activeTactic(match)?.substituteBonus) player(match, inId).morale = 100
  match.events.push({ minute: match.minute, type: 'substitution', playerId: inId,
    text: player(match, inId).name + ' 换下 ' + player(match, outId).name })
  updatePressure(match)
}

export function activateSpiritBurst(match: MatchState) {
  requireLivePlay(match)
  if (match.spirit < 100 || match.burstUntil > match.minute) throw new Error('燃魂尚未就绪')
  match.spirit = 0
  match.burstUntil = match.minute + 15
  match.events.push({ minute: match.minute, type: 'burst', text: '青春燃魂！全队能力提升 15%，持续 15 分钟。' })
}

export function activateHeroineCheer(match: MatchState, heroineId: HeroineId) {
  requireLivePlay(match)
  if (match.cheerUsed) throw new Error('本场比赛已使用过场边声援')
  const entry = match.availableCheers?.find(c => c.heroineId === heroineId)
  if (!entry) throw new Error('该角色羁绊未达 Lv.3，暂不可发动声援')
  const def = heroineCheers[heroineId]
  const idx = entry.enhanced ? 1 : 0
  match.cheerUsed = true
  match.activeCheer = { heroineId, enhanced: entry.enhanced, untilMinute: Math.min(90, match.minute + 15) }
  if (def.spiritGain?.[idx]) {
    match.spirit = Math.min(100, match.spirit + def.spiritGain[idx])
  }
  if (def.fatigueRelief?.[idx]) {
    for (const id of match.lineupIds) {
      match.fatigue[id] = Math.max(0, (match.fatigue[id] ?? 0) - def.fatigueRelief[idx])
    }
  }
  if (def.moraleGain?.[idx]) {
    for (const id of match.lineupIds) {
      const p = player(match, id)
      p.morale = Math.min(100, p.morale + def.moraleGain[idx])
    }
  }
  match.events.push({
    minute: match.minute,
    type: 'burst',
    text: `${heroines[heroineId].name}发动「${def.name}」：${entry.enhanced ? def.enhancedSummary : def.baseSummary}！`,
  })
}

function cheerBonus(match: MatchState) {
  const active = match.activeCheer
  if (!active || match.minute > active.untilMinute) {
    return { spiritCharge: 0, conversion: 0, keyMoment: 0, possession: 0, suppression: 0 }
  }
  const def = heroineCheers[active.heroineId]
  const idx = active.enhanced ? 1 : 0
  return {
    spiritCharge: def.spiritChargeBonus?.[idx] ?? 0,
    conversion: def.conversionBonus?.[idx] ?? 0,
    keyMoment: def.keyMomentBonus?.[idx] ?? 0,
    possession: def.possessionBonus?.[idx] ?? 0,
    suppression: def.suppressionBonus?.[idx] ?? 0,
  }
}

function player(match: MatchState, id: string) {
  return match.home.find(p => p.id === id)!
}

const matchCoach = (m: MatchState) => findCoach(m.coachId) ?? defaultCoach
function halftimeTactic(m: MatchState) {
  const base = matchCoach(m).halftimeTactic
  const scale = coachLevelScale(m.coachLevel)
  if (scale === 1) return base
  const tactic = { ...base }
  // Only the bonuses scale. Duration, passive coach abilities and caps stay fixed.
  for (const key of ['conversion', 'fatigueReduction', 'passing', 'shooting', 'tempo', 'spiritCharge',
    'defensiveLine', 'saveBonus', 'substituteBonus', 'teamBonus', 'trailingBonus', 'spirit', 'keyMomentBonus'] as const) {
    if (base[key] !== undefined) tactic[key] = base[key] * scale
  }
  return tactic
}
const activeTactic = (m: MatchState) => m.coachTacticActivated && m.minute <= m.coachTacticUntil
  ? halftimeTactic(m) : undefined

function requireHalftime(m: MatchState) {
  requireLivePlay(m)
  if (!m.halftimePaused || m.halftimeDone || m.minute !== 45) throw new Error('仅限中场休息')
}

export function setMatchFormation(m: MatchState, formation: MatchState['formation']) {
  requireHalftime(m)
  if (!Object.hasOwn(formations, formation)) throw new Error('未知阵型')
  if (formation === m.formation) return
  const starters = m.lineupIds.map(id => {
    const p = player(m, id)
    return { ...p, fatigue: Math.min(100, p.fatigue + m.fatigue[id]) }
  })
  const ids = bestLineupIds(starters, formation)
  if (matchCoach(m).flexibleFormation) {
    // Protect players displaced by the new formation, not later out-of-position substitutes.
    m.formationReliefIds = ids.filter((id, i) => player(m, id).position !== formations[formation].slots[i].position)
  }
  m.formation = formation
  m.lineupIds = ids
}

export function activateCoachHalftimeTactic(m: MatchState) {
  requireHalftime(m)
  const tactic = halftimeTactic(m)
  if (m.coachTacticActivated || tactic.id === 'none') throw new Error('没有可用的中场指令')
  m.coachTacticActivated = true
  m.coachTacticUntil = m.minute + (tactic.duration ?? 45)
  m.spirit = Math.min(100, m.spirit + (tactic.spirit ?? 0))
  if (tactic.substituteBonus) {
    for (const id of m.subbedInIds) player(m, id).morale = 100
  }
}

// Only these two stat foods have an alternate, match-only recovery effect.
const foodRecovery = new Map([['noodles', 12], ['electrolyte', 16]])

export function applyHalftimeSupply(state: GameState, m: MatchState, itemId: string, playerId: string) {
  requireHalftime(m)
  if (state.completed || state.pendingMatch?.id !== m.matchId ||
      (!m.lineupIds.includes(playerId) && !m.benchIds.includes(playerId))) throw new Error('比赛或球员不可用')
  if (m.halftimeUsedSupplies >= 3 || m.halftimeSuppliedIds.includes(playerId)) throw new Error('已达中场补给上限')
  const effect = consumables.find(c => c.id === itemId)?.effect
  if (!effect || effect.kind === 'feast' || effect.kind === 'trait' || !(state.consumables[itemId] >= 1))
    throw new Error('无可用补给')
  const recovery = effect.kind === 'stat' ? foodRecovery.get(itemId) ?? 0 :
    effect.stat === 'fatigue' ? -effect.amount : 0
  const morale = effect.kind === 'status' && effect.stat === 'morale' ? effect.amount : 0
  if (!recovery && !morale) throw new Error('仅可补充体能或士气')
  const p = player(m, playerId)
  const factor = 1 + (matchCoach(m).supplyBonus ?? 0)
  const after = Math.max(0, m.fatigue[playerId] - Math.round(recovery * factor))
  const afterMorale = Math.min(100, p.morale + Math.round(morale * factor))
  if (after === m.fatigue[playerId] && afterMorale === p.morale) throw new Error('状态无需恢复')
  state.consumables[itemId]--
  m.fatigue[playerId] = after
  p.morale = afterMorale
  m.halftimeSuppliedIds.push(playerId)
  m.halftimeUsedSupplies++
}

export function resumeFromHalftime(m: MatchState) {
  requireHalftime(m)
  m.halftimePaused = false
  m.halftimeDone = true
}

/** Evaluate against the current slot after substitutions. Keep raw roster stats intact. */
export function effectiveLineup(match: MatchState): Player[] {
  const formation = formations[match.formation]
  const coach = matchCoach(match)
  const tactic = activeTactic(match)
  const rally = match.homeGoals < match.awayGoals ? tactic?.trailingBonus : tactic?.teamBonus
  const teamBonus = (match.tier === 'practice' ? 0 : coach.officialBonus ?? 0) + (rally ?? 0)
  const burst = match.burstUntil > 0 && match.minute <= match.burstUntil ? 1.15 : 1
  return match.lineupIds.map((id, i) => {
    const p = player(match, id)
    const fatigue = Math.min(100, p.fatigue + match.fatigue[id])
    const position = formation.slots[i].position
    const stats = effectiveStats({ ...p, fatigue }, match.formationReliefIds.includes(id) ? p.position : position)
    const defensive = position === 'DF' || position === 'GK'
    const lineBonus = defensive ? (tactic?.defensiveLine ?? 0) +
      (match.mentality === 'defend' ? coach.counterDefense ?? 0 : 0) : 0
    const subBonus = match.subbedInIds.includes(id) ? tactic?.substituteBonus ?? 0 : 0
    const form = formMultiplier(p.form)
    for (const key of statKeys) {
      const tactics = key === 'passing' || key === 'shooting' ? match.tacticsBonus : 0
      const skill = key === 'passing' || key === 'shooting' ? tactic?.[key] ?? 0 : 0
      const base = Math.round(stats[key] * form)
      stats[key] = Math.round(base * (1 + (formation.bonuses[key] ?? 0) + tactics) *
        (1 + teamBonus + lineBonus + subBonus + skill) * burst)
    }
    return { ...p, position, fatigue, stats }
  })
}

function average(team: Player[], attr: Stat) {
  return team.reduce((sum, p) => sum + p.stats[attr], 0) / team.length
}

function keeper(team: Player[]) {
  return team.find(p => p.position === 'GK') ?? team[0]
}

function shooter(team: Player[], rng: Rng) {
  const attackers = team.filter(p => p.position === 'FW' || p.position === 'MF')
  return attackers[index(attackers.length, rng)]
}

function recordShot(m: MatchState, side: 'home' | 'away', outcome: 'goal' | 'save' | 'miss') {
  m.stats[`${side}Shots`]++
  if (outcome === 'miss') return
  m.stats[`${side}ShotsOnTarget`]++
  if (outcome === 'goal') {
    if (side === 'home') m.homeGoals++
    else m.awayGoals++
  } else if (side === 'home') m.stats.awaySaves++
  else {
    m.stats.homeSaves++
    const id = m.lineupIds[0] // Slot zero is the keeper, even after substitution.
    m.savesByPlayer[id] = (m.savesByPlayer[id] ?? 0) + 1
  }
}

function aceSkill(p: Player): MatchEvent['aceSkill'] {
  if (!p.awakening) return
  return {
    awakeningId: p.awakening, ...aceSkillCutIns[p.awakening],
    playerName: publicPlayerName(p),
  }
}

function goal(
  match: MatchState,
  scorer: Player,
  side: 'home' | 'away',
  guaranteed = false,
  partner?: Player,
  linkName?: string,
) {
  recordShot(match, side, 'goal')
  const reviewed = guaranteed && !match.lineupIds.includes(scorer.id)
  const text = reviewed
    ? '回看确认，' + scorer.name + ' 的进球有效！'
    : partner && linkName
      ? `连携配合（${linkName}）！${partner.name} 妙传 ${scorer.name} 破门！`
      : scorer.name + ' 破门！'
  match.events.push({
    minute: match.minute,
    type: guaranteed ? 'goal_machine' : 'goal',
    ...(side === 'home' && scorer.awakening && { aceSkill: aceSkill(scorer) }),
    playerId: scorer.id,
    partnerId: partner?.id,
    linkName,
    side,
    text,
  })
}

function findComboPartner(match: MatchState, home: Player[], scorer: Player, chem: LineupChemistrySummary) {
  const candidates = home.filter(p => p.id !== scorer.id && p.position !== 'GK')
  if (!candidates.length) return null
  // Prefer highest pair familiarity partner, else a teammate sharing an active structural link.
  let bestPartner: Player | undefined
  let bestScore = -1
  let bestLinkName = ''
  for (const cand of candidates) {
    const pairCount = match.chemistryPairs[chemistryPairKey(scorer.id, cand.id)] ?? 0
    const sharedLink = chem.activeLinks.find(l => l.playerIds.includes(scorer.id) && l.playerIds.includes(cand.id))
    const score = pairCount * 10 + (sharedLink ? 5 : 0) + (cand.position === 'MF' ? 2 : 1)
    if (score > bestScore && (pairCount >= 3 || sharedLink || chem.activeLinks.length > 0)) {
      bestScore = score
      bestPartner = cand
      bestLinkName = sharedLink?.def.name ?? (pairCount >= 15 ? '黄金搭档' : pairCount >= 8 ? '心有灵犀' : pairCount >= 3 ? '默契搭档' : chem.activeLinks[0]?.def.name ?? '战术连携')
    }
  }
  return bestPartner ? { partner: bestPartner, linkName: bestLinkName } : null
}

/** Transient field action for live playback. Goals and decisions stay in the event log. */
export interface FieldPlay {
  type: 'pass' | 'tackle' | 'shot'
  side: 'home' | 'away'
  playerId?: string
}

function intelActive(match: MatchState) {
  return !!match.intelCounter && match.mentality === match.intelCounter
}

function playMinute(match: MatchState, home: Player[], rng: Rng): FieldPlay | undefined {
  const away = match.away.slice(0, 11)
  const scale = match.opponentMultiplier
  const mentality = { attack: 1, balanced: 0, defend: -1 }[match.mentality]
  const tactic = activeTactic(match)
  const chemSummary = matchChemistry(match)
  const chem = chemSummary.totals
  const weatherCfg = weatherProfiles[match.weather]
  const aw = evaluateAwakeningMatchBonuses(home)
  const cb = cheerBonus(match)
  const intel = intelActive(match)
  const intelPossession = intel ? counterTacticBonus.possession : 0
  const intelConversion = intel ? counterTacticBonus.conversion : 0
  const intelSuppression = intel ? counterTacticBonus.suppression : 0
  const possession = bound(0.5 + (average(home, 'passing') - average(away, 'passing') * scale) / 180 +
    (matchCoach(match).possessionBonus ?? 0) + chem.possessionBonus + aw.possession + intelPossession + cb.possession)
  const attacking = rng() < possession
  if (attacking) match.stats.homePossessionTicks++
  else match.stats.awayPossessionTicks++
  const tackle = !attacking && rng() < bound(average(home, 'defense') / 180 + chem.tackleBonus + weatherCfg.tackleBonus + aw.tackle)
  if ((attacking || tackle) && match.minute > match.burstUntil) {
    match.spirit = Math.min(100, match.spirit + (attacking ? 3 : 5) * (1 + match.spiritBonus) *
      (1 + (tactic?.spiritCharge ?? 0) + chem.spiritChargeBonus + weatherCfg.spiritChargeBonus + cb.spiritCharge))
  }
  const side = attacking ? 'home' : 'away'
  if (tackle) {
    match.stats.homeTackles++
    return {type: 'tackle', side: 'home'}
  }
  // Partition existing rolls for extra detail without changing the V1 RNG stream.
  const buildUp = rng()
  const shotRate = 0.17 + mentality * 0.045 + (tactic?.tempo ?? 0) + (attacking ? chem.shotRateBonus + aw.shotRate : 0)
  if (buildUp >= shotRate) {
    if (attacking && buildUp >= 1 - (1 - shotRate) * bound(average(away, 'defense') * scale / 180)) {
      match.stats.awayTackles++
      return {type: 'tackle', side: 'away'}
    }
    return {type: 'pass', side}
  }
  const striker = shooter(attacking ? home : away, rng)
  const defense = attacking ? away : home
  const attackPower = striker.stats.shooting * 0.75 + striker.stats.speed * 0.25
  const resistance = average(defense, 'defense') * 0.5 + keeper(defense).stats.gk * 0.5
  const advantage = attacking ? attackPower - resistance * scale : attackPower * scale - resistance
  const conversion = bound(0.18 + advantage / 220 + (attacking
    ? (tactic?.conversion ?? 0) + chem.conversionBonus + weatherCfg.conversionBonus + aw.conversion + intelConversion + cb.conversion
    : -chem.opponentSuppression + weatherCfg.conversionBonus - aw.suppression - intelSuppression - cb.suppression))
  const roll = rng()
  if (roll < conversion) {
    const combo = attacking && chem.comboGoalChance > 0 && (roll / Math.max(0.01, conversion)) < chem.comboGoalChance
      ? findComboPartner(match, home, striker, chemSummary) : null
    goal(match, striker, side, false, combo?.partner, combo?.linkName)
  } else {
    recordShot(match, side, roll < conversion + (1 - conversion) * .5 ? 'save' : 'miss')
    return {type: 'shot', side, playerId: striker.id}
  }
}

function checkGoalMachine(match: MatchState, rng: Rng) {
  if (match.minute < match.guaranteeMinute) return
  // Count all qualified appearances, including substitutions. Late entries are
  // checked on their fifteenth minute. A failed roll is final for this match.
  for (const p of match.home) {
    if (!p.traits.includes('goal_machine') || match.minutes[p.id] < 15 || match.checkedIds.includes(p.id)) continue
    match.checkedIds.push(p.id)
    const scored = match.events.some(e => e.side === 'home' && e.playerId === p.id && e.type === 'goal')
    if (!scored && rng() < 0.99) goal(match, p, 'home', true)
  }
}

const shootoutZones: readonly ShootoutZone[] = ['left', 'center', 'right']
const zoneNames: Record<ShootoutZone, string> = { left: '左路', center: '中路', right: '右路' }

function buildShootoutOrder(onField: Player[], roles?: MatchRoles): string[] {
  const gk = onField[0]
  const outfield = onField.slice(1)
  const ordered: string[] = []
  const pushIfValid = (id?: string) => {
    if (id && !ordered.includes(id) && outfield.some(p => p.id === id)) ordered.push(id)
  }
  pushIfValid(roles?.penaltyTakerId)
  pushIfValid(roles?.setPieceTakerId)
  const rest = outfield
    .filter(p => !ordered.includes(p.id))
    .sort((a, b) => (b.stats.shooting * 0.8 + b.morale * 0.2) - (a.stats.shooting * 0.8 + a.morale * 0.2))
  for (const p of rest) ordered.push(p.id)
  if (gk) ordered.push(gk.id)
  return ordered
}

function createShootout(match: MatchState): PenaltyShootoutState {
  const homeField = effectiveLineup(match)
  const awayField = match.away.slice(0, 11)
  return {
    round: 1,
    turn: 'home',
    homeScore: 0,
    awayScore: 0,
    homeOrder: buildShootoutOrder(homeField, match.matchRoles),
    awayOrder: buildShootoutOrder(awayField),
    homeKicks: [],
    awayKicks: [],
    suddenDeath: false,
    finished: false,
    winner: null,
  }
}

function finalizeShootout(match: MatchState, winner: 'home' | 'away') {
  const so = match.shootout!
  so.winner = winner
  so.finished = true
  // Preserve V1 score & technical stats invariant by recording the single deciding tiebreak point.
  recordShot(match, winner, 'goal')
  match.events.push({
    minute: 90,
    type: 'shootout',
    side: winner,
    text: `点球大战 ${so.homeScore} ∶ ${so.awayScore} ${winner === 'home' ? '胜出！' : '惜败。'}`,
  })
  match.finished = true
}

function currentShootoutPair(match: MatchState) {
  const so = match.shootout
  if (!so || so.finished) return null
  const homeField = effectiveLineup(match)
  const awayField = match.away.slice(0, 11)
  if (so.turn === 'home') {
    const kickerId = so.homeOrder[so.homeKicks.length % so.homeOrder.length]
    const kicker = homeField.find(p => p.id === kickerId) ?? homeField[homeField.length - 1]
    const oppGk = keeper(awayField)
    return { turn: 'home' as const, kicker, keeper: oppGk }
  }
  const kickerId = so.awayOrder[so.awayKicks.length % so.awayOrder.length]
  const kicker = awayField.find(p => p.id === kickerId) ?? awayField[awayField.length - 1]
  const homeGk = keeper(homeField)
  return { turn: 'away' as const, kicker, keeper: homeGk }
}

function shootoutRates(match: MatchState, kicker: Player, gk: Player, side: 'home' | 'away') {
  const scale = match.opponentMultiplier
  const weatherBonus = weatherProfiles[match.weather].keyMomentBonus
  const isSpecialist = side === 'home' && kicker.id === match.matchRoles.penaltyTakerId
  if (side === 'home') {
    const spec = isSpecialist ? 0.06 : 0
    const placedBase = 0.80 + (kicker.stats.shooting - gk.stats.gk * scale) / 220 + spec + weatherBonus
    const powerBase = 0.74 + (kicker.stats.shooting * 0.7 + kicker.stats.stamina * 0.3 - gk.stats.gk * scale) / 200 + spec + weatherBonus
    return {
      isSpecialist,
      placedMatch: bound(placedBase - 0.34),
      placedOpen: bound(placedBase + 0.14),
      powerMatch: bound(powerBase - 0.16),
      powerOpen: bound(powerBase + 0.08),
      saveMatch: 0,
      saveMiss: 0,
    }
  }
  const gkTrait = gk.traits.includes('safe_hands') ? 0.05 : 0
  const baseSave = 0.16 + (gk.stats.gk - kicker.stats.shooting * scale) / 220 + gkTrait + weatherBonus
  return {
    isSpecialist: false,
    placedMatch: 0,
    placedOpen: 0,
    powerMatch: 0,
    powerOpen: 0,
    saveMatch: bound(baseSave + 0.42),
    saveMiss: bound(baseSave),
  }
}

export function previewShootoutKick(match: MatchState): ShootoutPreview | null {
  const pair = currentShootoutPair(match)
  if (!pair) return null
  const r = shootoutRates(match, pair.kicker, pair.keeper, pair.turn)
  return {
    turn: pair.turn,
    kicker: pair.kicker,
    keeper: pair.keeper,
    isSpecialist: r.isSpecialist,
    placedRate: bound(r.placedMatch / 3 + (r.placedOpen * 2) / 3),
    powerRate: bound(r.powerMatch / 3 + (r.powerOpen * 2) / 3),
    saveMatchRate: r.saveMatch,
    saveMissRate: r.saveMiss,
  }
}

function checkShootoutWinner(so: PenaltyShootoutState): 'home' | 'away' | null {
  if (!so.suddenDeath) {
    const homeRem = Math.max(0, 5 - so.homeKicks.length)
    const awayRem = Math.max(0, 5 - so.awayKicks.length)
    if (so.homeScore > so.awayScore + awayRem) return 'home'
    if (so.awayScore > so.homeScore + homeRem) return 'away'
    if (homeRem === 0 && awayRem === 0) {
      if (so.homeScore !== so.awayScore) return so.homeScore > so.awayScore ? 'home' : 'away'
      so.suddenDeath = true
    }
    return null
  }
  if (so.homeKicks.length === so.awayKicks.length && so.homeScore !== so.awayScore) {
    return so.homeScore > so.awayScore ? 'home' : 'away'
  }
  return null
}

export function resolveShootoutKick(
  match: MatchState,
  input: { zone: ShootoutZone; style?: ShootoutStyle },
  rng: Rng = Math.random,
): ShootoutKickRecord {
  const so = match.shootout
  const pair = currentShootoutPair(match)
  if (!so || !pair) throw new Error('当前未在进行点球大战')
  const r = shootoutRates(match, pair.kicker, pair.keeper, pair.turn)
  let record: ShootoutKickRecord

  if (pair.turn === 'home') {
    const style: ShootoutStyle = input.style ?? 'placed'
    const zone = input.zone
    const keeperZone = shootoutZones[index(3, rng)]
    const guessed = zone === keeperZone
    const scoreRate = style === 'placed'
      ? (guessed ? r.placedMatch : r.placedOpen)
      : (guessed ? r.powerMatch : r.powerOpen)
    const scored = rng() < scoreRate
    const saved = !scored && (guessed || style === 'placed')
    record = {
      round: so.round,
      side: 'home',
      kickerId: pair.kicker.id,
      kickerName: pair.kicker.name,
      zone,
      keeperZone,
      style,
      scored,
      saved,
      text: scored
        ? `${pair.kicker.name} ${style === 'power' ? '爆射' : '推射'}${zoneNames[zone]}命中！`
        : saved
          ? `${pair.kicker.name} 罚向${zoneNames[zone]}，被对方门将神勇扑出！`
          : `${pair.kicker.name} 爆射${zoneNames[zone]}击中横梁弹出！`,
    }
    so.homeKicks.push(record)
    if (scored) so.homeScore++
    so.turn = 'away'
  } else {
    const keeperZone = input.zone
    const zone = shootoutZones[index(3, rng)]
    const style: ShootoutStyle = rng() < 0.65 ? 'placed' : 'power'
    const guessed = zone === keeperZone
    const saveRate = guessed ? r.saveMatch : r.saveMiss
    // Use complementary uniform roll for away outcome so constant test RNGs never stall in ties.
    const awayRoll = 1 - rng()
    const scored = awayRoll < (1 - saveRate)
    const saved = !scored && guessed
    record = {
      round: so.round,
      side: 'away',
      kickerId: pair.kicker.id,
      kickerName: pair.kicker.name,
      zone,
      keeperZone,
      style,
      scored,
      saved,
      text: scored
        ? `客队 ${pair.kicker.name} 罚向${zoneNames[zone]}得手。`
        : saved
          ? `${pair.keeper.name} 准确预判${zoneNames[keeperZone]}，飞身扑出点球！`
          : `客队 ${pair.kicker.name} 罚向${zoneNames[zone]}偏出立柱！`,
    }
    so.awayKicks.push(record)
    if (scored) so.awayScore++
    so.turn = 'home'
    so.round++
  }

  so.lastKick = record
  const winner = checkShootoutWinner(so)
  if (winner) finalizeShootout(match, winner)
  return record
}

export function finishShootoutAuto(match: MatchState, rng: Rng = Math.random) {
  const so = match.shootout
  if (!so || so.finished) return
  while (!so.finished) {
    if (so.round > 10 && so.homeKicks.length === so.awayKicks.length) {
      // Deterministic sudden-death breaker for constant/degenerate RNG streams.
      const homePower = effectiveLineup(match).reduce((n, p) => n + p.stats.shooting, 0)
      const awayPower = match.away.slice(0, 11).reduce((n, p) => n + p.stats.shooting, 0) * match.opponentMultiplier
      const winner: 'home' | 'away' = rng() < (homePower >= awayPower ? 0.55 : 0.45) ? 'home' : 'away'
      if (winner === 'home') so.homeScore++
      else so.awayScore++
      finalizeShootout(match, winner)
      return
    }
    const zone = shootoutZones[index(3, rng)]
    resolveShootoutKick(match, { zone, style: 'placed' }, rng)
  }
}

function finishIfDue(match: MatchState, rng: Rng) {
  if (match.minute === 45 && !match.keyMoment && !match.halftimeDone) {
    match.halftimePaused = match.enableHalftimePause
    match.halftimeDone = !match.halftimePaused
  }
  if (match.minute < 90 || match.keyMoment) return
  if (match.homeGoals === match.awayGoals && match.tier !== 'practice' && match.tier !== 'school_league') {
    if (!match.shootout) match.shootout = createShootout(match)
    if (match.enableInteractiveShootout && !match.shootout.finished) return
    if (!match.shootout.finished) finishShootoutAuto(match, rng)
    return
  }
  match.finished = true
}

export function tickMatch(match: MatchState, rng: Rng = Math.random) {
  if (match.finished || match.keyMoment || match.halftimePaused || (match.shootout && !match.shootout.finished)) return
  match.minute++
  const home = effectiveLineup(match)
  const keeperId = match.lineupIds[0]
  match.keeperMinutes[keeperId] = (match.keeperMinutes[keeperId] ?? 0) + 1
  const weatherCfg = weatherProfiles[match.weather]
  const fatigueRate = (1 - (matchCoach(match).fatigueReduction ?? 0)) *
    (1 - (activeTactic(match)?.fatigueReduction ?? 0)) * weatherCfg.fatigueMultiplier
  for (const p of home) {
    match.minutes[p.id]++
    const interval = 3 + Math.floor(p.stats.stamina / 30)
    const gearSave = loadoutResonance(p).gearSet?.staminaSaveRate ?? 0
    const lung = findAwakening(p.awakening)?.matchBonus.fatigueReduction ?? 0
    if (match.minutes[p.id] % interval === 0) match.fatigue[p.id] += fatigueRate * (1 - gearSave) * (1 - lung)
  }
  checkGoalMachine(match, rng)
  const kind = match.momentSchedule[match.minute]
  let play: FieldPlay | undefined
  if (kind) {
    if (kind === 'keeper_save') match.stats.awayPossessionTicks++
    else match.stats.homePossessionTicks++
    let actor: Player | undefined
    if (kind === 'keeper_save') actor = keeper(home)
    else if (kind === 'penalty' && match.matchRoles.penaltyTakerId) {
      actor = home.find(p => p.id === match.matchRoles.penaltyTakerId)
    } else if ((kind === 'free_kick' || kind === 'corner') && match.matchRoles.setPieceTakerId) {
      actor = home.find(p => p.id === match.matchRoles.setPieceTakerId)
    }
    actor ??= shooter(home, rng)
    match.keyMoment = { kind, playerId: actor.id, choices: prompts[kind] }
  } else {
    play = playMinute(match, home, rng)
  }
  finishIfDue(match, rng)
  return play
}

/** No RNG or mutation. Resolution consumes exactly the displayed option. */
export function previewKeyMoment(match: MatchState): KeyMomentOptionPreview[] {
  const moment = match.keyMoment
  if (!moment) return []
  const actor = effectiveLineup(match).find(p => p.id === moment.playerId)!
  const saving = moment.kind === 'keeper_save'
  const { speed, defense, passing, stamina, gk, shooting } = actor.stats
  const primary = saving ? gk : shooting
  const technical = (speed + (saving ? defense : passing)) / 2
  const powers = [primary, technical * 1.5 - 25, primary + stamina * .3]
  const isPenaltySpec = moment.kind === 'penalty' && moment.playerId === match.matchRoles.penaltyTakerId
  const isSetPieceSpec = (moment.kind === 'free_kick' || moment.kind === 'corner') && moment.playerId === match.matchRoles.setPieceTakerId
  const specialistBonus = isPenaltySpec || isSetPieceSpec ? 0.06 : 0
  const specTag = isPenaltySpec ? ' · 点球专精+6%' : isSetPieceSpec ? ' · 定位球专精+6%' : ''
  const primaryHint = (saving ? '守门 ' : '射门 ') + primary + specTag
  const hints = [primaryHint, '速度 ' + speed + (saving ? ' / 防守 ' + defense : ' / 传控 ' + passing) + specTag,
    primaryHint + ' / 体能 ' + stamina]
  const opposition = saving ? average(match.away.slice(0, 11), 'shooting') : keeper(match.away).stats.gk
  const base = saving ? .6 : moment.kind === 'penalty' ? .72 : .43
  const tactic = activeTactic(match)
  const tacticBonus = (tactic?.keyMomentBonus ?? 0) + (saving ? tactic?.saveBonus ?? 0 : tactic?.conversion ?? 0)
  const captainOnField = !!match.matchRoles.captainId && match.lineupIds.includes(match.matchRoles.captainId)
  const rawMorale = (actor.morale - 50) / 500
  const adjustedMorale = rawMorale < 0 && captainOnField ? rawMorale * 0.5 : rawMorale
  const moraleBonus = adjustedMorale + Math.max(0, adjustedMorale) * (matchCoach(match).moraleAmplifier ?? 0) +
    (captainOnField ? 0.02 : 0)
  const weatherCfg = weatherProfiles[match.weather]
  const weatherBonus = weatherCfg.keyMomentBonus +
    ((moment.kind === 'free_kick' || moment.kind === 'corner') ? weatherCfg.setPieceBonus : 0)
  const chem = matchChemistry(match).totals
  const chemBonus = chem.keyMomentBonus + (saving ? 0 : chem.attackingKeyBonus) +
    evaluateAwakeningMatchBonuses(effectiveLineup(match)).keyMoment + (match.fanKeyMomentBonus ?? 0) + cheerBonus(match).keyMoment
  return moment.choices.map((label, i) => {
    const estimatedRate = bound(base + (powers[i] - opposition * match.opponentMultiplier) / 165 +
      moraleBonus + tacticBonus + specialistBonus + weatherBonus + chemBonus + (match.coachLevel >= 5 ? 0.02 : 0))
    return { label, estimatedRate, primaryHint: hints[i], fatigueCost: i === 2 ? 8 : 0,
      tier: estimatedRate >= .7 ? 'high' : estimatedRate >= .45 ? 'medium' : 'low' }
  })
}

export function resolveKeyMoment(match: MatchState, choice: number, rng: Rng = Math.random) {
  const moment = match.keyMoment
  if (!moment || !Number.isInteger(choice) || choice < 0 || choice > 2) throw new Error('无效的关键回合选择')
  const option = previewKeyMoment(match)[choice]
  const actor = player(match, moment.playerId)
  const saving = moment.kind === 'keeper_save'
  match.fatigue[actor.id] += option.fatigueCost
  const success = rng() < option.estimatedRate
  match.stats.keyMoments++
  if (success) {
    match.stats.keyMomentSuccesses++
    match.keySuccessesByPlayer[actor.id] = (match.keySuccessesByPlayer[actor.id] ?? 0) + 1
  }
  if (saving && !success) goal(match, shooter(match.away.slice(0, 11), rng), 'away')
  else if (!saving && success) goal(match, actor, 'home')
  else {
    recordShot(match, saving ? 'away' : 'home', saving ? 'save' : 'miss')
    match.events.push({ minute: match.minute, type: saving ? 'save' : 'miss',
      ...(saving && actor.awakening && { aceSkill: aceSkill(actor) }),
      playerId: actor.id, text: saving ? '化险为夷！' : '皮球擦柱而出！' })
  }
  match.keyMoment = null
  finishIfDue(match, rng)
}

export function computeMatchMvp(match: MatchState) {
  const candidates = match.home.filter(p => match.minutes[p.id] > 0)
  if (!candidates.length) throw new Error('暂无出场球员')
  // A goal earns 3, a save 2, a successful key moment 1, and a full appearance 1.
  const ratings = candidates.map(({ id }) => {
    const goals = match.events.filter(e => e.side === 'home' && e.playerId === id &&
      (e.type === 'goal' || e.type === 'goal_machine')).length
    const saves = match.savesByPlayer[id] ?? 0
    const score = goals * 3 + saves * 2 + (match.keySuccessesByPlayer[id] ?? 0) + match.minutes[id] / 90
    return { playerId: id, score, goals, saves }
  })
  return ratings.reduce((best, next) => next.score > best.score ? next : best)
}

export function simulateMatch(state: GameState, rng: Rng = Math.random) {
  const match = createMatch(state, rng)
  while (!match.finished) {
    tickMatch(match, rng)
    if (match.keyMoment) resolveKeyMoment(match, 0, rng)
    if (match.shootout && !match.shootout.finished) finishShootoutAuto(match, rng)
  }
  return match
}
