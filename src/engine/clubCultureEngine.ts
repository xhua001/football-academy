import { alumniMentorConfig, clubActivities, fanTiers, type ClubActivityId, type FanTier } from '../data/clubCulture'
import { priorities, statKeys } from '../data/players'
import { isJerseyNumber } from '../data/persona'
import { gainExp, statCap } from './progressionEngine'
import { publicPlayerName } from './protagonist'
import type { AlumniEntry, ClubCultureState, GameState, Grade, MatchTier, Player, Position, Quality, Stat } from './types'

export { clubActivities, fanTiers, alumniMentorConfig }

export function defaultClubCulture(initialAlumni?: AlumniEntry[]): ClubCultureState {
  return {
    fans: 0,
    heat: 0,
    lastActivityWeek: 0,
    lastAlumniWeek: 0,
    alumniWall: initialAlumni ? initialAlumni.slice(0, alumniMentorConfig.maxWallSize).map(a => ({ ...a })) : [],
  }
}

export function getClubCulture(state: GameState): ClubCultureState {
  state.clubCulture ??= defaultClubCulture()
  return state.clubCulture
}

export function getFanTier(fans: number): FanTier {
  let current = fanTiers[0]
  for (const tier of fanTiers) {
    if (fans >= tier.minFans) current = tier
  }
  return current
}

export function weeklyFanIncome(state: GameState): number {
  const fans = state.clubCulture?.fans ?? 0
  return fans < 100 ? 0 : Math.min(6000, Math.floor(fans / 100) * 180)
}

export function homeAtmosphereBonus(state: GameState): { spiritBonus: number; keyMomentBonus: number; tier: FanTier } {
  const tier = getFanTier(state.clubCulture?.fans ?? 0)
  return { spiritBonus: tier.spiritBonus, keyMomentBonus: tier.keyMomentBonus, tier }
}

export function addClubFans(state: GameState, fansDelta: number, heatDelta = 0) {
  const culture = getClubCulture(state)
  culture.fans = Math.max(0, culture.fans + Math.round(fansDelta))
  culture.heat = Math.max(0, Math.min(100, culture.heat + Math.round(heatDelta)))
}

export function recordMatchFanGain(state: GameState, tier: MatchTier, homeGoals: number, awayGoals: number): number {
  if (homeGoals <= awayGoals) {
    if (homeGoals === awayGoals) addClubFans(state, 10, 1)
    return homeGoals === awayGoals ? 10 : 0
  }
  const base = { practice: 25, school_league: 60, city_cup: 110, national_cup: 180, world_cup: 300 }[tier]
  const bonus = homeGoals - awayGoals >= 3 ? 40 : 0
  const total = base + bonus
  addClubFans(state, total, 6)
  return total
}

const absWeek = (s: GameState) => (s.year - 1) * 52 + s.week

export function canRunClubActivity(state: GameState, activityId: ClubActivityId): { ok: boolean; reason?: string } {
  if (state.completed) return { ok: false, reason: '已毕业' }
  const act = clubActivities.find(a => a.id === activityId)
  if (!act) return { ok: false, reason: '未知校园活动' }
  const culture = getClubCulture(state)
  if (culture.lastActivityWeek === absWeek(state)) return { ok: false, reason: '本周已举办过粉丝活动' }
  if (state.actionPoints < 1) return { ok: false, reason: '行动点不足' }
  if (state.funds < act.cost) return { ok: false, reason: `经费不足（需 ¥${act.cost.toLocaleString()}）` }
  return { ok: true }
}

export function runClubActivity(state: GameState, activityId: ClubActivityId) {
  const check = canRunClubActivity(state, activityId)
  if (!check.ok) throw new Error(check.reason ?? '无法举办粉丝活动')
  const act = clubActivities.find(a => a.id === activityId)!
  const culture = getClubCulture(state)
  state.actionPoints--
  state.funds -= act.cost
  const revenue = act.merchBaseRevenue
    ? Math.min(12000, Math.round(act.merchBaseRevenue + culture.fans * 1.5))
    : 0
  state.funds += revenue
  state.reputation += act.reputationGain
  addClubFans(state, act.fansGain, act.heatGain)
  culture.lastActivityWeek = absWeek(state)
  for (const p of state.roster) {
    p.morale = Math.min(100, p.morale + act.moraleGain)
  }
  if (act.sponsorBoost) {
    for (const c of state.sponsors) {
      c.satisfaction = Math.min(3, c.satisfaction + 1)
    }
  }
  return { fansGain: act.fansGain, revenue, heatGain: act.heatGain, reputationGain: act.reputationGain }
}

export function inductAlumni(state: GameState, candidates: readonly Player[], year: Grade): AlumniEntry[] {
  const culture = getClubCulture(state)
  const existingIds = new Set(culture.alumniWall.map(a => a.id))
  const qualityBonus: Record<Quality, number> = { R: 0, SR: 25, SSR: 55 }
  const ranked = [...candidates]
    .filter(p => !existingIds.has(p.id))
    .map(p => {
      const sum = statKeys.reduce((n, k) => n + p.stats[k], 0)
      const overall = Math.round(sum / statKeys.length)
      const st = state.seasonStats?.[p.id]
      const score = sum + qualityBonus[p.quality] + (st ? st.goals * 18 + st.assists * 12 + st.saves * 8 : 0)
      const specialtyStat = priorities[p.position][0]
      const honor = st && st.goals >= 5
        ? `单季 ${st.goals} 球核心`
        : p.awakening
          ? '觉醒王牌学长'
          : p.quality === 'SSR'
            ? '黄金一代传奇'
            : `第${year}学年主力名宿`
      return { p, overall, score, specialtyStat, honor }
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)

  const inducted: AlumniEntry[] = []
  for (const item of ranked) {
    const entry: AlumniEntry = {
      id: item.p.id,
      name: publicPlayerName(item.p),
      ...(isJerseyNumber(item.p.jerseyNumber) && { jerseyNumber: item.p.jerseyNumber }),
      position: item.p.position,
      quality: item.p.quality,
      overall: item.overall,
      graduatedYear: year,
      specialtyStat: item.specialtyStat,
      honor: item.honor,
    }
    culture.alumniWall.unshift(entry)
    inducted.push(entry)
  }
  if (culture.alumniWall.length > alumniMentorConfig.maxWallSize) {
    culture.alumniWall = culture.alumniWall.slice(0, alumniMentorConfig.maxWallSize)
  }
  return inducted
}

export function alumniCooldownRemaining(state: GameState): number {
  const culture = getClubCulture(state)
  if (culture.lastAlumniWeek <= 0) return 0
  const elapsed = absWeek(state) - culture.lastAlumniWeek
  return Math.max(0, alumniMentorConfig.cooldownWeeks - elapsed)
}

export function canInviteAlumniMentor(state: GameState, alumniId: string): { ok: boolean; reason?: string } {
  if (state.completed) return { ok: false, reason: '已毕业' }
  const culture = getClubCulture(state)
  if (!culture.alumniWall.some(a => a.id === alumniId)) return { ok: false, reason: '名宿不存在' }
  const cd = alumniCooldownRemaining(state)
  if (cd > 0) return { ok: false, reason: `返校指导冷却中（还需 ${cd} 周）` }
  if (state.actionPoints < alumniMentorConfig.apCost) return { ok: false, reason: '行动点不足' }
  if (state.funds < alumniMentorConfig.fundsCost) return { ok: false, reason: `经费不足（需 ¥${alumniMentorConfig.fundsCost.toLocaleString()}）` }
  return { ok: true }
}

export function inviteAlumniMentor(state: GameState, alumniId: string) {
  const check = canInviteAlumniMentor(state, alumniId)
  if (!check.ok) throw new Error(check.reason ?? '无法邀请名宿指导')
  const culture = getClubCulture(state)
  const alumni = culture.alumniWall.find(a => a.id === alumniId)!
  state.actionPoints -= alumniMentorConfig.apCost
  state.funds -= alumniMentorConfig.fundsCost
  state.trainingPoints += alumniMentorConfig.tpGain
  culture.lastAlumniWeek = absWeek(state)
  let samePosCount = 0
  for (const p of state.roster) {
    const cap = statCap(p)
    p.stats[alumni.specialtyStat] = Math.min(cap, p.stats[alumni.specialtyStat] + alumniMentorConfig.statGain)
    const samePos = p.position === alumni.position || p.secondaryPosition === alumni.position
    gainExp(p, alumniMentorConfig.teamExp + (samePos ? alumniMentorConfig.samePosBonusExp : 0))
    if (samePos) {
      p.morale = Math.min(100, p.morale + alumniMentorConfig.samePosMorale)
      samePosCount++
    }
  }
  return { alumni, samePosCount, tpGain: alumniMentorConfig.tpGain }
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) ? v : 0
const posVal = (v: unknown): Position => v === 'GK' || v === 'DF' || v === 'MF' || v === 'FW' ? v : 'MF'
const qualVal = (v: unknown): Quality => v === 'SSR' || v === 'SR' || v === 'R' ? v : 'R'
const gradeVal = (v: unknown): Grade => v === 1 || v === 2 || v === 3 ? v : 3

export function parseAlumniList(raw: unknown): AlumniEntry[] {
  if (!Array.isArray(raw)) return []
  const list: AlumniEntry[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    if (!isObj(item) || typeof item.id !== 'string' || typeof item.name !== 'string' || seen.has(item.id)) continue
    seen.add(item.id)
    const pos = posVal(item.position)
    const spec = typeof item.specialtyStat === 'string' && statKeys.includes(item.specialtyStat as Stat)
      ? item.specialtyStat as Stat
      : priorities[pos][0]
    list.push({
      id: item.id,
      name: item.name,
      ...(isJerseyNumber(item.jerseyNumber) && { jerseyNumber: item.jerseyNumber }),
      position: pos,
      quality: qualVal(item.quality),
      overall: Math.max(1, Math.min(125, Math.trunc(num(item.overall)) || 60)),
      graduatedYear: gradeVal(item.graduatedYear),
      specialtyStat: spec,
      honor: typeof item.honor === 'string' ? item.honor : '社团名宿',
    })
  }
  return list.slice(0, alumniMentorConfig.maxWallSize)
}

export function hydrateClubCulture(state: GameState, raw: unknown) {
  const obj = isObj(raw) ? raw : {}
  state.clubCulture = {
    fans: Math.max(0, Math.trunc(num(obj.fans))),
    heat: Math.max(0, Math.min(100, Math.trunc(num(obj.heat)))),
    lastActivityWeek: Math.max(0, Math.trunc(num(obj.lastActivityWeek))),
    lastAlumniWeek: Math.max(0, Math.trunc(num(obj.lastAlumniWeek))),
    alumniWall: parseAlumniList(obj.alumniWall),
  }
}
