import { roundWeeks, weeklyAP } from '../data/calendar'
import { hydrateClubIdentity } from '../data/clubIdentity'
import { trails } from '../data/trails'
import { hydrateLoadouts } from './loadout'
import { hydrateDraftAndCoach } from './draftAndCoachEngine'
import { hydrateRetentionOptions } from './achievementEngine'
import { hydrateLeagueBook } from './league'
import { hydrateEventsAndMissions } from './missionEngine'
import { hydrateTactics } from './tacticsEngine'
import { hydrateCampTracker } from './developmentEngine'
import { hydrateHonors } from './honorsEngine'
import { hydrateClubCulture, parseAlumniList } from './clubCultureEngine'
import { hydrateAlbum } from './cheerAndAlbumEngine'
import { hydratePersona, readPlayerPersona } from './personaEngine'
import { hydrateMinigameAndGuide } from './minigameAndGuideEngine'
import { hydrateLineupPresets } from './presetEngine'
import { hydrateMiniCups } from './careAndCupEngine'
import { awakenings } from '../data/development'
import { findCoach } from '../data/coaches'
import { facilities, starterFacilities } from '../data/facilities'
import { formations } from '../data/formations'
import { heroineIds, type BondLevel } from '../data/heroines'
import { makePlayer, mapStats } from '../data/players'
import { rivals } from '../data/rivals'
import { sponsors } from '../data/sponsors'
import { bondLevel } from './heroineEngine'
import { officialWeek } from './seasonEngine'
import { autoBestLineup, createInitialGameState, createProtagonist, validateLineup } from './protagonist'
import { fixture, homeId, newLeague } from './tournaments'
import type { AlumniEntry, GameState, Grade, Player, Position, SchoolLeagueState, Stats } from './types'

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface NgPlusMeta {
  unlockedEndings: string[]
  unlockedCGs: string[]
  legacyFundsBonus: number
  // The season engine awards the legend's gene. A UI can also store the full player.
  legacyPlayer: Stats | Player | null
  alumniWall?: AlumniEntry[]
}

type Data = Record<string, unknown>
const isData = (v: unknown): v is Data => !!v && typeof v === 'object' && !Array.isArray(v)
const record = (v: unknown): Data => isData(v) ? v : {}
const strings = (v: unknown): string[] => Array.isArray(v) ? v.filter(x => typeof x === 'string') : []
const number = (v: unknown, fallback = 0) => typeof v === 'number' && Number.isFinite(v) ? v : fallback
const str = (v: unknown, fallback = '') => typeof v === 'string' ? v : fallback
const grade = (v: unknown, fallback: Grade = 1): Grade => v === 1 || v === 2 || v === 3 ? v : fallback
function position(v: unknown, fallback: Position = 'MF'): Position {
  return v === 'GK' || v === 'DF' || v === 'MF' || v === 'FW' ? v : fallback
}

function parse(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw
  try { return JSON.parse(raw) } catch { return null }
}

function stats(raw: unknown, base?: Stats) {
  const data = record(raw)
  return mapStats(k => number(data[k], base?.[k]))
}

function player(data: Data, index: number, initial?: Player): Player {
  const id = str(data.id, initial?.id ?? 'legacy-' + index)
  const name = str(data.name, initial?.name ?? '队员')
  const role = position(data.position, initial?.position)
  const captain = id === 'captain' || data.isProtagonist === true
  const base = captain ? createProtagonist(name, role) : initial ?? makePlayer(id, name, role, 35, index)
  const quality = data.quality
  const p: Player = {
    ...base, id, name, position: role, grade: grade(data.grade, base.grade),
    quality: quality === 'SSR' || quality === 'SR' || quality === 'R' ? quality : base.quality,
    stats: stats(data.stats, base.stats), portraitId: str(data.portraitId, base.portraitId),
    traits: Array.isArray(data.traits) ? strings(data.traits) : base.traits,
  }
  for (const key of ['level', 'exp', 'growthPoints', 'academics', 'suspendedWeeks', 'injuryWeeks', 'fatigue', 'morale'] as const) {
    p[key] = number(data[key], base[key])
  }
  for (const key of ['isProtagonist', 'isHiddenHuaTangtang', 'allPositionMastery'] as const) {
    if (typeof data[key] === 'boolean') p[key] = data[key]
  }
  const secondary = data.secondaryPosition
  if ((secondary === 'GK' || secondary === 'DF' || secondary === 'MF' || secondary === 'FW') && secondary !== p.position) {
    p.secondaryPosition = secondary
  }
  const awakening = awakenings.find(a => a.id === data.awakening)
  if (awakening) p.awakening = awakening.id
  readPlayerPersona(p, data)
  return p
}

// Older seasons may use a different draw. Every round must credit the same six teams.
function validFixtures(raw: unknown): raw is SchoolLeagueState['fixtures'] {
  if (!Array.isArray(raw) || raw.length !== roundWeeks.school_league.length) return false
  const teams = new Set<string>()
  return raw.every(round => {
    if (!Array.isArray(round) || round.length !== 3 || round[0]?.[0] !== homeId) return false
    if (!round.every(pair => Array.isArray(pair) && pair.length === 2 &&
      pair.every(id => id === homeId || rivals.some(r => r.id === id)))) return false
    const ids = round.flat()
    ids.forEach(id => teams.add(id))
    return teams.size === 6 && new Set(ids).size === 6
  })
}

function hydrateLeague(league: Data, year: Grade): SchoolLeagueState {
  const rows = Array.isArray(league.standings) ? league.standings.filter(isData) : []
  const defaults = newLeague(year)
  const savedDraw = validFixtures(league.fixtures) ? league.fixtures : null
  const fixtures = savedDraw
    ? savedDraw.map(round => round.map(([a, b]): [string, string] => [a, b]))
    : defaults.fixtures
  const teams = savedDraw ? fixtures[0].flat() : defaults.standings.map(row => row.id)
  const ids = new Set([...rows.map(row => str(row.id)).filter(id => teams.includes(id)), ...teams])
  const standings = Array.from(ids, id => {
    const row = rows.find(r => r.id === id)
    return {
      id, points: number(row?.points), played: number(row?.played),
      goalsFor: number(row?.goalsFor), goalsAgainst: number(row?.goalsAgainst),
    }
  })
  return { fixtures, standings, rank: typeof league.rank === 'number' ? league.rank : null }
}

function hydrateSeason(s: GameState, data: Data) {
  s.leagueState = hydrateLeague(record(data.leagueState), s.year)
  const book = hydrateLeagueBook(data.leagueBook, s)
  if (book) s.leagueBook = book
  const brackets = record(data.cupBrackets)
  for (const tier of ['city_cup', 'national_cup', 'world_cup'] as const) {
    const tree = record(brackets[tier])
    if (!Array.isArray(tree.rounds)) continue
    const rounds = tree.rounds.map(strings)
    if (rounds.length && rounds.every(round => round.length && round.every(id => id === homeId || rivals.some(r => r.id === id)))) {
      s.cupBrackets[tier] = { rounds, champion: typeof tree.champion === 'string' ? tree.champion : null }
    }
  }
  const match = record(data.pendingMatch)
  const tier = match.tier
  if ((tier === 'practice' || tier === 'school_league' || tier === 'city_cup' || tier === 'national_cup' || tier === 'world_cup')
    && rivals.some(r => r.id === match.rivalId)) {
    const round = tier === 'practice' ? 1 : number(match.round, roundWeeks[tier].indexOf(s.week) + 1)
    const playable = tier === 'practice' || (tier === 'school_league'
      ? !!s.leagueState.fixtures[round - 1] : s.cupBrackets[tier]?.rounds[round - 1]?.includes(homeId))
    if (playable) {
      const pending = fixture(s, tier, round, str(match.rivalId))
      s.pendingMatch = { ...pending, id: str(match.id, pending.id) }
    }
  }
  const offer = record(data.pendingRecruit)
  const level = offer.tier
  if ((level === 'school_league' || level === 'city_cup' || level === 'national_cup' || level === 'world_cup')
    && Array.isArray(offer.candidates)) {
    const candidates = offer.candidates.filter(isData).map((p, i) => player(p, i))
    if (candidates.length) s.pendingRecruit = { tier: level, rivalId: str(offer.rivalId), candidates }
  }
}

export function serializeGameState(state: GameState): string {
  return JSON.stringify(state)
}

/** Hydrate a detached state. Never rewrite a slot as a side effect of reading it. */
export function migrateGameState(raw: unknown): GameState {
  const data = record(parse(raw))
  const difficulty = data.difficulty === 'hard' || data.difficulty === 'hell' ? data.difficulty : 'normal'
  const roster = Array.isArray(data.roster) ? data.roster.filter(isData) : []
  const oldCaptain = record(data.protagonist)
  const captain = roster.find(p => p.isProtagonist || p.id === 'captain') ?? oldCaptain
  const s = createInitialGameState(difficulty, str(data.schoolName), str(captain.name, str(data.protagonistName)),
    position(captain.position ?? data.protagonistPos))
  s.year = grade(data.year)
  const hired = strings(data.hiredCoachIds).filter(id => findCoach(id))
  s.hiredCoachIds = [...new Set([...s.hiredCoachIds, ...hired])]
  const active = str(data.activeCoachId)
  if (s.hiredCoachIds.includes(active)) s.activeCoachId = active
  if (data.nationalSemifinal === true) s.nationalSemifinal = true
  s.week = Math.max(1, Math.min(52, Math.trunc(number(data.week, 1))))
  // Keep the actual balance of a partially spent week, even in a 3 AP save.
  s.actionPoints = Math.max(0, Math.min(weeklyAP, Math.trunc(number(data.actionPoints, weeklyAP))))
  const expedition = record(data.expedition)
  s.expedition.cleared = Math.min(trails.length, Math.max(0, Math.trunc(number(expedition.cleared))))
  const runs = number(expedition.runs)
  s.expedition.runs = Math.max(s.expedition.cleared, Number.isSafeInteger(runs) ? runs : 0)
  const towerBest = number(expedition.towerBest)
  if (Number.isSafeInteger(towerBest) && towerBest > 0) {
    s.expedition.towerBest = towerBest
  }
  for (const key of ['funds', 'trainingPoints', 'reputation', 'graduationScore'] as const) {
    s[key] = number(data[key], s[key])
  }
  s.graduationScore = Math.max(0, Math.trunc(s.graduationScore))
  for (const key of ['completed', 'playedThisWeek', 'leaguePodium'] as const) s[key] = data[key] === true
  for (const key of ['unlockedCGs', 'unlockedEndings', 'badges', 'clearedRivalIds'] as const) s[key] = strings(data[key])
  s.trophies = strings(data.trophies).filter((id): id is GameState['trophies'][number] =>
    id === 'practice' || Object.hasOwn(roundWeeks, id))
  if (data.activeView === 'campus') s.activeView = 'campus'
  if (typeof data.formation === 'string' && Object.hasOwn(formations, data.formation)) {
    s.formation = data.formation as GameState['formation']
  }
  if (roster.length) {
    s.roster = roster.map((p, i) => {
      const saved = oldCaptain.id && oldCaptain.id === p.id ? { ...oldCaptain, ...p, isProtagonist: true } : p
      return player(saved, i, s.roster.find(base => base.id === p.id))
    })
  } else if (isData(data.protagonist)) {
    s.roster[0] = player(captain, 0, s.roster[0])
  }
  hydratePersona(s, data.lastPepTalkWeek)
  hydrateMinigameAndGuide(s, data.lastMinigameWeek, data.onboardingDismissed, data.onboardingBonusClaimed)
  s.roster.forEach((p,i) => { p.loadout = strings(roster[i]?.loadout ?? (p.isProtagonist ? captain.loadout : undefined)) })
  hydrateLoadouts(s, data.inventory, data.discoveredItems, data.claimedItemMilestones)
  hydrateDraftAndCoach(s, data.pendingFreshmanDraft, data.coachProgress, player)
  const party = strings(expedition.partyIds)
  if (party.length === 5 && new Set(party).size === 5 && party.every(id => s.roster.some(p => p.id === id))) {
    s.expedition.partyIds = party
  } else if (expedition.partyIds !== undefined) {
    s.expedition.partyIds = null
  }
  s.lineupIds = strings(data.lineupIds)
  s.benchIds = strings(data.benchIds)
  const selected = [...s.lineupIds, ...s.benchIds]
  if (!Array.isArray(data.lineupIds) ||
      new Set(selected).size !== selected.length || selected.some(id => !s.roster.some(p => p.id === id)) ||
      !validateLineup(s).valid) {
    autoBestLineup(s)
  }
  hydrateTactics(s, data.matchRoles, data.chemistryPairs)
  hydrateEventsAndMissions(s, data.activeCampusEvent, data.eventTracker, data.missionState)
  hydrateCampTracker(s, data.campTracker)
  hydrateHonors(s, data.rivalIntel, data.rivalRecords, data.seasonStats, data.awardHistory)
  hydrateClubCulture(s, data.clubCulture)
  s.clubIdentity = hydrateClubIdentity(data.clubIdentity)
  hydrateAlbum(s, data.youthAlbum)
  hydrateLineupPresets(s, data.lineupPresets)
  hydrateMiniCups(s, data.miniCupCompleted)
  hydrateRetentionOptions(s, data.activePerks, data.challengeModifiers, data.freeScoutUsed)
  const scoutOffer = record(data.pendingScoutOffer)
  const scoutTier = scoutOffer.tier
  const targetPosition = scoutOffer.targetPosition
  if (
    !s.completed &&
    (scoutTier === 'campus' || scoutTier === 'city' || scoutTier === 'elite') &&
    (targetPosition === 'any' || targetPosition === 'GK' || targetPosition === 'DF' || targetPosition === 'MF' || targetPosition === 'FW') &&
    Array.isArray(scoutOffer.candidates)
  ) {
    const candidates = scoutOffer.candidates.filter(isData).map((p, i) => player(p, i))
    if (candidates.length) s.pendingScoutOffer = { tier: scoutTier, targetPosition, candidates }
  }

  if (Array.isArray(data.facilities)) {
    const catalog = [...facilities, ...starterFacilities]
    s.facilities = data.facilities.filter(isData).filter(p => catalog.some(f => f.id === p.facilityId))
      .map((p, i) => ({ id: str(p.id, 'initial-' + i), facilityId: str(p.facilityId),
        x: number(p.x), y: number(p.y), level: grade(p.level) }))
  }
  if (Array.isArray(data.sponsors)) {
    s.sponsors = data.sponsors.filter(isData)
      .filter(c => sponsors.some(sp => sp.id === c.sponsorId))
      .map(c => ({ sponsorId: str(c.sponsorId), satisfaction: Math.max(1, Math.min(3, Math.trunc(number(c.satisfaction, 1)))) }))
  }
  s.consumables = Object.fromEntries(
    Object.entries(record(data.consumables)).map(([id, n]) => [id, Math.max(0, Math.trunc(number(n)))])
  )
  const heroines = record(data.heroines)
  for (const id of heroineIds) {
    if (data.selectedHeroineId === id) s.selectedHeroineId = id
    if (data.graduationChoice === id) s.graduationChoice = id
    const h = record(heroines[id])
    const affection = number(h.affection)
    const level = number(h.bondLevel)
    s.heroines[id] = {
      id, affection, completedEvents: strings(h.completedEvents),
      bondLevel: level >= 1 && level <= 5 && Number.isInteger(level) ? level as BondLevel : bondLevel(affection),
      unlockedCG: h.unlockedCG === true || (h.unlockedCG == null && (affection >= 100 || s.unlockedCGs.includes(id))),
    }
  }
  hydrateSeason(s, data)
  // Current-week fixtures live in pendingMatch. Keep only future, playable slots.
  if (!s.completed && Array.isArray(data.scheduledPractices)) {
    const bookings = new Map<number, GameState['scheduledPractices'][number]>()
    for (const {year, week, rivalId} of data.scheduledPractices.filter(isData)) {
      if (year !== 1 && year !== 2 && year !== 3) continue
      if (typeof week !== 'number' || !Number.isInteger(week) || week < 1 || week > 52 || officialWeek(week)) continue
      if (year < s.year || (year === s.year && week <= s.week)) continue
      if (typeof rivalId !== 'string' || !rivals.some(r => r.tier === 'practice' && r.id === rivalId)) continue
      bookings.set(year * 52 + week, {year, week, rivalId})
    }
    s.scheduledPractices = [...bookings.values()]
  }
  if (isData(data.endings)) {
    s.endings = { competitive: str(data.endings.competitive), emotional: str(data.endings.emotional) }
  }
  if (isData(data.legacy)) {
    const legacy = data.legacy
    s.legacy = {
      funds: number(legacy.funds), gene: stats(legacy.gene), badges: strings(legacy.badges ?? s.badges),
      unlockedCGs: strings(legacy.unlockedCGs ?? s.unlockedCGs),
      unlockedEndings: strings(legacy.unlockedEndings ?? s.unlockedEndings),
    }
    const alumni = parseAlumniList(legacy.alumniWall)
    if (Array.isArray(legacy.alumniWall)) s.legacy.alumniWall = alumni.slice(0, 8)
  }
  return s
}

const slots = [0, 1, 2, 3]
const metaKey = 'football-academy:ng-plus'
function slotKey(slot: number) {
  if (!slots.includes(slot)) throw new RangeError('存档槽位必须为 0 到 3 的整数')
  return 'football-academy:save:' + slot
}

function read(key: string, storage?: StorageLike) {
  try {
    const raw = parse((storage ?? globalThis.localStorage)?.getItem(key))
    return isData(raw) ? raw : null
  } catch { return null }
}

// Let write errors propagate so the UI cannot report success after a quota failure.
export function saveToSlot(slot: number, state: GameState, storage?: StorageLike) {
  const key = slotKey(slot)
  ;(storage ?? globalThis.localStorage).setItem(key, serializeGameState(state))
}

export function loadFromSlot(slot: number, storage?: StorageLike): GameState | null {
  const data = read(slotKey(slot), storage)
  return data ? migrateGameState(data) : null
}

export function listSaveSlots(storage?: StorageLike) {
  return slots.map(slot => loadFromSlot(slot, storage))
}

export function deleteSaveSlot(slot: number, storage?: StorageLike) {
  const key = slotKey(slot)
  ;(storage ?? globalThis.localStorage).removeItem(key)
}

export function saveNgPlusMeta(meta: NgPlusMeta, storage?: StorageLike) {
  ;(storage ?? globalThis.localStorage).setItem(metaKey, JSON.stringify(meta))
}

export function loadNgPlusMeta(storage?: StorageLike): NgPlusMeta {
  const meta = read(metaKey, storage) ?? {}
  const legacy = meta.legacyPlayer
  const alumni = parseAlumniList(meta.alumniWall).slice(0, 8)
  return {
    unlockedEndings: strings(meta.unlockedEndings), unlockedCGs: strings(meta.unlockedCGs),
    legacyFundsBonus: number(meta.legacyFundsBonus),
    legacyPlayer: isData(legacy) ? (isData(legacy.stats) ? player(legacy, 0) : stats(legacy)) : null,
    ...(alumni.length > 0 && { alumniWall: alumni }),
  }
}
