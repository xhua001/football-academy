import { findCoach, type CoachDefinition } from '../data/coaches'
import { makePlayer, statKeys } from '../data/players'
import { positionPreferredTraits, scoutProspectNames, scoutTiers } from '../data/scouting'
import { returnLoadout } from './loadout'
import { assignDefaultJerseyNumbers, autoBestLineup, positions } from './protagonist'
import { hydrateTactics } from './tacticsEngine'
import type { CoachProgress, FreshmanDraftState, GameState, Player, Rng } from './types'

const draftDeadline = 2

export function createFreshmanDraft(s: GameState, defaultFreshmen: Player[], rng: Rng = Math.random): FreshmanDraftState {
  if (s.completed || s.year === 1 || s.week > draftDeadline || defaultFreshmen.length !== 4 ||
      !positions.every(pos => defaultFreshmen.some(p => p.position === pos))) {
    throw new Error('春季选秀需要四个位置各一名默认新生')
  }
  const draw = (size: number) => Math.min(size - 1, Math.floor(rng() * size))
  const names = scoutProspectNames.filter(name => !s.roster.some(p => p.name === name))
  const star = draw(positions.length)
  const prospects = positions.map((pos, i) => {
    const quality = i === star ? 'SR' : 'R'
    const [min, max] = scoutTiers.city.baseByQuality[quality]
    const name = names.splice(draw(names.length), 1)[0]
    const p = makePlayer(`draft-${s.year}-${i}`, name, pos, min + draw(max - min + 1), draw(1000), quality)
    const preferred = positionPreferredTraits[pos]
    p.traits = [preferred[draw(preferred.length)]]
    p.form = 'normal'
    return p
  })
  assignDefaultJerseyNumbers([...s.roster, ...prospects])
  // The enrolled players can still train, change form or equip gear before confirmation.
  s.pendingFreshmanDraft = {
    year: s.year, expiresWeek: draftDeadline, candidates: [...defaultFreshmen, ...prospects],
    defaultEnrolledIds: defaultFreshmen.map(p => p.id),
  }
  return s.pendingFreshmanDraft
}

function expired(s: GameState, draft: FreshmanDraftState) {
  return s.completed || s.year !== draft.year || s.week > draft.expiresWeek
}

export function expireFreshmanDraftIfDue(s: GameState) {
  if (s.pendingFreshmanDraft && expired(s, s.pendingFreshmanDraft)) s.pendingFreshmanDraft = null
}

export function finalizeFreshmanDraft(s: GameState, pickedIds: string[]) {
  const draft = s.pendingFreshmanDraft
  if (!draft || expired(s, draft)) throw new Error('本学年选秀已结束或尚未开放')
  const picked = new Set(pickedIds)
  if (pickedIds.length !== 4 || picked.size !== 4 || pickedIds.some(id => !draft.candidates.some(p => p.id === id))) {
    throw new Error('请从候选名单中选择 4 名不同的新生')
  }
  const defaults = new Set(draft.defaultEnrolledIds)
  const departing = s.roster.filter(p => defaults.has(p.id) && !picked.has(p.id))
  const joining = draft.candidates.filter(p => picked.has(p.id) && !defaults.has(p.id))
  const roster = [...s.roster.filter(p => !departing.includes(p)), ...joining]
  // Validate the whole swap before moving a single item, even at the roster cap.
  if (defaults.size !== 4 || !draft.defaultEnrolledIds.every(id =>
      s.roster.some(p => p.id === id && p.grade === 1 && !p.isProtagonist)) ||
      departing.length !== joining.length || roster.length > 28 || new Set(roster.map(p => p.id)).size !== roster.length) {
    throw new Error('新生名单已变化或超过 28 人上限')
  }
  for (const p of departing) returnLoadout(s, p)
  if (departing.some(p => s.expedition.partyIds?.includes(p.id))) s.expedition.partyIds = null
  for (const p of joining) p.form ??= 'normal'
  s.roster = roster
  assignDefaultJerseyNumbers(s.roster)
  s.pendingFreshmanDraft = null
  autoBestLineup(s)
  hydrateTactics(s, s.matchRoles, s.chemistryPairs)
}

export const COACH_EXP_THRESHOLDS = [0, 120, 280, 500, 800] as const
const scales = [1, 1.12, 1.25, 1.40, 1.60] as const

export function coachLevelScale(level: number) {
  return scales[level - 1] ?? 1
}

export function coachWeeklyMorale(coach: CoachDefinition, level: number) {
  return Math.round((coach.weeklyMorale ?? 0) * coachLevelScale(level)) + (level >= 3 ? 2 : 0)
}

function progressFor(exp: number): CoachProgress {
  const level = COACH_EXP_THRESHOLDS.filter(threshold => exp >= threshold).length as CoachProgress['level']
  return { level, exp }
}

export function getCoachProgress(s: GameState, coachId = s.activeCoachId): CoachProgress {
  return s.coachProgress?.[coachId] ?? { level: 1, exp: 0 }
}

export function addCoachExp(s: GameState, amount: number, coachId = s.activeCoachId) {
  const { level: beforeLevel, exp: previous } = getCoachProgress(s, coachId)
  if (!findCoach(coachId) || !Number.isSafeInteger(amount) || amount < 0) throw new Error('无效的教练或执教经验')
  const exp = Math.min(Number.MAX_SAFE_INTEGER, previous + amount)
  const progress = progressFor(exp)
  s.coachProgress ??= {}
  s.coachProgress[coachId] = progress
  return { beforeLevel, afterLevel: progress.level, exp, leveledUp: progress.level > beforeLevel }
}

type Data = Record<string, unknown>
const isData = (value: unknown): value is Data => !!value && typeof value === 'object' && !Array.isArray(value)

export function hydrateDraftAndCoach(
  s: GameState, rawDraft: unknown, rawCoachProgress: unknown, hydratePlayer: (raw: Data, index: number) => Player,
) {
  if (isData(rawCoachProgress)) {
    s.coachProgress = {}
    for (const [id, raw] of Object.entries(rawCoachProgress)) {
      if (!findCoach(id) || !isData(raw) || typeof raw.exp !== 'number' || !Number.isSafeInteger(raw.exp) || raw.exp < 0) continue
      s.coachProgress[id] = progressFor(raw.exp)
    }
  }
  // Missing in older saves and explicit null after expiry are distinct states.
  if (rawDraft === undefined) return
  s.pendingFreshmanDraft = null
  if (!isData(rawDraft) || s.completed || s.year === 1 || rawDraft.year !== s.year ||
      rawDraft.expiresWeek !== draftDeadline || s.week > draftDeadline) return
  const { candidates, defaultEnrolledIds } = rawDraft
  if (!Array.isArray(candidates) || candidates.length !== 8 || !Array.isArray(defaultEnrolledIds) ||
      defaultEnrolledIds.length !== 4 || new Set(defaultEnrolledIds).size !== 4) return

  const players: Player[] = []
  for (const [i, raw] of candidates.entries()) {
    if (!isData(raw) || typeof raw.id !== 'string' || !raw.id || raw.id === 'captain' || raw.isProtagonist ||
        raw.grade !== 1 || players.some(p => p.id === raw.id)) return
    const enrolled = s.roster.find(p => p.id === raw.id)
    if (i < 4) {
      // Relink to the hydrated roster so equipment is never duplicated or lost.
      if (!enrolled || enrolled.isProtagonist || enrolled.grade !== 1 || defaultEnrolledIds[i] !== raw.id) return
      players.push(enrolled)
    } else {
      const { stats, traits } = raw
      if (enrolled || !isData(stats) || !statKeys.every(key => Number.isFinite(stats[key])) ||
          !Array.isArray(traits) || !traits.every(t => typeof t === 'string') ||
          !positions.some(pos => pos === raw.position) || (raw.quality !== 'SR' && raw.quality !== 'R')) return
      const player = hydratePlayer(raw, i)
      player.form ??= 'normal'
      players.push(player)
    }
  }
  const prospects = players.slice(4)
  if (!positions.every(pos => prospects.some(p => p.position === pos) && players.filter(p => p.position === pos).length === 2) ||
      !prospects.some(p => p.quality === 'SR' && positionPreferredTraits[p.position].some(t => p.traits.includes(t)))) return
  s.pendingFreshmanDraft = {
    year: s.year, expiresWeek: draftDeadline, candidates: players, defaultEnrolledIds: [...defaultEnrolledIds],
  }
}
