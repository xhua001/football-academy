import { difficulties } from '../data/difficulties'
import { defaultCoach, findCoach } from '../data/coaches'
import { consumables } from '../data/consumables'
import { formations } from '../data/formations'
import { statKeys } from '../data/players'
import { generateRivalSquad } from '../data/rivals'
import { getCampusBonuses } from './campusEngine'
import { passiveBonuses } from './heroineEngine'
import { bestLineupIds, effectiveStats, validateLineup } from './protagonist'
import { getActiveCoach } from './managementEngine'
import type { GameState, MatchTier, Player, Rng, Stat } from './types'

export { settleMatchResult } from './settlement'

export type Mentality = 'attack' | 'balanced' | 'defend'
export const maxSubstitutions = 3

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
  type: 'true_leader' | 'goal' | 'goal_machine' | 'save' | 'miss' | 'substitution' | 'burst' | 'shootout'
  playerId?: string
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
  substitutions: number
  maxSubstitutions: typeof maxSubstitutions
  subbedInIds: string[]
  stats: MatchStats
  savesByPlayer: Record<string, number>
  keySuccessesByPlayer: Record<string, number>
  coachId: string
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
  options: { enableHalftimePause?: boolean } | boolean = {}): MatchState {
  const fixture = state.pendingMatch
  if (!fixture || state.completed) throw new Error('没有待进行的比赛')
  const validation = validateLineup(state)
  if (!validation.valid) throw new Error(validation.errors.join('，'))
  const bonuses = passiveBonuses(state)
  const ids = [...state.lineupIds, ...state.benchIds]
  const match: MatchState = {
    matchId: fixture.id, tier: fixture.tier, minute: 0, finished: false, homeGoals: 0, awayGoals: 0,
    home: state.roster.filter(p => ids.includes(p.id)).map(p => ({
      ...p, stats: { ...p.stats }, traits: [...p.traits], loadout: p.loadout?.slice(),
    })),
    rawAway: generateRivalSquad(fixture.rivalId,state.roster), away: [],
    lineupIds: [...state.lineupIds], benchIds: [...state.benchIds], formation: state.formation,
    substitutions: 0, mentality: 'balanced', spirit: 0, burstUntil: 0, spiritBonus: bonuses.spirit,
    maxSubstitutions, subbedInIds: [], formationReliefIds: [],
    coachId: getActiveCoach(state).id, coachTacticActivated: false, coachTacticUntil: 0,
    enableHalftimePause: typeof options === 'boolean' ? options : options.enableHalftimePause ?? false,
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
    opponentMultiplier: difficulties[state.difficulty].opponentMultiplier,
    events: [], keyMoment: null, momentSchedule: scheduleMoments(rng),
    guaranteeMinute: 76 + index(15, rng), checkedIds: [],
  }
  updatePressure(match)
  return match
}

function requireLivePlay(match: MatchState) {
  if (match.finished || match.keyMoment) throw new Error('当前无法进行临场指挥')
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

function player(match: MatchState, id: string) {
  return match.home.find(p => p.id === id)!
}

const matchCoach = (m: MatchState) => findCoach(m.coachId) ?? defaultCoach
const activeTactic = (m: MatchState) => m.coachTacticActivated && m.minute <= m.coachTacticUntil
  ? matchCoach(m).halftimeTactic : undefined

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
  const tactic = matchCoach(m).halftimeTactic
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
    for (const key of statKeys) {
      const tactics = key === 'passing' || key === 'shooting' ? match.tacticsBonus : 0
      const skill = key === 'passing' || key === 'shooting' ? tactic?.[key] ?? 0 : 0
      stats[key] = Math.round(stats[key] * (1 + (formation.bonuses[key] ?? 0) + tactics) *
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

function goal(match: MatchState, scorer: Player, side: 'home' | 'away', guaranteed = false) {
  recordShot(match, side, 'goal')
  const reviewed = guaranteed && !match.lineupIds.includes(scorer.id)
  match.events.push({ minute: match.minute, type: guaranteed ? 'goal_machine' : 'goal',
    playerId: scorer.id, side, text: reviewed ? '回看确认，' + scorer.name + ' 的进球有效！' : scorer.name + ' 破门！' })
}

/** Transient field action for live playback. Goals and decisions stay in the event log. */
export interface FieldPlay {
  type: 'pass' | 'tackle' | 'shot'
  side: 'home' | 'away'
  playerId?: string
}

function playMinute(match: MatchState, home: Player[], rng: Rng): FieldPlay | undefined {
  const away = match.away.slice(0, 11)
  const scale = match.opponentMultiplier
  const mentality = { attack: 1, balanced: 0, defend: -1 }[match.mentality]
  const tactic = activeTactic(match)
  const possession = bound(0.5 + (average(home, 'passing') - average(away, 'passing') * scale) / 180 +
    (matchCoach(match).possessionBonus ?? 0))
  const attacking = rng() < possession
  if (attacking) match.stats.homePossessionTicks++
  else match.stats.awayPossessionTicks++
  const tackle = !attacking && rng() < bound(average(home, 'defense') / 180)
  if ((attacking || tackle) && match.minute > match.burstUntil) {
    match.spirit = Math.min(100, match.spirit + (attacking ? 3 : 5) * (1 + match.spiritBonus) *
      (1 + (tactic?.spiritCharge ?? 0)))
  }
  const side = attacking ? 'home' : 'away'
  if (tackle) {
    match.stats.homeTackles++
    return {type: 'tackle', side: 'home'}
  }
  // Partition existing rolls for extra detail without changing the V1 RNG stream.
  const buildUp = rng()
  const shotRate = 0.17 + mentality * 0.045 + (tactic?.tempo ?? 0)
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
  const conversion = bound(0.18 + advantage / 220 + (attacking ? tactic?.conversion ?? 0 : 0))
  const roll = rng()
  if (roll < conversion) {
    goal(match, striker, side)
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

function finishIfDue(match: MatchState, rng: Rng) {
  if (match.minute === 45 && !match.keyMoment && !match.halftimeDone) {
    match.halftimePaused = match.enableHalftimePause
    match.halftimeDone = !match.halftimePaused
  }
  if (match.minute < 90 || match.keyMoment) return
  if (match.homeGoals === match.awayGoals && match.tier !== 'practice' && match.tier !== 'school_league') {
    const homeWins = rng() < 0.5
    // V1 includes the deciding penalty in the displayed score.
    recordShot(match, homeWins ? 'home' : 'away', 'goal')
    match.events.push({ minute: 90, type: 'shootout', side: homeWins ? 'home' : 'away',
      text: homeWins ? '点球大战胜出！' : '点球大战惜败。' })
  }
  match.finished = true
}

export function tickMatch(match: MatchState, rng: Rng = Math.random) {
  if (match.finished || match.keyMoment || match.halftimePaused) return
  match.minute++
  const home = effectiveLineup(match)
  const keeperId = match.lineupIds[0]
  match.keeperMinutes[keeperId] = (match.keeperMinutes[keeperId] ?? 0) + 1
  const fatigueRate = (1 - (matchCoach(match).fatigueReduction ?? 0)) *
    (1 - (activeTactic(match)?.fatigueReduction ?? 0))
  for (const p of home) {
    match.minutes[p.id]++
    const interval = 3 + Math.floor(p.stats.stamina / 30)
    if (match.minutes[p.id] % interval === 0) match.fatigue[p.id] += fatigueRate
  }
  checkGoalMachine(match, rng)
  const kind = match.momentSchedule[match.minute]
  let play: FieldPlay | undefined
  if (kind) {
    if (kind === 'keeper_save') match.stats.awayPossessionTicks++
    else match.stats.homePossessionTicks++
    const actor = kind === 'keeper_save' ? keeper(home) : shooter(home, rng)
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
  const primaryHint = (saving ? '守门 ' : '射门 ') + primary
  const hints = [primaryHint, '速度 ' + speed + (saving ? ' / 防守 ' + defense : ' / 传控 ' + passing),
    primaryHint + ' / 体能 ' + stamina]
  const opposition = saving ? average(match.away.slice(0, 11), 'shooting') : keeper(match.away).stats.gk
  const base = saving ? .6 : moment.kind === 'penalty' ? .72 : .43
  const tactic = activeTactic(match)
  const tacticBonus = (tactic?.keyMomentBonus ?? 0) + (saving ? tactic?.saveBonus ?? 0 : tactic?.conversion ?? 0)
  const morale = (actor.morale - 50) / 500
  const moraleBonus = morale + Math.max(0, morale) * (matchCoach(match).moraleAmplifier ?? 0)
  return moment.choices.map((label, i) => {
    const estimatedRate = bound(base + (powers[i] - opposition * match.opponentMultiplier) / 165 +
      moraleBonus + tacticBonus)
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
  }
  return match
}
