import { describe, expect, it } from 'vitest'
import { mapStats } from '../src/data/players'
import { expeditionParty, runExpedition, trails } from '../src/engine/expedition'
import { equip } from '../src/engine/loadout'
import { createInitialGameState } from '../src/engine/protagonist'
import { migrateGameState, serializeGameState } from '../src/engine/saveManager'

const team = () => createInitialGameState('normal', '绿野中学', '罗川', 'FW')
const steady = () => .5

describe('户外探险', () => {
  it('各项均衡达到推荐值时，三条路线在普通伤害下均可通过',()=>{
    const s=team()
    for(const [i,trail] of trails.entries()){
      for(const p of s.roster)p.stats=mapStats(()=>trail.recommended)
      expect(runExpedition(s,i+1,i,steady).won).toBe(true)
    }
  })

  it('a new team can beat the first trail, receive one item and keep its football schedule', () => {
    const s = team()
    s.pendingMatch = { id: 'test', tier: 'practice', year: 1, week: 1, round: 1, rivalId: 'practice_1' }
    const before = structuredClone(s)
    const result = runExpedition(s, 1, 0, steady)
    expect(result).toMatchObject({ won: true, first: true, points: 4, loot: { quality: 'R' } })
    expect(result.frames.filter(f => f.action === 'enter').map(f => f.wave)).toEqual([0, 1, 2])
    expect(result.frames.some(f => f.action === 'counter')).toBe(true)
    expect(result.frames.at(-1)?.enemy).toBe(0)
    const id = result.loot!.id
    expect(s.inventory).toEqual({ ...before.inventory, [id]: (before.inventory[id] ?? 0) + 1 })
    expect(s).toMatchObject({ actionPoints: before.actionPoints - 1, trainingPoints: before.trainingPoints + 4,
      expedition: { cleared: 1, runs: 1 }, pendingMatch: before.pendingMatch, playedThisWeek: false })
    expect(s.roster).toEqual(before.roster)
    const saved = serializeGameState(s)
    expect(() => runExpedition(s, 1, 0)).toThrow('已结算')
    expect(serializeGameState(s)).toEqual(saved)
  })

  it('persists unlocks and differentiates guaranteed first clears from repeat drops', () => {
    const s = team()
    for (const p of s.roster) p.stats = mapStats(() => 100)
    expect([1, 2, 3].map(n => runExpedition(s, n, n - 1, steady).loot?.quality)).toEqual(['R', 'SR', 'SSR'])
    const loaded = migrateGameState(serializeGameState(s))
    expect(loaded.expedition).toEqual({ cleared: 3, runs: 3 })
    expect(loaded.inventory).toEqual(s.inventory)
    loaded.actionPoints = 2
    expect(runExpedition(loaded, 3, 3, steady)).toMatchObject({ first: false, loot: { quality: 'SR' } })
    expect(runExpedition(loaded, 1, 4, () => 0)).toMatchObject({ first: false, loot: { quality: 'SR' } })
    expect(loaded.expedition).toEqual({ cleared: 3, runs: 5 })
  })

  it('charges once on retreat without unlocking a route or giving loot', () => {
    const s = team()
    for (const p of s.roster) p.stats = mapStats(() => 1)
    const before = structuredClone(s)
    const result = runExpedition(s, 1, 0, steady)
    expect(result).toMatchObject({ won: false, first: false, loot: undefined })
    expect(result.frames.at(-1)?.health).toBe(0)
    expect(s.inventory).toEqual(before.inventory)
    expect(s).toMatchObject({ expedition: { cleared: 0, runs: 1 }, actionPoints: before.actionPoints - 1, trainingPoints: before.trainingPoints + 2 })
  })

  it('ends a defensive stalemate after six rounds even with health left', () => {
    const s = team()
    for (const p of s.roster) p.stats = mapStats(k => k === 'shooting' || k === 'speed' ? 1 : 100)
    const result = runExpedition(s, 1, 0, steady)
    expect(result).toMatchObject({ won: false, reason: '六回合未击倒魔物' })
    expect(result.frames.filter(f => f.action === 'kick')).toHaveLength(6)
    expect(result.frames.at(-1)?.health).toBeGreaterThan(0)
    expect(s.expedition).toEqual({ cleared: 0, runs: 1 })
  })

  it('uses equipped stats and excludes injured, suspended and benched players', () => {
    const s = team()
    const striker = expeditionParty(s)!.members[0].player
    const attack = expeditionParty(s)!.attack
    equip(s, striker.id, 'shot-R')
    expect(expeditionParty(s)!.attack).toBeGreaterThan(attack)
    s.roster.find(p=>p.id===striker.id)!.injuryWeeks = 1
    const second = expeditionParty(s)!.members[0].player
    s.roster.find(p=>p.id===second.id)!.suspendedWeeks = 1
    const ids = expeditionParty(s)!.members.map(m => m.player.id)
    expect(new Set(ids).size).toBe(3)
    expect(ids.every(id => s.lineupIds.includes(id) && id !== striker.id && id !== second.id)).toBe(true)
  })

  it('给主力门将提升射门不会挤掉强攻队员并削弱全队',()=>{
    const s=team()
    for(const p of s.roster)p.stats=mapStats(()=>20)
    const [a,b,c]=s.lineupIds.map(id=>s.roster.find(p=>p.id===id)!)
    a.stats.shooting=a.stats.speed=60
    b.stats.shooting=b.stats.speed=59
    b.stats.gk=b.stats.defense=90
    c.stats.passing=c.stats.stamina=90
    expect(expeditionParty(s)?.power).toBe(80)
    equip(s,b.id,'shot-R')
    expect(expeditionParty(s)?.power).toBe(80)
    expect(expeditionParty(s)?.members[1].player.id).toBe(b.id)
  })

  it('rejects invalid routes, insufficient party, no AP and graduation before any mutations', () => {
    const s = team()
    function denied(stage: number) {
      const saved = serializeGameState(s)
      expect(() => runExpedition(s, stage, 0)).toThrow()
      expect(serializeGameState(s)).toEqual(saved)
    }
    for (const n of [-1, 0, 1.5, 2, 3, 4]) denied(n)
    s.actionPoints = 0
    denied(1)
    s.actionPoints = 1
    s.completed = true
    denied(1)
    s.completed = false
    s.lineupIds = s.lineupIds.slice(0, 2)
    denied(1)
  })
})
