import { counterTacticBonus, mentalityLabels, rivalScoutCost, yearlyAwardRewards } from '../data/honors'
import { statKeys } from '../data/players'
import { generateRivalSquad, rivals } from '../data/rivals'
import { addClubFans } from './clubCultureEngine'
import { recordAlbumMemory } from './cheerAndAlbumEngine'
import type { MatchResult } from './settlement'
import type {
  AwardWinner, FormationId, GameState, Grade, Player, PlayerSeasonStat, Position, RivalIntel, RivalRecord, Stat, YearlyAwardRecord,
} from './types'

export { rivalScoutCost, counterTacticBonus, yearlyAwardRewards, mentalityLabels }

const rivalFormations: FormationId[] = ['4-4-2', '4-3-3', '3-5-2', '5-3-2', '4-2-3-1']
const outfieldStats: Stat[] = ['shooting', 'passing', 'speed', 'defense', 'stamina']

export function buildRivalIntel(rivalId: string, year: Grade, roster: readonly Player[]): RivalIntel {
  const idx = rivals.findIndex(r => r.id === rivalId)
  if (idx < 0) throw new Error('未知对手')
  const squad = generateRivalSquad(rivalId, roster).slice(0, 11)
  const formation = rivalFormations[(idx * 3 + year) % rivalFormations.length]
  const avgs = outfieldStats.map(stat => ({
    stat,
    avg: squad.reduce((sum, p) => sum + p.stats[stat], 0) / Math.max(1, squad.length),
  }))
  avgs.sort((a, b) => a.avg - b.avg)
  const weakStat = avgs[0].stat
  const attackAvg = (squad.reduce((s, p) => s + p.stats.shooting + p.stats.speed, 0) / Math.max(1, squad.length)) / 2
  const defenseAvg = (squad.reduce((s, p) => s + p.stats.defense + p.stats.gk, 0) / Math.max(1, squad.length)) / 2
  const counterMentality: RivalIntel['counterMentality'] =
    weakStat === 'defense' || weakStat === 'stamina'
      ? 'attack'
      : attackAvg > defenseAvg + 5
        ? 'defend'
        : 'balanced'
  const topPlayers = [...squad]
    .sort((a, b) => statKeys.reduce((n, k) => n + b.stats[k], 0) - statKeys.reduce((n, k) => n + a.stats[k], 0))
    .slice(0, 3)
    .map(p => `${p.name}(${p.position})`)
  return { year, formation, counterMentality, weakStat, topPlayers }
}

export function getActiveRivalIntel(state: GameState, rivalId: string): RivalIntel | null {
  const intel = state.rivalIntel?.[rivalId]
  return intel && intel.year === state.year ? intel : null
}

export function canScoutRival(state: GameState, rivalId: string): { ok: boolean; reason?: string } {
  if (state.completed) return { ok: false, reason: '已毕业' }
  if (!rivals.some(r => r.id === rivalId)) return { ok: false, reason: '未知对手' }
  if (getActiveRivalIntel(state, rivalId)) return { ok: false, reason: '本学年已完成该对手侦察' }
  if (state.actionPoints < rivalScoutCost.ap) return { ok: false, reason: '行动点不足' }
  if (state.funds < rivalScoutCost.funds) return { ok: false, reason: `经费不足（需 ¥${rivalScoutCost.funds.toLocaleString()}）` }
  return { ok: true }
}

export function scoutRival(state: GameState, rivalId: string): RivalIntel {
  const check = canScoutRival(state, rivalId)
  if (!check.ok) throw new Error(check.reason ?? '无法侦察对手')
  state.actionPoints -= rivalScoutCost.ap
  state.funds -= rivalScoutCost.funds
  state.rivalIntel ??= {}
  const intel = buildRivalIntel(rivalId, state.year, state.roster)
  state.rivalIntel[rivalId] = intel
  return intel
}

export function recordMatchHonorsData(
  state: GameState,
  rivalId: string,
  homeGoals: number,
  awayGoals: number,
  result: MatchResult,
  playedIds: string[],
) {
  state.rivalRecords ??= {}
  const rec: RivalRecord = state.rivalRecords[rivalId] ?? { wins: 0, draws: 0, losses: 0, gf: 0, ga: 0 }
  if (homeGoals > awayGoals) rec.wins++
  else if (homeGoals === awayGoals) rec.draws++
  else rec.losses++
  rec.gf += homeGoals
  rec.ga += awayGoals
  state.rivalRecords[rivalId] = rec

  state.seasonStats ??= {}
  const won = homeGoals > awayGoals
  const draw = homeGoals === awayGoals
  const events = result.events ?? []

  for (const id of playedIds) {
    const p = state.roster.find(x => x.id === id)
    if (!p) continue
    const entry: PlayerSeasonStat = state.seasonStats[id] ?? {
      playerId: id,
      name: p.name,
      position: p.position,
      appearances: 0,
      goals: 0,
      assists: 0,
      saves: 0,
      ratingSum: 0,
    }
    entry.name = p.name
    entry.position = p.position
    const goals = events.filter(e => e.side === 'home' && (e.type === 'goal' || e.type === 'goal_machine') && e.playerId === id).length
    const assists = events.filter(e => e.side === 'home' && e.partnerId === id).length
    const saves = result.savesByPlayer?.[id] ?? 0
    const rating = Math.max(5.2, Math.min(10, Number((6.2 + (won ? 0.6 : draw ? 0.2 : -0.3) + goals * 0.9 + assists * 0.55 + saves * 0.25).toFixed(2))))
    entry.appearances++
    entry.goals += goals
    entry.assists += assists
    entry.saves += saves
    entry.ratingSum = Number((entry.ratingSum + rating).toFixed(2))
    state.seasonStats[id] = entry
  }
}

export function settleYearlyAwards(state: GameState): YearlyAwardRecord | null {
  state.awardHistory ??= []
  if (state.awardHistory.some(a => a.year === state.year)) return null
  const entries = Object.values(state.seasonStats ?? {}).filter(e => e.appearances > 0)
  if (!entries.length) return null

  const byGoals = [...entries].filter(e => e.goals > 0).sort((a, b) => b.goals - a.goals || b.ratingSum - a.ratingSum)
  const byAssists = [...entries].filter(e => e.assists > 0).sort((a, b) => b.assists - a.assists || b.ratingSum - a.ratingSum)
  const bySaves = [...entries].filter(e => e.position === 'GK' && e.saves > 0).sort((a, b) => b.saves - a.saves || b.ratingSum - a.ratingSum)
  const mvpScore = (e: PlayerSeasonStat) => e.goals * 3 + e.assists * 2 + e.saves * 1.2 + (e.ratingSum / Math.max(1, e.appearances)) * 2
  const byMvp = [...entries].sort((a, b) => mvpScore(b) - mvpScore(a))

  const toWinner = (e: PlayerSeasonStat | undefined, value: string): AwardWinner | undefined =>
    e ? { playerId: e.playerId, name: e.name, position: e.position, value } : undefined

  const record: YearlyAwardRecord = {
    year: state.year,
    goldenBoot: byGoals[0] ? toWinner(byGoals[0], `${byGoals[0].goals} 球`) : undefined,
    assistKing: byAssists[0] ? toWinner(byAssists[0], `${byAssists[0].assists} 助攻`) : undefined,
    goldenGlove: bySaves[0] ? toWinner(bySaves[0], `${bySaves[0].saves} 扑救`) : undefined,
    mvp: byMvp[0] ? toWinner(byMvp[0], `场均 ${(byMvp[0].ratingSum / byMvp[0].appearances).toFixed(1)}`) : undefined,
  }

  for (const key of ['goldenBoot', 'assistKing', 'goldenGlove', 'mvp'] as const) {
    if (!record[key]) continue
    const reward = yearlyAwardRewards[key]
    state.funds += reward.funds
    state.reputation += reward.reputation
    addClubFans(state, reward.fans, 4)
  }

  state.awardHistory.push(record)
  const highlights = [
    record.mvp ? `MVP ${record.mvp.name}` : '',
    record.goldenBoot ? `金靴 ${record.goldenBoot.name}` : '',
    record.goldenGlove ? `金手套 ${record.goldenGlove.name}` : '',
  ].filter(Boolean).join(' · ')
  if (highlights) {
    recordAlbumMemory(state, {
      id: `award-Y${state.year}`,
      year: state.year,
      week: state.week,
      title: `第 ${state.year} 学年年度颁奖`,
      detail: highlights,
      category: 'award',
    })
  }
  return record
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) ? v : 0
const posVal = (v: unknown): Position => v === 'GK' || v === 'DF' || v === 'MF' || v === 'FW' ? v : 'MF'

export function hydrateHonors(
  state: GameState,
  rawIntel: unknown,
  rawRecords: unknown,
  rawSeasonStats: unknown,
  rawAwardHistory: unknown,
) {
  const intel: Record<string, RivalIntel> = {}
  if (isObj(rawIntel)) {
    for (const [rivalId, val] of Object.entries(rawIntel)) {
      if (!rivals.some(r => r.id === rivalId) || !isObj(val)) continue
      const y = val.year
      const fm = val.formation
      const cm = val.counterMentality
      const ws = val.weakStat
      if ((y === 1 || y === 2 || y === 3) &&
          typeof fm === 'string' && rivalFormations.includes(fm as FormationId) &&
          (cm === 'attack' || cm === 'balanced' || cm === 'defend') &&
          typeof ws === 'string' && statKeys.includes(ws as Stat)) {
        intel[rivalId] = {
          year: y,
          formation: fm as FormationId,
          counterMentality: cm,
          weakStat: ws as Stat,
          topPlayers: Array.isArray(val.topPlayers) ? val.topPlayers.filter((x): x is string => typeof x === 'string') : [],
        }
      }
    }
  }
  state.rivalIntel = intel

  const records: Record<string, RivalRecord> = {}
  if (isObj(rawRecords)) {
    for (const [rivalId, val] of Object.entries(rawRecords)) {
      if (!rivals.some(r => r.id === rivalId) || !isObj(val)) continue
      records[rivalId] = {
        wins: Math.max(0, Math.trunc(num(val.wins))),
        draws: Math.max(0, Math.trunc(num(val.draws))),
        losses: Math.max(0, Math.trunc(num(val.losses))),
        gf: Math.max(0, Math.trunc(num(val.gf))),
        ga: Math.max(0, Math.trunc(num(val.ga))),
      }
    }
  }
  state.rivalRecords = records

  const seasonStats: Record<string, PlayerSeasonStat> = {}
  if (isObj(rawSeasonStats)) {
    for (const [id, val] of Object.entries(rawSeasonStats)) {
      if (!isObj(val) || typeof val.name !== 'string') continue
      seasonStats[id] = {
        playerId: typeof val.playerId === 'string' ? val.playerId : id,
        name: val.name,
        position: posVal(val.position),
        appearances: Math.max(0, Math.trunc(num(val.appearances))),
        goals: Math.max(0, Math.trunc(num(val.goals))),
        assists: Math.max(0, Math.trunc(num(val.assists))),
        saves: Math.max(0, Math.trunc(num(val.saves))),
        ratingSum: Math.max(0, Number(num(val.ratingSum).toFixed(2))),
      }
    }
  }
  state.seasonStats = seasonStats

  const awards: YearlyAwardRecord[] = []
  if (Array.isArray(rawAwardHistory)) {
    const parseWinner = (w: unknown): AwardWinner | undefined => {
      if (!isObj(w) || typeof w.playerId !== 'string' || typeof w.name !== 'string' || typeof w.value !== 'string') return undefined
      return { playerId: w.playerId, name: w.name, position: posVal(w.position), value: w.value }
    }
    for (const item of rawAwardHistory) {
      if (!isObj(item) || (item.year !== 1 && item.year !== 2 && item.year !== 3)) continue
      const rec: YearlyAwardRecord = { year: item.year }
      const gb = parseWinner(item.goldenBoot)
      const ak = parseWinner(item.assistKing)
      const gg = parseWinner(item.goldenGlove)
      const mv = parseWinner(item.mvp)
      if (gb) rec.goldenBoot = gb
      if (ak) rec.assistKing = ak
      if (gg) rec.goldenGlove = gg
      if (mv) rec.mvp = mv
      awards.push(rec)
    }
  }
  state.awardHistory = awards
}
