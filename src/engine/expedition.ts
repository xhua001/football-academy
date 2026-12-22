import { equippedPlayer, grantLoot } from './loadout'
import { available } from './protagonist'
import type { GameState, Player, Quality, Rng } from './types'

export const trails = [
  { name: '青苔林道', level: 30, recommended: 30, foes: ['芽球怪', '苔石卫兵', '林间翼王'], first: 'R', common: 'R', rare: 'SR', chance: 15 },
  { name: '赤岩峡谷', level: 50, recommended: 56, foes: ['焰果怪', '熔岩卫兵', '赤焰翼王'], first: 'SR', common: 'SR', rare: 'SSR', chance: 10 },
  { name: '星落雪峰', level: 68, recommended: 80, foes: ['冰晶怪', '雪峰卫兵', '极光翼王'], first: 'SSR', common: 'SR', rare: 'SSR', chance: 30 },
] as const

export function expeditionParty(s: GameState) {
  const starters = new Set(s.lineupIds)
  const pool = s.roster.filter(p => starters.has(p.id) && available(p)).map(p => equippedPlayer(p))
  if (pool.length < 3) return null
  function candidates(role: string, score: (p: Player) => number) {
    return pool.map(player => ({ player, role, power: Math.round(score(player)) }))
  }
  const attack = candidates('强攻', p => (p.stats.shooting * 2 + p.stats.speed) / 3)
  const defense = candidates('格挡', p => (p.stats.defense + p.stats.gk) / 2)
  const recovery = candidates('续航', p => (p.stats.passing + p.stats.stamina) / 2)
  // Optimize all three roles together so upgrades cannot reduce total power.
  let total = -Infinity
  let members: typeof attack = []
  for (const a of attack) for (const d of defense) {
    if (a.player === d.player) continue
    for (const r of recovery) {
      if (r.player === a.player || r.player === d.player) continue
      const score = a.power + d.power + r.power
      if (score > total) {
        total = score
        members = [a, d, r]
      }
    }
  }
  const [striker, guard, support] = members
  return {
    members, power: Math.round(total / 3),
    health: 54 + Math.round(1.75 * support.power),
    attack: .7 * striker.power,
    shield: .28 * guard.power,
  }
}

type Party = NonNullable<ReturnType<typeof expeditionParty>>
type Frame = {
  wave: number
  health: number
  enemy: number
  enemyMax: number
  action: 'enter' | 'kick' | 'counter'
  message: string
}

function fight(party: Party, trail: typeof trails[number], rng: Rng) {
  const frames: Frame[] = []
  let health = party.health
  for (const [wave, name] of trail.foes.entries()) {
    const enemyMax = Math.round(trail.level * (1.15 + wave * .5))
    let enemy = enemyMax
    function record(action: Frame['action'], message: string) {
      frames.push({ wave, health, enemy, enemyMax, action, message })
    }
    record('enter', name + ' 出现了！')
    for (let turn = 1; turn <= 6 && enemy > 0; turn++) {
      const combo = turn % 3 === 0
      const hit = Math.max(1, Math.round(party.attack * (.9 + rng() * .25) * (combo ? 1.4 : 1)))
      enemy = Math.max(0, enemy - hit)
      record('kick', (combo ? '三人连射' : '凌空抽射') + ' · ' + name + ' −' + hit)
      if (!enemy) break
      const damage = Math.max(5, Math.round((trail.level * .85 + wave * 2) * (.9 + rng() * .2) - party.shield))
      health = Math.max(0, health - damage)
      record('counter', name + ' 反击 · 小队 −' + damage)
      if (!health) return { frames, won: false, reason: '小队体力耗尽' }
    }
    if (enemy) return { frames, won: false, reason: '六回合未击倒魔物' }
  }
  return { frames, won: true, reason: '' }
}

// Resolve once in App.commit. Playback only reads the returned snapshots.
export function runExpedition(s: GameState, stage: number, expectedRuns: number, rng: Rng = Math.random) {
  if (s.completed || s.actionPoints < 1) throw new Error('已毕业或行动点不足')
  const progress = s.expedition
  if (expectedRuns !== progress.runs) throw new Error('该次探险已结算')
  const trail = trails[stage - 1]
  if (!Number.isInteger(stage) || !trail || stage > progress.cleared + 1) throw new Error('请先通关前一条路线')
  const party = expeditionParty(s)
  if (!party) throw new Error('至少需要三名可出场的首发队员')
  const battle = fight(party, trail, rng)
  const first = battle.won && stage > progress.cleared
  const points = battle.won ? 2 + stage * 2 : 2
  const drop = (): Quality => first ? trail.first : rng() * 100 < trail.chance ? trail.rare : trail.common
  const loot = battle.won ? grantLoot(s, drop(), rng) : undefined
  s.trainingPoints += points
  s.actionPoints--
  progress.runs++
  if (first) progress.cleared = stage
  return { ...battle, party, trail, first, points, loot }
}
