import { describe, expect, it } from 'vitest'
import { consumables } from '../src/data/consumables'
import { mapStats } from '../src/data/players'
import { expeditionParty, runExpedition, trails } from '../src/engine/expedition'
import { equip, items } from '../src/engine/loadout'
import { createInitialGameState } from '../src/engine/protagonist'
import { migrateGameState, serializeGameState } from '../src/engine/saveManager'
import { advanceWeek, schedulePracticeMatch } from '../src/engine/seasonEngine'
import type { GameState } from '../src/engine/types'

const team = () => createInitialGameState('normal', '绿野中学', '罗川', 'FW')
const steady = () => .5
const reload = (s: GameState) => migrateGameState(serializeGameState(s))
const player = (s: GameState, id: string) => s.roster.find(p => p.id === id)!
const resultIds = (s: GameState) => expeditionParty(s)!.members.map(m => m.player.id)

function checkRewards(before: GameState, after: GameState, result: ReturnType<typeof runExpedition>) {
  const inventory = { ...before.inventory }
  const supplies = { ...before.consumables }
  for (const item of result.loot) {
    if (item.kind === 'consumable') {
      expect(consumables.some(c => c.id === item.id)).toBe(true)
      supplies[item.id] = (supplies[item.id] ?? 0) + 1
    } else {
      expect(items.find(t => t.id === item.id)).toMatchObject({ quality: item.quality, kind: item.kind })
      inventory[item.id] = (inventory[item.id] ?? 0) + 1
    }
  }
  expect(after.inventory).toEqual(inventory)
  expect(after.consumables).toEqual(supplies)
  expect(after.actionPoints).toBe(before.actionPoints - 1)
  expect(after.expedition.runs).toBe(before.expedition.runs + 1)
  expect(after.funds - before.funds).toBe(result.funds)
  expect(after.trainingPoints - before.trainingPoints).toBe(result.points)
  expect(result.frames.at(-1)).toMatchObject({
    action: result.won ? 'finish' : 'retreat', lootCount: result.loot.length,
    points: result.points, funds: result.funds,
  })
}

describe('探险组队', () => {
  it('自动选出五人，排除受伤、禁赛和替补，刚好可用五人时仍可出发', () => {
    const s = team()
    const remaining = s.lineupIds.slice(0, 5)
    for (const [i, id] of s.lineupIds.slice(5).entries()) {
      const p = player(s, id)
      p.stats = mapStats(() => 100)
      if (i % 2) p.suspendedWeeks = 1
      else p.injuryWeeks = 1
    }
    for (const id of s.benchIds) player(s, id).stats = mapStats(() => 120)
    expect(resultIds(s).sort()).toEqual(remaining.sort())
    const battle = runExpedition(s, 1, 0, steady)
    expect(battle.party.members.map(m => m.role)).toEqual(['前锋', '突击手', '守卫', '守门员', '支援'])
    player(s, remaining[0]).injuryWeeks = 1
    s.roster.push(structuredClone(player(s, remaining[1])))
    expect(expeditionParty(s)).toBeNull()
    const saved = serializeGameState(s)
    expect(() => runExpedition(s, 1, 1)).toThrow()
    expect(serializeGameState(s)).toBe(saved)
  })

  it('手动次序决定分工，预览不写档，出发后记住队员，下一次自动出发清除手动选择', () => {
    const s = team()
    const ids = s.lineupIds.slice(-5).reverse()
    const chosen = ids.slice()
    const saved = serializeGameState(s)
    const preview = expeditionParty(s, ids)!
    expect(preview.members.map(m => m.player.id)).toEqual(chosen)
    expect(serializeGameState(s)).toBe(saved)
    const battle = runExpedition(s, 1, 0, steady, ids)
    ids.reverse()
    expect(battle.party.members.map(m => m.player.id)).toEqual(chosen)
    expect(s.expedition.partyIds).toEqual(chosen)
    const loaded = reload(s)
    expect(loaded.expedition.partyIds).toEqual(chosen)
    const automatic = resultIds(loaded)
    expect(runExpedition(loaded, 1, 1, steady).party.members.map(m => m.player.id)).toEqual(automatic)
    expect(reload(loaded).expedition.partyIds).toBeUndefined()
  })

  it('失效的手动编队读档后提示重排，出发后清除提示，原通关进度不变', () => {
    const old = team()
    old.expedition = { cleared: 6, runs: 8, partyIds: [...old.lineupIds.slice(0, 4), 'departed'] }
    const s = reload(old)
    expect(s.expedition).toEqual({ cleared: 6, runs: 8, partyIds: null })
    expect(reload(s).expedition).toEqual(s.expedition)
    expect(runExpedition(s, 1, 8, steady).party.members).toHaveLength(5)
    expect(reload(s).expedition).toEqual({ cleared: 6, runs: 9 })
  })

  it('拒绝重复、陌生、替补、人数错误及预览后不可用的手动队员，不能默默改为自动或扣费', () => {
    const s = team()
    const ids = s.lineupIds.slice(0, 5)
    function denied(selection: string[]) {
      const saved = serializeGameState(s)
      expect(expeditionParty(s, selection)).toBeNull()
      expect(() => runExpedition(s, 1, 0, steady, selection)).toThrow()
      expect(serializeGameState(s)).toBe(saved)
    }
    for (const id of [ids[0], 'ghost', s.benchIds[0]]) denied([...ids.slice(0, 4), id])
    for (const count of [0, 4, 6]) denied(s.lineupIds.slice(0, count))
    expect(expeditionParty(s, ids)).not.toBeNull()
    const p = player(s, ids[0])
    p.injuryWeeks = 1
    denied(ids)
    p.injuryWeeks = 0
    p.suspendedWeeks = 1
    denied(ids)
  })

  it('装备会提高前锋能力，自动分配与六选五所有手动组合的最高分一致', () => {
    const s = team()
    const pool = s.lineupIds.slice(0, 6)
    for (const id of s.lineupIds.slice(6)) player(s, id).suspendedWeeks = 1
    const ids = resultIds(s)
    const preview = expeditionParty(s, ids)!
    const before = expeditionParty(s)!.power
    const base = player(s, ids[0]).stats.shooting
    equip(s, ids[0], 'shot-R')
    const equipped = expeditionParty(s, ids)!
    expect(equipped.members[0].power).toBeGreaterThan(preview.members[0].power)
    expect(equipped.attack).toBeGreaterThan(preview.attack)
    expect(player(s, ids[0]).stats.shooting).toBe(base)
    // Independent exhaustive check for a versatile player competing for multiple roles.
    function best(chosen: string[]): number {
      if (chosen.length === 5) return expeditionParty(s, chosen)!.power
      return Math.max(...pool.filter(id => !chosen.includes(id)).map(id => best([...chosen, id])))
    }
    expect(expeditionParty(s)!.power).toBe(best([]))
    expect(expeditionParty(s)!.power).toBeGreaterThanOrEqual(before)
  })
})

describe('行进、战斗与结算', () => {
  it('旧三关顺序与首通品质不变，十二关均有独立首领，推荐战力可逐关通关并存取', () => {
    expect(trails.length).toBeGreaterThanOrEqual(12)
    expect(new Set(trails.map(t => t.name)).size).toBe(trails.length)
    expect(new Set(trails.map(t => t.foes[2])).size).toBe(trails.length)
    expect(trails.slice(0, 3).map(t => [t.name, t.first])).toEqual([
      ['青苔林道', 'R'], ['赤岩峡谷', 'SR'], ['星落雪峰', 'SSR'],
    ])
    let s = team()
    for (const [i, trail] of trails.entries()) {
      if (s.actionPoints === 0) advanceWeek(s, steady)
      for (const p of s.roster) p.stats = mapStats(() => trail.recommended)
      const before = structuredClone(s)
      const result = runExpedition(s, i + 1, i, steady)
      expect(result, trail.name).toMatchObject({ won: true, first: true })
      expect(result.loot.some(t => t.kind !== 'consumable' && t.quality === trail.first)).toBe(true)
      expect(result.loot.length).toBeGreaterThanOrEqual(4)
      expect(result.loot.length).toBeLessThanOrEqual(8)
      expect(result.nodes.some(n => n.kind === 'boss' && n.name === trail.foes[2])).toBe(true)
      expect(result.frames.at(-1)?.distance).toBe(100)
      checkRewards(before, s, result)
      const loaded = reload(s)
      expect(loaded.expedition).toMatchObject({ cleared: i + 1, runs: i + 1 })
      expect(loaded.inventory).toEqual(s.inventory)
      expect(loaded.consumables).toEqual(s.consumables)
      s = loaded
    }
  })

  it('普通新队首关行进，进度和已得物品单调递增，保留足球赛程且不能重复结算', () => {
    const s = team()
    schedulePracticeMatch(s, 'practice_1')
    const before = structuredClone(s)
    const result = runExpedition(s, 1, 0, steady)
    expect(result).toMatchObject({ won: true, first: true })
    expect(result.funds).toBeGreaterThan(0)
    expect(result.points).toBeGreaterThan(0)
    expect(result.frames[0]).toMatchObject({ action: 'walk', from: 0 })
    expect(result.frames.filter(f => f.action === 'walk').map(f => f.distance))
      .toEqual(result.nodes.map(n => n.distance))
    expect(result.frames.some(f => f.action === 'counter')).toBe(true)
    expect(result.frames.some(f => f.action === 'enter' && f.kind === 'boss')).toBe(true)
    let distance = 0, count = 0, hp = result.party.health
    for (const frame of result.frames) {
      expect(frame.duration).toBeGreaterThan(0)
      expect(Number.isInteger(frame.distance)).toBe(true)
      expect(frame.distance).toBeGreaterThanOrEqual(distance)
      expect(frame.distance).toBeLessThanOrEqual(100)
      if (frame.action === 'walk') expect(frame.from).toBe(distance)
      else expect(frame.distance).toBe(distance)
      if (frame.action === 'counter') hp -= frame.amount
      if (frame.action === 'heal') hp += frame.amount
      expect(frame.health).toBe(hp)
      expect(hp).toBeLessThanOrEqual(result.party.health)
      expect(frame.lootCount).toBeGreaterThanOrEqual(count)
      expect(frame.lootCount).toBeLessThanOrEqual(result.loot.length)
      if (frame.action !== 'loot') expect(frame.lootCount).toBe(count)
      distance = frame.distance
      count = frame.lootCount
    }
    expect(result.frames.at(-1)?.enemy).toBe(0)
    checkRewards(before, s, result)
    expect(s).toMatchObject({ pendingMatch: before.pendingMatch, playedThisWeek: false, roster: before.roster })
    const loaded = reload(s)
    const saved = serializeGameState(loaded)
    expect(() => runExpedition(loaded, 1, 0)).toThrow('已结算')
    expect(serializeGameState(loaded)).toBe(saved)
  })

  it('v1.1.0 已通三关的存档保留本周 AP 和物品，重游不给首通奖励，直接解锁第四关', () => {
    const old = team()
    old.actionPoints = 2
    old.expedition = { cleared: 3, runs: 17 }
    old.inventory['pads-SSR'] = 2
    old.consumables.tea = 1
    for (const p of old.roster) p.stats = mapStats(() => 100)
    const s = reload(old)
    expect(s.expedition).toEqual(old.expedition)
    expect(s.actionPoints).toBe(2)
    expect(s.inventory).toEqual(old.inventory)
    expect(s.consumables).toEqual(old.consumables)
    const replay = runExpedition(s, 3, 17, steady)
    expect(replay).toMatchObject({ first: false, won: true })
    expect(replay.loot.some(t => t.quality === 'SR')).toBe(true)
    expect(s.expedition.cleared).toBe(3)
    expect(runExpedition(s, 4, 18, steady)).toMatchObject({ first: true, won: true })
    expect(reload(s)).toMatchObject({ actionPoints: 0, expedition: { cleared: 4, runs: 19 } })
  })

  it('重游依然保底三件，随机事件可获取装备、技能和消耗品，同一物品多次掉落按数量入库', () => {
    const s = team()
    s.expedition = { cleared: 1, runs: 1 }
    const events = new Set<string>()
    const kinds = new Set<string>()
    for (const roll of [0, .12, .25, .4, .5, .65, .8, .999]) {
      const before = structuredClone(s)
      const result = runExpedition(s, 1, s.expedition.runs, () => roll)
      expect(result).toMatchObject({ won: true, first: false })
      expect(result.loot.length).toBeGreaterThanOrEqual(3)
      expect(result.loot.length).toBeLessThanOrEqual(8)
      for (const frame of result.frames) events.add(frame.kind)
      for (const item of result.loot) kinds.add(item.kind)
      checkRewards(before, s, result)
    }
    expect([...events]).toEqual(expect.arrayContaining(['mob', 'elite', 'camp', 'chest', 'boss']))
    expect([...kinds]).toEqual(expect.arrayContaining(['gear', 'skill', 'consumable']))
    expect(s.expedition.cleared).toBe(1)
  })

  it('同一掉落条件下首领重游保底两件，首通额外一件，极限掉落不越过八件', () => {
    const s = team()
    const first = runExpedition(s, 1, 0, () => 0)
    const replay = runExpedition(s, 1, 1, () => 0)
    for (const result of [first, replay]) {
      expect(result.won).toBe(true)
      const previous = result.frames.find(f => f.kind === 'boss' && f.action === 'enter')!.lootCount
      expect(result.loot.length - previous).toBe(result.first ? 3 : 2)
    }
    expect(first.loot).toHaveLength(8)
    expect(first.loot.slice(0, -1)).toEqual(replay.loot)
    expect(replay.loot.some(t => t.quality === 'SR')).toBe(true)
  })

  it('首战全队倒下只扣一次 AP，未达到终点不发物品、不解锁', () => {
    const s = team()
    for (const p of s.roster) p.stats = mapStats(() => 1)
    const before = structuredClone(s)
    const result = runExpedition(s, 1, 0, steady)
    expect(result).toMatchObject({ won: false, first: false, loot: [], points: 2, funds: 0 })
    expect(result.frames.at(-1)?.health).toBe(0)
    expect(result.frames.every(f => f.distance < 100)).toBe(true)
    expect(s.expedition.cleared).toBe(0)
    checkRewards(before, s, result)
  })

  it('首领战超时撤退保留途中所得，未完成时不发首通奖励，重试通关后仍有首通奖励', () => {
    const s = team()
    for (const p of s.roster) p.stats = mapStats(k => k === 'shooting' || k === 'speed' ? 15 : 100)
    const before = structuredClone(s)
    const result = runExpedition(s, 1, 0, steady)
    expect(result.won).toBe(false)
    expect(result.first).toBe(false)
    expect(result.reason).toContain('六回合')
    expect(result.frames.filter(f => f.kind === 'boss' && f.action === 'kick')).toHaveLength(6)
    expect(result.frames.at(-1)?.health).toBeGreaterThan(0)
    expect(result.frames.at(-1)?.distance).toBeLessThan(100)
    expect(result.loot.length).toBeGreaterThan(0)
    expect(result.loot.length).toBe(result.frames.find(f => f.kind === 'boss')!.lootCount)
    checkRewards(before, s, result)
    expect(s.expedition).toMatchObject({ cleared: 0, runs: 1 })
    for (const p of s.roster) p.stats = mapStats(() => 100)
    expect(runExpedition(s, 1, 1, steady)).toMatchObject({ won: true, first: true })
  })

  it('途中模拟报错时不留下半笔奖励或扣掉 AP，原出发序号可以重用', () => {
    const s = team()
    const before = serializeGameState(s)
    let calls = 0
    const interrupted = () => {
      if (++calls === 10) throw new Error('模拟中断')
      return 0
    }
    expect(() => runExpedition(s, 1, 0, interrupted)).toThrow('模拟中断')
    expect(serializeGameState(s)).toBe(before)
    expect(runExpedition(s, 1, 0, steady).won).toBe(true)
  })

  it('锁定关卡、无效编号、AP 不足和毕业后均拒绝出发且未改变原状态', () => {
    const s = team()
    function denied(stage: number) {
      const saved = serializeGameState(s)
      expect(() => runExpedition(s, stage, 0)).toThrow()
      expect(serializeGameState(s)).toBe(saved)
    }
    for (const n of [-1, 0, 1.5, 2, 12, trails.length + 1, NaN]) denied(n)
    s.actionPoints = 0
    denied(1)
    s.actionPoints = 1
    s.completed = true
    denied(1)
  })
})
