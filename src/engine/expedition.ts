import { consumables } from '../data/consumables'
import { trails, type Trail } from '../data/trails'
import { equippedPlayer, pickLoot, recordDiscovered, type ItemDefinition } from './loadout'
import { available } from './protagonist'
import type { GameState, Player, Rng } from './types'

export { trails }
export const roles = ['前锋', '突击手', '守卫', '守门员', '支援'] as const
export const roleHints = ['射门 · 主攻', '速度 · 先手与连击', '防守 · 减伤', '守门 · 格挡', '传控与体能 · 治疗']
type Member = { player: Player; role: typeof roles[number]; power: number }

export function eligibleStarters(s: GameState) {
  return s.roster.filter((p, i, roster) => s.lineupIds.includes(p.id) && available(p)
    && roster.findIndex(other => other.id === p.id) === i)
}

export function rolePower(p: Player, slot: number) {
  const { shooting, speed, defense, gk, passing, stamina } = equippedPlayer(p).stats
  return Math.round([shooting, speed, defense, gk, (passing + stamina) / 2][slot])
}

// Each bit is a filled role. Descending masks ensure a player can only be used once.
function bestParty(pool: Player[]) {
  const full = (1 << roles.length) - 1
  const plans = new Map<number, { score: number; team: Player[] }>([[0, { score: 0, team: [] }]])
  for (const p of pool) {
    const scores = roles.map((_, i) => rolePower(p, i))
    for (let mask = full - 1; mask >= 0; mask--) {
      const plan = plans.get(mask)
      if (!plan) continue
      for (let i = 0; i < roles.length; i++) {
        const next = mask | (1 << i)
        const score = plan.score + scores[i]
        if (next === mask || score <= (plans.get(next)?.score ?? -Infinity)) continue
        const team = plan.team.slice()
        team[i] = p
        plans.set(next, { score, team })
      }
    }
  }
  return plans.get(full)!.team
}

export function expeditionParty(s: GameState, ids?: string[]) {
  const pool = eligibleStarters(s)
  if (pool.length < roles.length) return null
  if (ids && (ids.length !== roles.length || new Set(ids).size !== roles.length ||
    !ids.every(id => pool.some(p => p.id === id)))) return null
  const players = ids ? ids.map(id => pool.find(p => p.id === id)!) : bestParty(pool)
  const members: Member[] = players.map((player, i) => ({ player, role: roles[i], power: rolePower(player, i) }))
  const [striker, runner, guard, keeper, support] = members.map(m => m.power)
  return {
    members, power: Math.round((striker + runner + guard + keeper + support) / roles.length),
    health: 8 + Math.round(.7 * guard + .5 * keeper + .85 * support),
    attack: .83 * striker + .12 * runner,
    speed: runner, armor: .22 * guard, block: .16 * keeper, recovery: Math.round(.23 * support),
  }
}

type Party = NonNullable<ReturnType<typeof expeditionParty>>
type Kind = 'mob' | 'elite' | 'chest' | 'camp' | 'boss' | 'end'
type RouteNode = { kind: Kind; distance: number; name: string }
type Loot = ItemDefinition | { id: string; name: string; kind: 'consumable'; quality: 'R' }

export interface ExpeditionFrame {
  action: 'walk' | 'enter' | 'kick' | 'counter' | 'heal' | 'loot' | 'finish' | 'retreat'
  kind: Kind
  node: number
  from: number
  distance: number
  health: number
  enemy: number
  enemyMax: number
  actor: number
  amount: number
  message: string
  duration: number
  points: number
  funds: number
  lootCount: number
}

function route(trail: Trail, rng: Rng): RouteNode[] {
  const [mob, elite, boss] = trail.foes
  const names = { mob, elite, boss, chest: '宝箱', camp: '补给营地', end: '终点' }
  const firstElite = rng() < .4
  const event = rng()
  const stops: [Kind, number][] = [
    ['mob', 14], [rng() < .7 ? 'chest' : 'camp', 27],
    [firstElite ? 'elite' : 'mob', 41], [firstElite ? 'mob' : 'elite', 61],
    [event < .25 ? 'chest' : event < .85 ? 'camp' : 'elite', 78],
    ['boss', 95], ['end', 100],
  ]
  return stops.map(([kind, distance]) => ({ kind, distance, name: names[kind] }))
}

const supplies = consumables.filter(c => c.effect.kind === 'status')

function explore(party: Party, trail: Trail, stage: number, newRoute: boolean, rng: Rng) {
  const nodes = route(trail, rng)
  const frames: ExpeditionFrame[] = []
  const loot: Loot[] = []
  let health = party.health, enemy = 0, enemyMax = 0, distance = 0
  let funds = 0, points = 2, reason = '', counters = 0
  const level = trail.recommended
  function drop() {
    loot.push(pickLoot(rng() * 100 < trail.chance ? trail.rare : trail.common, rng))
  }
  for (const [node, { kind, name, distance: target }] of nodes.entries()) {
    const record = (action: ExpeditionFrame['action'], message: string, duration: number, actor = 0, amount = 0) => {
      frames.push({ action, kind, node, from: distance, distance: target, health, enemy, enemyMax,
        actor, amount, message, duration, points, funds, lootCount: loot.length })
      distance = target
    }
    enemy = enemyMax = 0
    record('walk', '向' + name + '前进', kind === 'end' ? 650 : 1400)
    if (kind === 'end') {
      record('finish', '全队抵达终点！', 850)
      break
    }
    if (kind === 'camp') {
      const restored = Math.min(party.health - health, Math.round(party.health * .22))
      health += restored
      record('heal', restored ? '营地补给 · 体力 +' + restored : '营地休整 · 体力充沛', 850, 4, restored)
      continue
    }
    if (kind === 'chest') {
      if (rng() < .45) {
        const item = supplies[Math.min(supplies.length - 1, Math.floor(rng() * supplies.length))]
        loot.push({ id: item.id, name: item.name, kind: 'consumable', quality: 'R' })
      } else drop()
      record('loot', '打开宝箱 · ' + loot[loot.length - 1].name, 900)
      continue
    }

    const boss = kind === 'boss'
    const trait = boss ? trail.trait : null
    const size = boss ? (trait === '坚甲' ? 3.9 : 3.5) : kind === 'elite' ? 1.83 : 1.3
    enemy = enemyMax = Math.round(level * size)
    record('enter', (boss ? '首领 · ' : kind === 'elite' ? '精英 · ' : '遭遇 ') + name, 600)

    const counter = () => {
      counters++
      const force = boss ? (trait === '猛攻' ? 1 : .94) : kind === 'elite' ? .78 : .64
      const blocked = counters % 2 === 0
      const damage = Math.max(2, Math.round(level * force * (.92 + rng() * .16) -
        party.armor - party.block * (blocked ? 1.5 : .5)))
      const loss = Math.min(health, damage)
      health -= loss
      record('counter', (blocked ? '门将格挡' : '守卫掩护') + ' · 体力 −' + loss, 450, blocked ? 3 : 2, loss)
      if (health && blocked) {
        const restored = Math.min(party.health - health, party.recovery)
        health += restored
        record('heal', party.members[4].player.name + ' 支援 +' + restored, 380, 4, restored)
      }
    }
    const initiative = party.speed >= level * (trait === '疾行' ? 1 : .78)
    if (!initiative) counter()
    for (let turn = 1; turn <= 6 && health && enemy; turn++) {
      const runner = turn % 2 === 0
      const combo = runner && initiative
      const power = runner ? .65 * party.attack + .35 * party.speed : party.attack
      const hit = Math.min(enemy, Math.max(1, Math.round(power * (.91 + rng() * .21) * (combo ? 1.34 : 1))))
      enemy -= hit
      const actor = runner ? 1 : 0
      record('kick', party.members[actor].player.name + (combo ? ' 连击' : ' 射门') + ' −' + hit, 480, actor, hit)
      if (!enemy) break
      if (trait === '复苏' && turn === 2) {
        const recovered = Math.min(enemyMax - enemy, Math.round(.28 * level))
        enemy += recovered
        record('enter', name + ' 复苏 +' + recovered, 450)
      }
      counter()
    }
    if (!health || enemy) {
      reason = health ? '六回合未击倒魔物' : '小队体力耗尽'
      record('retreat', reason, 800)
      break
    }

    const before = loot.length
    if (boss) {
      drop()
      drop()
      if (newRoute) loot.push(pickLoot(trail.first, rng))
    } else if (kind === 'elite' || rng() < .38) drop()
    const cash = (60 + 10 * stage) * (boss ? 3 : kind === 'elite' ? 2 : 1)
    funds += cash
    points += boss ? 2 + Math.floor(stage / 3) : 1
    const gains = loot.slice(before).map(item => item.name).join('、')
    record('loot', '击败' + name + ' · ¥' + cash + (gains ? ' · ' + gains : ''), 850)
  }
  return { frames, nodes, won: !reason, reason, points, funds, loot, party, trail, first: newRoute && !reason }
}

export type ExpeditionResult = ReturnType<typeof explore>

// Resolve the entire trip before mutating the save. Playback, skipping and closing never award items.
export function runExpedition(s: GameState, stage: number, expectedRuns: number, rng: Rng = Math.random, ids?: string[]) {
  if (s.completed || s.actionPoints < 1) throw new Error('已毕业或行动点不足')
  const progress = s.expedition
  if (expectedRuns !== progress.runs) throw new Error('该次探险已结算')
  const trail = trails[stage - 1]
  if (!Number.isInteger(stage) || !trail || stage > progress.cleared + 1) throw new Error('请先通关前一条路线')
  const party = expeditionParty(s, ids)
  if (!party) throw new Error('请选择五名不同且可出场的首发队员')
  const result = explore(party, trail, stage, stage > progress.cleared, rng)
  for (const item of result.loot) {
    const bag = item.kind === 'consumable' ? s.consumables : s.inventory
    bag[item.id] = (bag[item.id] ?? 0) + 1
    if (item.kind !== 'consumable') recordDiscovered(s, item.id)
  }
  s.funds += result.funds
  s.trainingPoints += result.points
  s.actionPoints--
  progress.runs++
  if (result.first) progress.cleared = stage
  if (ids) progress.partyIds = ids.slice()
  else delete progress.partyIds
  return result
}

const towerTraits: readonly Trail['trait'][] = ['猛攻', '坚甲', '疾行', '复苏']

export function towerUnlocked(s: GameState) {
  return s.expedition.cleared >= trails.length
}

export interface TowerTrail extends Trail {
  floor: number
  visualStage: number
}

export function towerTrailForFloor(floor: number): TowerTrail {
  const visualStage = ((floor - 1) % trails.length) + 1
  const base = trails[visualStage - 1]
  const trait = towerTraits[(floor - 1) % towerTraits.length]
  const chance = Math.min(90, 65 + Math.floor((floor - 1) * 1.5))
  return {
    name: `无尽试炼 · 第 ${floor} 层`,
    recommended: 108 + (floor - 1) * 4,
    foes: [`试炼${base.foes[0]}`, `试炼${base.foes[1]}`, `第${floor}层·${base.foes[2]}`],
    trait,
    first: 'SSR',
    common: 'SR',
    rare: 'SSR',
    chance,
    floor,
    visualStage,
  }
}

export interface TowerMilestoneBonus {
  floor: number
  funds: number
  trainingPoints: number
  consumableId: 'feast_sr' | 'feast_ssr'
  badge?: string
}

export function towerMilestoneReward(floor: number): TowerMilestoneBonus | null {
  if (!Number.isInteger(floor) || floor < 5 || floor % 5 !== 0) return null
  return {
    floor,
    funds: 20000 + floor * 2500,
    trainingPoints: 40 + floor * 4,
    consumableId: floor % 10 === 0 ? 'feast_ssr' : 'feast_sr',
    badge: floor === 10 ? 'tower_conqueror' : undefined,
  }
}

export interface TowerExpeditionResult extends ExpeditionResult {
  floor: number
  visualStage: number
  milestoneBonus: TowerMilestoneBonus | null
}

export function runTowerExpedition(
  s: GameState,
  floor: number,
  expectedRuns: number,
  rng: Rng = Math.random,
  ids?: string[],
): TowerExpeditionResult {
  if (s.completed || s.actionPoints < 1) throw new Error('已毕业或行动点不足')
  const progress = s.expedition
  if (expectedRuns !== progress.runs) throw new Error('该次探险已结算')
  if (!towerUnlocked(s)) throw new Error('请先通关全部 12 条户外探险路线')
  const best = progress.towerBest ?? 0
  if (!Number.isInteger(floor) || floor < 1 || floor > best + 1) {
    throw new Error('请先突破前一层试炼塔')
  }
  const party = expeditionParty(s, ids)
  if (!party) throw new Error('请选择五名不同且可出场的首发队员')
  const trail = towerTrailForFloor(floor)
  const isNewBest = floor > best
  const result = explore(party, trail, trails.length + floor, isNewBest, rng)
  for (const item of result.loot) {
    const bag = item.kind === 'consumable' ? s.consumables : s.inventory
    bag[item.id] = (bag[item.id] ?? 0) + 1
    if (item.kind !== 'consumable') recordDiscovered(s, item.id)
  }
  s.funds += result.funds
  s.trainingPoints += result.points
  s.actionPoints--
  progress.runs++
  let milestoneBonus: TowerMilestoneBonus | null = null
  if (result.won && isNewBest) {
    progress.towerBest = floor
    milestoneBonus = towerMilestoneReward(floor)
    if (milestoneBonus) {
      s.funds += milestoneBonus.funds
      s.trainingPoints += milestoneBonus.trainingPoints
      s.consumables[milestoneBonus.consumableId] = (s.consumables[milestoneBonus.consumableId] ?? 0) + 1
      if (milestoneBonus.badge && !s.badges.includes(milestoneBonus.badge)) {
        s.badges.push(milestoneBonus.badge)
      }
    }
  }
  if (ids) progress.partyIds = ids.slice()
  else delete progress.partyIds
  return { ...result, floor, visualStage: trail.visualStage, milestoneBonus }
}
