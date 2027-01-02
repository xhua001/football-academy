import { findAwakening } from '../data/development'
import { formations } from '../data/formations'
import { makePlayer, mapStats, priorities } from '../data/players'
import { traits } from '../data/traits'
import { evaluateAwakeningMatchBonuses } from './developmentEngine'
import { equippedPlayer, loadoutResonance } from './loadout'
import { effectiveStats } from './protagonist'
import { evaluateLineupChemistry } from './tacticsEngine'
import type { FormationId, GameState, Grade, Player, Position, Rng, Stat } from './types'

export type SharedSquadPlayer = Pick<Player,
  'name' | 'position' | 'secondaryPosition' | 'quality' | 'level' | 'awakening' | 'traits' | 'stats'>

export interface SharedSquadPayload {
  v: 1
  schoolName: string
  formation: FormationId
  year: Grade
  trophies: number
  ovr: number
  players: SharedSquadPlayer[]
}

export interface DreamMatchGoal {
  minute: number
  side: 'home' | 'away'
  scorer: string
}

export interface DreamMatchReport {
  homeSchool: string
  awaySchool: string
  homeGoals: number
  awayGoals: number
  homePossession: number
  homeShots: number
  awayShots: number
  homeShotsOnTarget: number
  awayShotsOnTarget: number
  goals: DreamMatchGoal[]
  mvpName: string
  summary: string
}

const allowedTraits = new Set(traits.map(t => t.id))
const cleanTraits = (ids: string[]) => [...new Set(ids.filter(id => allowedTraits.has(id)))].slice(0, 3)
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))

function rating(player: Player, position: Position) {
  const stats = effectiveStats(player, position)
  return Math.round(priorities[position].reduce((sum, k, i) => sum + stats[k] * (3 - i), 0) / 6)
}

export function dreamLineup(state: GameState) {
  const { lineupIds, roster, formation } = state
  if (lineupIds.length !== 11 || new Set(lineupIds).size !== 11) throw new Error('请先在布阵中安排 11 名不同的首发球员')
  return formations[formation].slots.map((slot, i) => {
    const player = roster.find(p => p.id === lineupIds[i])
    if (!player) throw new Error('首发球员已离队，请重新布阵')
    return { slot, player, ovr: rating(player, slot.position) }
  })
}

export function squadOvr(lineup: { ovr: number }[]) {
  return Math.round(lineup.reduce((sum, p) => sum + p.ovr, 0) / lineup.length)
}

function snapshot(p: Player): SharedSquadPlayer {
  const { name, position, secondaryPosition, quality, level, awakening } = p
  const equipped = equippedPlayer(p).stats
  return {
    name, position, secondaryPosition, quality, level, awakening,
    traits: cleanTraits(p.traits), stats: mapStats(k => clamp(equipped[k], 1, 130)),
  }
}

// Only binary strings reach btoa/atob. The wire format is unpadded Base64URL.
function base64url(binary: string) {
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function encode(payload: SharedSquadPayload) {
  const bytes = new TextEncoder().encode(JSON.stringify(payload))
  return 'FA1:' + base64url(String.fromCharCode(...bytes))
}

export function exportSquadCode(state: GameState): string {
  const lineup = dreamLineup(state)
  return encode({
    v: 1, schoolName: [...state.schoolName.trim()].slice(0, 12).join(''), formation: state.formation,
    year: state.year, trophies: state.trophies.length, ovr: squadOvr(lineup),
    players: lineup.map(({ player }) => snapshot(player)),
  })
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function position(value: unknown): value is Position {
  return value === 'GK' || value === 'DF' || value === 'MF' || value === 'FW'
}

function parseName(value: unknown, label: string): string {
  if (typeof value !== 'string' || /[\u0000-\u001F\u007F]/.test(value)) throw new Error(label + '无效，不能含控制字符')
  const trimmed = value.trim()
  if (!trimmed || [...trimmed].length > 12) throw new Error(label + '应为 1 至 12 个字')
  return trimmed
}

function parsePlayer(value: unknown, i: number): SharedSquadPlayer {
  const label = '第 ' + (i + 1) + ' 名球员的'
  if (!record(value)) throw new Error(label + '数据无效')
  const name = parseName(value.name, label + '姓名')
  const { position: role, secondaryPosition, quality, level, awakening, traits, stats } = value
  if (!position(role) || (secondaryPosition !== undefined && !position(secondaryPosition))) throw new Error(label + '位置无效')
  if (secondaryPosition === role) throw new Error(label + '副位置不能与主位置相同')
  if (quality !== 'R' && quality !== 'SR' && quality !== 'SSR') throw new Error(label + '品质无效')
  if (typeof level !== 'number' || !Number.isInteger(level) || level < 1 || level > 30) throw new Error(label + '等级应为 1 至 30')
  const skill = typeof awakening === 'string' ? findAwakening(awakening) : undefined
  if (awakening !== undefined && !skill) throw new Error(label + '觉醒方向无效')
  if (!Array.isArray(traits) || traits.some(t => typeof t !== 'string')) throw new Error(label + '特技列表无效')
  if (!record(stats)) throw new Error(label + '属性缺失')
  const checked = mapStats(k => {
    const n = stats[k]
    if (typeof n !== 'number' || !Number.isFinite(n) || n < 1 || n > 130) throw new Error(label + '六项属性必须为 1 至 130 的数值')
    return n
  })
  return {
    name, position: role, quality, level, traits, stats: checked,
    ...(secondaryPosition && { secondaryPosition }), ...(skill && { awakening: skill.id }),
  }
}

export function importSquadCode(code: string): SharedSquadPayload {
  const input = code.trim()
  if (!input.startsWith('FA1:')) throw new Error('阵容码须以 FA1: 开头')
  const encoded = input.slice(4)
  if (encoded.length > 32768 || !/^[\w-]+$/.test(encoded)) throw new Error('阵容码编码无效，请完整粘贴')
  let data: unknown
  try {
    const binary = atob(encoded.replace(/-/g, '+').replace(/_/g, '/'))
    if (base64url(binary) !== encoded) throw new Error()
    const bytes = Uint8Array.from(binary, c => c.charCodeAt(0))
    data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch {
    throw new Error('阵容码损坏，无法解码或解析数据')
  }
  if (!record(data) || data.v !== 1) throw new Error('不支持此阵容码版本')
  const schoolName = parseName(data.schoolName, '校名')
  const { formation, year, trophies, ovr, players } = data
  if (typeof formation !== 'string' || !Object.hasOwn(formations, formation)) throw new Error('阵型无效')
  if (year !== 1 && year !== 2 && year !== 3) throw new Error('学年无效')
  if (typeof trophies !== 'number' || !Number.isSafeInteger(trophies) || trophies < 0) throw new Error('奖杯数无效')
  if (typeof ovr !== 'number' || !Number.isSafeInteger(ovr) || ovr < 1) throw new Error('球队总评无效')
  if (!Array.isArray(players) || players.length !== 11) throw new Error('阵容必须包含 11 名首发球员')
  const squad = players.map(parsePlayer)
  // Count carriers before truncating traits. One player may have both exclusive traits.
  const carriers = squad.filter(p => p.traits.includes('goal_machine') || p.traits.includes('true_leader'))
  if (carriers.length > 1) throw new Error('阵容中最多只能有一名球员拥有主角专属特技')
  for (const player of squad) player.traits = cleanTraits(player.traits)
  return { v: 1, schoolName, formation: formation as FormationId, year, trophies, ovr, players: squad }
}

function showcase(schoolName: string, formation: FormationId, names: string, base: number) {
  const squad = names.split(' ')
  const players = formations[formation].slots.map(({ position }, i) => {
    const p = makePlayer('star-' + i, squad[i], position, base, i, i % 3 === 0 ? 'SSR' : 'SR', 3)
    p.level = base - 40
    p.traits = [{ GK: 'safe_hands', DF: 'stopper', MF: 'playmaker', FW: 'finisher' }[position]]
    if (i === 10) p.awakening = 'lethal_ace'
    return p
  })
  return encode({
    v: 1, schoolName, formation, year: 3, trophies: 3,
    ovr: squadOvr(players.map(p => ({ ovr: rating(p, p.position) }))), players: players.map(snapshot),
  })
}

export const presetDreamCodes = [
  showcase('海风学院', '4-3-3', '沈川 周岳 高岩 谷峰 林扬 江海 夏澈 韩松 宋帆 陆阳 许浪', 55),
  showcase('星河附中', '3-5-2', '叶恒 季远 贺宁 罗毅 沈星 辛然 方泽 安辰 许朗 白宇 何曜', 70),
]

function matchTeam(players: Player[], formation: FormationId, pairs: GameState['chemistryPairs'], underPressure: boolean) {
  const chemistry = evaluateLineupChemistry(players, formation, pairs).totals
  const awakening = evaluateAwakeningMatchBonuses(players)
  const { slots, bonuses } = formations[formation]
  const field = players.map((p, i) => {
    const pos = slots[i].position
    const effective = effectiveStats(p, pos)
    const stats = mapStats(k => effective[k] * (1 + (bonuses[k] ?? 0)) * (underPressure ? .9 : 1))
    const weight = { GK: 0, DF: .15, MF: .55, FW: 1 }[pos] * stats.shooting
    const recovery = findAwakening(p.awakening)?.matchBonus.fatigueReduction ?? 0
    const gearSave = p.loadout?.length ? loadoutResonance(p).gearSet?.staminaSaveRate ?? 0 : 0
    const endurance = stats.stamina / ((1 - recovery) * (1 - gearSave))
    return { name: p.name, stats, weight, endurance, score: 0, scored: false, guarantee: p.traits.includes('goal_machine') }
  })
  const average = (key: Stat) => field.reduce((sum, p) => sum + p.stats[key], 0) / field.length
  return {
    field, shots: 0, onTarget: 0, goals: 0, possession: 0,
    control: average('passing') / 180 + chemistry.possessionBonus + awakening.possession,
    stamina: field.reduce((sum, p) => sum + p.endurance, 0) / field.length, defense: average('defense'),
    tempo: chemistry.shotRateBonus + awakening.shotRate + average('speed') / 600,
    tackle: chemistry.tackleBonus + awakening.tackle,
    conversion: chemistry.conversionBonus + awakening.conversion,
    suppression: chemistry.opponentSuppression + awakening.suppression,
    keeperBonus: awakening.keyMoment,
  }
}

type Team = ReturnType<typeof matchTeam>

function pickShooter(team: Team, rng: Rng) {
  let roll = rng() * team.field.reduce((sum, p) => sum + p.weight, 0)
  return team.field.find(p => (roll -= p.weight) < 0) ?? team.field[10]
}

export function simulateDreamMatch(state: GameState, opponent: SharedSquadPayload, rng: Rng = Math.random): DreamMatchReport {
  const starters = dreamLineup(state).map(entry => entry.player)
  // FA1 carries equipped stats, but no equipment, fatigue or historical pair records.
  const visitors = opponent.players.map((p, i) => ({
    ...makePlayer('away-' + i, p.name, p.position, 0, i, p.quality, opponent.year), ...p,
  }))
  const pressure = (team: Player[]) => team.some(p => p.traits.includes('true_leader'))
  const home = matchTeam(starters, state.formation, state.chemistryPairs, pressure(visitors))
  const away = matchTeam(visitors, opponent.formation, {}, pressure(starters))
  const goals: DreamMatchGoal[] = []
  function goal(minute: number, team: Team, striker: Team['field'][number]) {
    team.goals++
    striker.scored = true
    striker.score += 4
    goals.push({ minute, side: team === home ? 'home' : 'away', scorer: striker.name })
  }

  for (let minute = 1; minute <= 90; minute++) {
    const late = Math.max(0, minute - 45) / 45
    const control = .5 + home.control - away.control + late * (home.stamina - away.stamina) / 500
    const attack = rng() < clamp(control, .15, .85) ? home : away
    const defend = attack === home ? away : home
    attack.possession++
    const shotChance = .2 + attack.tempo - defend.defense / 600 - defend.tackle
    if (rng() >= clamp(shotChance, .06, .45)) continue
    const shooter = pickShooter(attack, rng)
    attack.shots++
    if (rng() >= clamp(.51 + (shooter.stats.shooting - defend.defense) / 250, .2, .85)) continue
    attack.onTarget++
    shooter.score += .5
    const keeper = defend.field[0]
    const closeGame = minute >= 75 && Math.abs(attack.goals - defend.goals) <= 1
    const finish = .32 + (shooter.stats.shooting - keeper.stats.gk) / 230 + attack.conversion -
      defend.suppression - (closeGame ? defend.keeperBonus : 0)
    if (rng() < clamp(finish, .05, .85)) goal(minute, attack, shooter)
    else keeper.score++
  }
  for (const team of [home, away]) {
    for (const p of team.field) {
      if (p.guarantee && !p.scored && rng() < .99) {
        team.shots++
        team.onTarget++
        goal(90, team, p)
      }
    }
  }
  const mvp = [...home.field, ...away.field].reduce((best, p) => p.score > best.score ? p : best)
  const outcome = home.goals > away.goals ? '我校拿下胜利' : home.goals < away.goals ? '客队赢得切磋' : '双方握手言和'
  const last = goals.at(-1)
  const recap = last ? '第 ' + last.minute + ' 分钟，' + last.scorer + ' 打入全场最后一球。' : '两队防线都守到了终场。'
  return {
    homeSchool: state.schoolName, awaySchool: opponent.schoolName, homeGoals: home.goals, awayGoals: away.goals,
    homePossession: Math.round(home.possession * 100 / 90), homeShots: home.shots, awayShots: away.shots,
    homeShotsOnTarget: home.onTarget, awayShotsOnTarget: away.onTarget, goals, mvpName: mvp.name,
    summary: recap + '90 分钟战罢，' + outcome + '。',
  }
}
