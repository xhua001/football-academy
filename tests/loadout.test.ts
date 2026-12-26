import {describe,expect,it} from 'vitest'
import {makePlayer} from '../src/data/players'
import {generateRivalSquad,rivals} from '../src/data/rivals'
import {
  applyAutoEquipTeam, autoEquipPlayer, claimItemMilestone, craftAllExactUpgrades,
  craftExactUpgrade, craftRandomUpgrade, equip, equippedPlayer, grantLoot, items,
  loadoutResonance, previewAutoEquipTeam, previewBatchExactCraft, previewSellRedundant,
  sellInventoryItem, sellRedundantItems, skillLimit, unequip, unequipAll,
} from '../src/engine/loadout'
import {createMatch,effectiveLineup,tickMatch} from '../src/engine/matchEngine'
import {createInitialGameState,effectiveStats} from '../src/engine/protagonist'
import {migrateGameState,serializeGameState} from '../src/engine/saveManager'
import {advanceWeek,recruitPlayerFromOffer,schedulePracticeMatch} from '../src/engine/seasonEngine'
import {useConsumable} from '../src/engine/progressionEngine'

const fresh=()=>createInitialGameState('normal','明德中学','江山','FW')
const reload=(s:ReturnType<typeof fresh>)=>migrateGameState(serializeGameState(s))
const skills=items.filter(t=>t.kind==='skill').map(t=>t.id)

describe('球员装配和球队库存',()=>{
  it.each([['R',3],['SR',5],['SSR',10]] as const)('%s 的 %i 个技能位和三个装备位各自独立',(q,limit)=>{
    const s=fresh(),p=s.roster[0]
    p.quality=q
    p.traits=['finisher','playmaker']
    expect(skillLimit(q)).toBe(limit)
    s.inventory=Object.fromEntries(items.map(t=>[t.id,2]))
    for(const id of ['boots-R','pads-SR','band-SSR',...skills.slice(0,limit)])equip(s,p.id,id)
    expect(p.loadout).toHaveLength(3+limit)
    const before=structuredClone(s)
    expect(()=>equip(s,p.id,skills[0])).toThrow()
    expect(()=>equip(s,p.id,skills[limit])).toThrow()
    expect(()=>equip(s,p.id,skills[limit],'boots-R')).toThrow()
    expect(()=>equip(s,p.id,'boots-SSR','pads-SR')).toThrow()
    expect(s).toEqual(before)
    equip(s,p.id,skills[limit],skills[0])
    equip(s,p.id,'boots-SSR')
    expect(s.inventory[skills[0]]).toBe(2)
    expect(s.inventory['boots-R']).toBe(2)
    expect(p.loadout).toHaveLength(3+limit)
    expect(reload(s)).toEqual(s)
  })

  it('加成进入首发与开赛快照，卸下后基础值不变，重读空背包不发新物品',()=>{
    const s=fresh(),p=s.roster[0]
    const base=structuredClone(p.stats)
    schedulePracticeMatch(s,rivals.find(r=>r.tier==='practice')!.id)
    const before=createMatch(s)
    for(const id of Object.keys(s.inventory))equip(s,p.id,id)
    expect(reload(s).inventory).toEqual({})
    expect(effectiveStats(p,p.position).speed).toBe(base.speed+2)
    const after=createMatch(s)
    const speed=(m:typeof after)=>effectiveLineup(m).find(t=>t.id===p.id)!.stats.speed
    expect(speed(after)).toBeGreaterThan(speed(before))
    for(const id of [...p.loadout!])unequip(s,p.id,id)
    expect(()=>unequip(s,p.id,'shot-R')).toThrow()
    expect(speed(after)).toBeGreaterThan(speed(before))
    expect(speed(createMatch(s))).toBe(speed(before))
    expect(p.stats).toEqual(base)
    expect(s.inventory).toEqual(fresh().inventory)
  })

  it('升品立即扩容，旧特技保持独立，探险掉落可入库和装配',()=>{
    const s=fresh(),p=s.roster[0]
    s.consumables.feast_sr=1
    useConsumable(s,'feast_sr',p.id)
    expect(skillLimit(p.quality)).toBe(5)
    for(const q of ['R','SR','SSR'] as const){
      for(const roll of [0,.999]){
        const item=grantLoot(s,q,()=>roll)
        expect(item.quality).toBe(q)
        equip(s,p.id,item.id)
      }
    }
    // save-R(+2) + save-SR(+4) + save-SSR(+7) = 13, plus 3-tier GK mastery resonance(+5) = 18
    expect(equippedPlayer(p).stats.gk).toBe(p.stats.gk+18)
    expect(loadoutResonance(p).skillMasteries).toEqual([
      { stat: 'gk', tier: 3, name: '守门大成 III', bonus: 5 },
    ])
    expect(equippedPlayer(p).stats.speed).toBe(p.stats.speed+7)
    expect(p.traits).toEqual([])
  })

  it('学年交替与满员替换退还离队者物品，失败替换不退还',()=>{
    const s=fresh()
    const senior=s.roster.find(p=>p.grade===3)!
    const chooseParty=(id:string)=>[id,...s.roster.filter(p=>p.id!==id).slice(0,4).map(p=>p.id)]
    s.expedition={cleared:7,runs:10,partyIds:chooseParty(senior.id)}
    equip(s,senior.id,'shot-R')
    equip(s,'captain','boots-R')
    s.week=52
    advanceWeek(s)
    expect(reload(s).expedition).toEqual({cleared:7,runs:10,partyIds:null})
    expect(s.inventory['shot-R']).toBe(1)
    expect(s.inventory['boots-R']).toBeUndefined()
    while(s.roster.length<28)s.roster.push(makePlayer('reserve'+s.roster.length,'替补','GK',35,1))
    const outgoing=s.roster[1]
    s.expedition.partyIds=chooseParty(outgoing.id)
    equip(s,outgoing.id,'shot-R')
    const rivalId='school_league_1'
    const candidates=generateRivalSquad(rivalId).slice(0,3)
    s.pendingRecruit={tier:'school_league',rivalId,candidates}
    expect(()=>recruitPlayerFromOffer(s,candidates[0].id,'captain')).toThrow()
    expect(s.expedition.partyIds).toContain(outgoing.id)
    expect(s.inventory['shot-R']).toBeUndefined()
    recruitPlayerFromOffer(s,candidates[0].id,outgoing.id)
    expect(s.expedition.partyIds).toBeNull()
    expect(s.inventory['shot-R']).toBe(1)
    expect(s.roster[0].loadout).toEqual(['boots-R'])
    expect(reload(s)).toEqual(s)
  })

  it('兼容没有新字段的存档，异常库存和槽位只修复一次',()=>{
    const raw={roster:fresh().roster,week:4,actionPoints:1}
    const old=migrateGameState(raw)
    expect(old.inventory).toEqual(fresh().inventory)
    expect(old.expedition).toEqual({cleared:0,runs:0})
    raw.roster[0].loadout=['boots-R','boots-R','boots-SR','unknown',...skills.slice(0,4)]
    const fixed=migrateGameState({...raw,inventory:{'band-R':-1,missing:1},expedition:{cleared:999,runs:-9}})
    expect(fixed.roster[0].loadout).toEqual(['boots-R',...skills.slice(0,3)])
    expect(fixed.inventory).toEqual({'boots-SR':1,[skills[3]]:1})
    expect(fixed.expedition).toEqual({cleared:12,runs:12})
    expect(fixed.discoveredItems).toContain('boots-R')
    expect(fixed.discoveredItems).toContain('boots-SR')
    expect(reload(fixed)).toEqual(fixed)
    expect(raw.roster[0].loadout).toHaveLength(8)
  })
})

function totalItemCounts(s: ReturnType<typeof fresh>) {
  const counts: Record<string, number> = {}
  for (const [id, n] of Object.entries(s.inventory)) counts[id] = (counts[id] ?? 0) + n
  for (const p of s.roster) {
    for (const id of p.loadout ?? []) counts[id] = (counts[id] ?? 0) + 1
  }
  return counts
}

describe('v1.3.0 装备工坊、共鸣、一键配装与图鉴', () => {
  it('L-1: 同名 3 合 1 定向升品与批量定向升品，同步点亮图鉴', () => {
    const s = fresh()
    s.inventory = { 'boots-R': 9, 'shot-R': 4, 'shot-SR': 2, 'pads-SSR': 3 }
    const r1 = craftExactUpgrade(s, 'boots-R', 1)
    expect(r1.to).toBe('boots-SR')
    expect(s.inventory['boots-R']).toBe(6)
    expect(s.inventory['boots-SR']).toBe(1)
    expect(s.discoveredItems).toContain('boots-SR')
    expect(() => craftExactUpgrade(s, 'pads-SSR')).toThrow()
    expect(() => craftExactUpgrade(s, 'shot-SR')).toThrow()

    // 批量定向合成保留 1 件：boots-R 剩余 6 -> 可合 1 次(留3? wait 6-1=5 -> 1次余3); shot-R 4-1=3 -> 1次得 shot-SR -> shot-SR 变 3 -> 留1余2不合
    const preview = previewBatchExactCraft(s, 1)
    expect(preview).toEqual([
      { from: 'boots-R', to: 'boots-SR', consumed: 3, produced: 1 },
      { from: 'shot-R', to: 'shot-SR', consumed: 3, produced: 1 },
    ])
    const batch = craftAllExactUpgrades(s, 1)
    expect(batch.totalProduced).toBe(2)
    expect(s.inventory['boots-R']).toBe(3)
    expect(s.inventory['shot-R']).toBe(1)
    expect(s.inventory['shot-SR']).toBe(3)
    // 不留备份再批量合成，3×shot-SR 升为 1×shot-SSR，3×boots-R 升为 boots-SR (总3个) 并级联升为 boots-SSR!
    const cascade = craftAllExactUpgrades(s, 0)
    expect(cascade.steps.some(st => st.to === 'boots-SSR')).toBe(true)
    expect(cascade.steps.some(st => st.to === 'shot-SSR')).toBe(true)
    expect(s.inventory['boots-SSR']).toBe(1)
    expect(s.inventory['shot-SSR']).toBe(1)
  })

  it('L-2: 任意 3 件同品质随机合成高阶，同类别定向产出并拦截混品质', () => {
    const s = fresh()
    s.inventory = { 'boots-R': 2, 'pads-R': 1, 'shot-R': 2, 'pass-R': 1, 'band-SR': 1 }
    expect(() => craftRandomUpgrade(s, ['boots-R', 'pads-R', 'band-SR'])).toThrow()
    expect(() => craftRandomUpgrade(s, ['boots-R', 'boots-R', 'boots-R'])).toThrow()
    const g = craftRandomUpgrade(s, ['boots-R', 'boots-R', 'pads-R'], () => 0.5)
    expect(g.item.kind).toBe('gear')
    expect(g.item.quality).toBe('SR')
    expect(s.inventory['boots-R']).toBeUndefined()
    expect(s.inventory['pads-R']).toBeUndefined()

    const sk = craftRandomUpgrade(s, ['shot-R', 'shot-R', 'pass-R'], () => 0)
    expect(sk.item.kind).toBe('skill')
    expect(sk.item.quality).toBe('SR')
    expect(s.discoveredItems).toContain(sk.item.id)
  })

  it('L-3: 单件出售与一键出售冗余（默认保留 1 件防误卖）', () => {
    const s = fresh()
    const baseFunds = s.funds
    s.inventory = { 'boots-R': 4, 'shot-R': 1, 'pads-SR': 3, 'band-SSR': 2 }
    const one = sellInventoryItem(s, 'band-SSR', 1)
    expect(one.fundsGained).toBe(3500)
    expect(s.inventory['band-SSR']).toBe(1)

    const prev = previewSellRedundant(s, 'SR', 1)
    expect(prev.soldCount).toBe(5) // 3×boots-R + 2×pads-SR
    expect(prev.fundsGained).toBe(3 * 400 + 2 * 1200)
    const sold = sellRedundantItems(s, 'SR', 1)
    expect(sold.fundsGained).toBe(3600)
    expect(s.inventory).toEqual({ 'boots-R': 1, 'shot-R': 1, 'pads-SR': 1, 'band-SSR': 1 })
    expect(s.funds).toBe(baseFunds + 3500 + 3600)
    expect(() => sellRedundantItems(s, 'SR', 1)).toThrow()
  })

  it('L-4: 装备三件套共鸣与技能二/三阶专精共鸣，冠军三件套减缓比赛耗体 8% 且不改基础值', () => {
    const s = fresh(), p = s.roster[0]
    p.quality = 'SSR'
    const rawBase = structuredClone(p.stats)
    s.inventory = {
      'boots-R': 1, 'pads-SR': 1, 'band-SSR': 1,
      'boots-SR': 1, 'boots-SSR': 1, 'pads-SSR': 1,
      'shot-R': 1, 'shot-SR': 1, 'shot-SSR': 1,
    }
    equip(s, p.id, 'boots-R')
    equip(s, p.id, 'pads-SR')
    equip(s, p.id, 'band-SSR')
    // 最低品质 R -> 校队三件套 全属性 +1
    expect(loadoutResonance(p).gearSet).toMatchObject({ tier: 'R', allStatBonus: 1, staminaSaveRate: 0 })
    expect(equippedPlayer(p).stats.passing).toBe(rawBase.passing + 1)

    // 换上 boots-SR -> 最低品质 SR -> 精英三件套 全属性 +2
    equip(s, p.id, 'boots-SR')
    expect(loadoutResonance(p).gearSet).toMatchObject({ tier: 'SR', allStatBonus: 2 })

    // 换上 boots-SSR + pads-SSR -> 冠军三件套 全属性 +4, staminaSaveRate = 0.08
    equip(s, p.id, 'boots-SSR')
    equip(s, p.id, 'pads-SSR')
    expect(loadoutResonance(p).gearSet).toMatchObject({ tier: 'SSR', allStatBonus: 4, staminaSaveRate: 0.08 })

    // 装备 2 本射门技能 -> 二阶专精 +2；装第 3 本 -> 三阶大成 +5
    equip(s, p.id, 'shot-R')
    equip(s, p.id, 'shot-SR')
    expect(loadoutResonance(p).skillMasteries).toEqual([{ stat: 'shooting', tier: 2, name: '射门专精 II', bonus: 2 }])
    expect(equippedPlayer(p).stats.shooting).toBe(rawBase.shooting + 2 + 4 + 4 + 2)
    equip(s, p.id, 'shot-SSR')
    expect(loadoutResonance(p).skillMasteries).toEqual([{ stat: 'shooting', tier: 3, name: '射门大成 III', bonus: 5 }])
    expect(equippedPlayer(p).stats.shooting).toBe(rawBase.shooting + 2 + 4 + 7 + 4 + 5)
    expect(p.stats).toEqual(rawBase)

    // 验证冠军三件套在比赛中的 -8% 耗体生效
    const s2 = structuredClone(s)
    unequipAll(s2)
    s2.roster[0].stats.stamina = p.stats.stamina + 11 // 补齐相同有效体能，仅隔离 -8% 套装减耗
    schedulePracticeMatch(s, rivals.find(r => r.tier === 'practice')!.id)
    schedulePracticeMatch(s2, rivals.find(r => r.tier === 'practice')!.id)
    const mWithSet = createMatch(s, () => 0.99)
    const mNoSet = createMatch(s2, () => 0.99)
    for (let i = 0; i < 20; i++) {
      tickMatch(mWithSet, () => 0.99)
      tickMatch(mNoSet, () => 0.99)
    }
    expect(mWithSet.fatigue[p.id]).toBeLessThan(mNoSet.fatigue[p.id])
    expect(mWithSet.fatigue[p.id]).toBeCloseTo(mNoSet.fatigue[p.id] * 0.92, 5)
  })

  it('L-5: 单人与首发 11 人一键智能配装严格保持物品总数守恒且提升战力', () => {
    const s = fresh()
    s.inventory = Object.fromEntries(items.map(d => [d.id, 4]))
    const beforeCounts = totalItemCounts(s)
    // 预览不修改原状态
    const snap = structuredClone(s)
    const preview = previewAutoEquipTeam(s)
    expect(s).toEqual(snap)
    expect(preview.afterAvgOvr).toBeGreaterThan(preview.beforeAvgOvr)
    expect(preview.afterResonanceCount).toBeGreaterThan(0)

    const applied = applyAutoEquipTeam(s)
    expect(applied.afterAvgOvr).toBe(preview.afterAvgOvr)
    expect(totalItemCounts(s)).toEqual(beforeCounts)
    // 校验每个球员满足槽位与唯一性约束
    for (const p of s.roster) {
      const held = p.loadout ?? []
      expect(new Set(held).size).toBe(held.length)
      const skillCount = held.filter(id => items.find(i => i.id === id)!.kind === 'skill').length
      expect(skillCount).toBeLessThanOrEqual(skillLimit(p.quality))
    }

    // 单人一键配装守恒
    autoEquipPlayer(s, s.roster[0].id)
    expect(totalItemCounts(s)).toEqual(beforeCounts)

    // 全队一键卸下全部回收入背包
    unequipAll(s)
    expect(s.roster.every(p => !p.loadout)).toBe(true)
    expect(totalItemCounts(s)).toEqual(beforeCounts)
  })

  it('L-6: 27 种物品图鉴追踪、旧档自动补齐与 4 档里程碑幂等领取', () => {
    const s = fresh()
    expect(s.discoveredItems).toEqual(['boots-R', 'shot-R', 'pass-R'])
    expect(() => claimItemMilestone(s, 9)).toThrow()

    // 点亮 27 种全图鉴
    s.inventory = Object.fromEntries(items.map(d => [d.id, 1]))
    const migrated = migrateGameState(serializeGameState({ ...s, discoveredItems: undefined, claimedItemMilestones: undefined }))
    expect(migrated.discoveredItems).toHaveLength(27)

    const funds0 = migrated.funds
    const tp0 = migrated.trainingPoints
    claimItemMilestone(migrated, 9)
    expect(() => claimItemMilestone(migrated, 9)).toThrow()
    claimItemMilestone(migrated, 18)
    claimItemMilestone(migrated, 24)
    claimItemMilestone(migrated, 27)
    expect(migrated.funds).toBe(funds0 + 8000 + 20000 + 45000 + 100000)
    expect(migrated.trainingPoints).toBe(tp0 + 25 + 60 + 120 + 200)
    expect(migrated.consumables.recovery).toBe(3)
    expect(migrated.consumables.feast_sr).toBe(1)
    expect(migrated.consumables.feast_ssr).toBe(1)
    expect(migrated.badges).toContain('item_master')
    expect(reload(migrated)).toEqual(migrated)
  })
})
