import { yearlyAwardRewards } from '../data/honors'
import { farewellTemplates, forms, isJerseyNumber, specialtyNames, type FormState } from '../data/persona'
import { statKeys } from '../data/players'
import { careerWeekOf } from './campusEventsEngine'
import { recordAlbumMemory } from './cheerAndAlbumEngine'
import { statCap } from './progressionEngine'
import { assignDefaultJerseyNumbers, publicPlayerName } from './protagonist'
import type { GameState, Player, Rng, Stat } from './types'

export { assignDefaultJerseyNumbers }

const validForm = (value: unknown): value is FormState =>
  typeof value === 'string' && Object.hasOwn(forms, value)

interface JerseyChange {
  swappedWith?: string
  inherited?: { alumniName: string; stat: Stat; bonus: number }
}

// The wall is newest first. Only one alumnus can pass on each number.
export function jerseyMentors(state: GameState) {
  const wall = state.clubCulture?.alumniWall ?? []
  return wall.filter((a, i) => isJerseyNumber(a.jerseyNumber) &&
    wall.findIndex(t => t.jerseyNumber === a.jerseyNumber) === i)
}

export function previewInheritance(state: GameState, p: Player, num: number): JerseyChange['inherited'] {
  if (p.inheritedFrom || !isJerseyNumber(num)) return
  const alumni = jerseyMentors(state).find(a => a.jerseyNumber === num)
  if (!alumni) return
  const stat = alumni.specialtyStat
  return { alumniName: publicPlayerName(alumni), stat, bonus: Math.max(0, Math.min(2, statCap(p) - p.stats[stat])) }
}

function teamMember(state: GameState, playerId: string) {
  const p = state.roster.find(p => p.id === playerId)
  if (!p) throw new Error('球员不在队中')
  return p
}

export function setPlayerJerseyNumber(state: GameState, playerId: string, num: number): JerseyChange {
  if (state.completed) throw new Error('已毕业，无法更改背号')
  if (!isJerseyNumber(num)) throw new Error('背号须为 1–99 的整数')
  const p = teamMember(state, playerId)
  assignDefaultJerseyNumbers(state.roster)
  const result: JerseyChange = {}
  const other = state.roster.find(t => t !== p && t.jerseyNumber === num)
  if (other) {
    other.jerseyNumber = p.jerseyNumber
    result.swappedWith = publicPlayerName(other)
  }
  p.jerseyNumber = num
  const inherited = previewInheritance(state, p, num)
  if (inherited) {
    const { alumniName, stat, bonus } = inherited
    p.stats[stat] += bonus
    p.inheritedFrom = `${alumniName} #${num}`
    result.inherited = inherited
    recordAlbumMemory(state, {
      id: `jersey-${p.id}`, year: state.year, week: state.week, category: 'bond',
      title: `背号传承 · #${num}`,
      detail: `${publicPlayerName(p)} 接过了 ${alumniName} 的球衣，${specialtyNames[stat]} +${bonus}。`,
    })
  }
  return result
}

export function formMultiplier(form?: FormState): number {
  return forms[form ?? 'normal'].multiplier
}

export function rollWeeklyForm(state: GameState, rng: Rng = Math.random, reinstated?: ReadonlySet<string>) {
  for (const p of state.roster) {
    const roll = rng()
    if (p.fatigue >= 75 || reinstated?.has(p.id) || p.suspendedWeeks > 0) {
      p.form = roll < 0.65 ? 'cold' : roll < 0.95 ? 'normal' : 'good'
    } else if (p.morale >= 85 && p.fatigue <= 45) {
      p.form = roll < 0.45 ? 'hot' : roll < 0.9 ? 'good' : 'normal'
    } else {
      const adjusted = roll + (p.morale - 65) / 250 - p.fatigue / 350
      p.form = adjusted < 0.12 ? 'cold' : adjusted < 0.65 ? 'normal' : adjusted < 0.93 ? 'good' : 'hot'
    }
  }
}

export function canPepTalk(state: GameState) {
  return !state.completed && state.lastPepTalkWeek !== careerWeekOf(state.year, state.week)
}

export function pepTalkPlayer(state: GameState, playerId: string) {
  if (!canPepTalk(state)) throw new Error(state.completed ? '已毕业' : '本周已进行过更衣室谈话')
  const p = teamMember(state, playerId)
  p.form = forms[p.form ?? 'normal'].next
  p.morale = Math.min(100, p.morale + 6)
  state.lastPepTalkWeek = careerWeekOf(state.year, state.week)
}

export function generateSeniorFarewellLetters(state: GameState, seniors: readonly Player[]) {
  const { year, week } = state
  const awards = state.awardHistory?.find(a => a.year === year)
  for (const p of seniors) {
    const overall = Math.round(statKeys.reduce((sum, k) => sum + p.stats[k], 0) / statKeys.length)
    const honors = Object.values(yearlyAwardRewards)
      .filter(a => awards?.[a.key]?.playerId === p.id)
      .map(a => a.title)
    const alumnus = state.clubCulture?.alumniWall.find(a => a.id === p.id && a.graduatedYear === year)
    const honor = honors.length ? honors.join('、') : alumnus?.honor
    const name = publicPlayerName(p)
    const signature = p.jerseyNumber ? `${name} #${p.jerseyNumber}` : name
    recordAlbumMemory(state, {
      id: `farewell-Y${year}-${p.id}`, year, week, category: 'farewell',
      title: `${signature} 的毕业信`,
      detail: `致并肩跑过的你们：\n${farewellTemplates[p.position]}\n\n—— ${signature}\n第 ${year} 学年 · 综合 ${overall} · ${honor ?? '校队毕业纪念'}`,
    })
  }
}

// Offers and legacy players use the same parser, but only signed players need defaults.
export function readPlayerPersona(p: Player, raw: { jerseyNumber?: unknown; form?: unknown; inheritedFrom?: unknown }) {
  if (isJerseyNumber(raw.jerseyNumber)) p.jerseyNumber = raw.jerseyNumber
  else delete p.jerseyNumber
  if (validForm(raw.form)) p.form = raw.form
  else delete p.form
  if (typeof raw.inheritedFrom === 'string' && raw.inheritedFrom.trim()) p.inheritedFrom = raw.inheritedFrom.trim()
  else delete p.inheritedFrom
}

export function hydratePersona(state: GameState, lastPepTalkWeek: unknown = state.lastPepTalkWeek) {
  for (const p of state.roster) {
    readPlayerPersona(p, p)
    p.form ??= 'normal'
  }
  assignDefaultJerseyNumbers(state.roster)
  if (typeof lastPepTalkWeek === 'number' && Number.isInteger(lastPepTalkWeek) &&
      lastPepTalkWeek >= 1 && lastPepTalkWeek <= careerWeekOf(state.year, state.week)) {
    state.lastPepTalkWeek = lastPepTalkWeek
  } else delete state.lastPepTalkWeek
}
