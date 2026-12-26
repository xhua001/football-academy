import { describe, expect, it } from 'vitest'
import { mapStats } from '../src/data/players'
import {
  runTowerExpedition, towerMilestoneReward, towerTrailForFloor, towerUnlocked, trails,
} from '../src/engine/expedition'
import { createInitialGameState } from '../src/engine/protagonist'
import { migrateGameState, serializeGameState } from '../src/engine/saveManager'
import {
  canRunScout, dismissScoutOffer, runScout, signScoutCandidate, trainableTraitIds,
  trainPlayerTrait, traitStudyCost,
} from '../src/engine/scoutingEngine'

describe('v1.6 校园球探与特招中心', () => {
  it('S-1: 3 档球探校验门槛与费用、支持位置定向与保底品质、3 选 1 签约与 28 人保护队长替换', () => {
    const s = createInitialGameState('normal', '晨光高中', '林辰', 'MF')
    expect(canRunScout(s, 'city').ok).toBe(false)
    expect(canRunScout(s, 'elite').ok).toBe(false)
    expect(canRunScout(s, 'campus').ok).toBe(true)

    // 1) 校内海选定向 GK
    const fundsBefore = s.funds
    const apBefore = s.actionPoints
    const offer1 = runScout(s, 'campus', 'GK', () => 0.4)
    expect(s.funds).toBe(fundsBefore - 6000)
    expect(s.actionPoints).toBe(apBefore - 1)
    expect(offer1.candidates).toHaveLength(3)
    expect(offer1.candidates.every(c => c.position === 'GK')).toBe(true)
    // Cannot run another scout while offer is pending
    expect(() => runScout(s, 'campus')).toThrow('试训名单')
    dismissScoutOffer(s)
    expect(s.pendingScoutOffer).toBeNull()

    // 2) 市级青训保底 ≥1 SR+ (even with high rolls)
    s.reputation = 40
    const offer2 = runScout(s, 'city', 'FW', () => 0.99)
    expect(offer2.candidates.every(c => c.position === 'FW')).toBe(true)
    expect(offer2.candidates.some(c => c.quality === 'SR' || c.quality === 'SSR')).toBe(true)
    const sizeBefore = s.roster.length
    const signed = signScoutCandidate(s, offer2.candidates[2].id)
    expect(s.roster).toHaveLength(sizeBefore + 1)
    expect(s.roster.some(p => p.id === signed.id)).toBe(true)
    expect(s.pendingScoutOffer).toBeNull()

    // 3) 名校特招全员 SR+ 且在 28 人满员时保护队长并退还离队者装备
    s.reputation = 150
    s.funds = 100000
    while (s.roster.length < 28) {
      s.roster.push({ ...s.roster[1], id: 'fill-' + s.roster.length, name: '补员' + s.roster.length })
    }
    const departed = s.roster.find(p => p.id === 'fill-27')!
    departed.loadout = ['boots-R']
    const bagBootsBefore = s.inventory['boots-R'] ?? 0

    const offer3 = runScout(s, 'elite', 'any', () => 0.2)
    expect(offer3.candidates.every(c => c.quality === 'SR' || c.quality === 'SSR')).toBe(true)
    const captainId = s.roster.find(p => p.isProtagonist)!.id
    expect(() => signScoutCandidate(s, offer3.candidates[0].id)).toThrow('28 人')
    expect(() => signScoutCandidate(s, offer3.candidates[0].id, captainId)).toThrow('非队长')

    signScoutCandidate(s, offer3.candidates[0].id, departed.id)
    expect(s.roster).toHaveLength(28)
    expect(s.roster.some(p => p.id === departed.id)).toBe(false)
    expect(s.roster.some(p => p.id === offer3.candidates[0].id)).toBe(true)
    expect(s.inventory['boots-R']).toBe(bagBootsBefore + 1)
  })
})

describe('v1.6 球员特技研修室', () => {
  it('S-2: 6 项常规特技自由习得与替换，严禁习得或覆写隐藏专属特技', () => {
    expect(trainableTraitIds).toHaveLength(6)
    const s = createInitialGameState('normal', '晨光高中', '华堂堂', 'FW')
    s.trainingPoints = 500
    s.actionPoints = 10

    const mate = s.roster.find(p => !p.isProtagonist)!
    mate.traits = []
    mate.level = 5 // 2 trait slots

    // Cannot learn exclusive traits
    expect(() => trainPlayerTrait(s, mate.id, 'goal_machine')).toThrow('常规研修')
    expect(() => trainPlayerTrait(s, mate.id, 'true_leader')).toThrow('常规研修')

    // Learn 2 regular traits
    trainPlayerTrait(s, mate.id, 'playmaker')
    expect(mate.traits).toEqual(['playmaker'])
    expect(s.trainingPoints).toBe(500 - traitStudyCost)
    expect(s.actionPoints).toBe(9)
    expect(() => trainPlayerTrait(s, mate.id, 'playmaker')).toThrow('已掌握')

    trainPlayerTrait(s, mate.id, 'stopper')
    expect(mate.traits).toEqual(['playmaker', 'stopper'])

    // Full at 2 slots -> requires replaceTraitId
    expect(() => trainPlayerTrait(s, mate.id, 'safe_hands')).toThrow('槽位已满')
    trainPlayerTrait(s, mate.id, 'safe_hands', 'stopper')
    expect(mate.traits).toEqual(['playmaker', 'safe_hands'])

    // Hidden protagonist has 2 exclusive traits at Lv.1 -> CANNOT replace exclusive traits!
    const hero = s.roster.find(p => p.isProtagonist)!
    expect(hero.traits).toEqual(['goal_machine', 'true_leader'])
    expect(() => trainPlayerTrait(s, hero.id, 'finisher', 'goal_machine')).toThrow('专属核心特技')
    expect(() => trainPlayerTrait(s, hero.id, 'finisher', 'true_leader')).toThrow('专属核心特技')

    // Reaching Lv.10 unlocks 3rd slot -> can add a regular trait cleanly
    hero.level = 10
    trainPlayerTrait(s, hero.id, 'finisher')
    expect(hero.traits).toEqual(['goal_machine', 'true_leader', 'finisher'])
  })
})

describe('v1.6 探险无尽试炼塔与存档兼容', () => {
  it('S-3: 12 关后解锁无尽塔，逐层升温与 65%–90% SSR 掉率，第 5/10 层首破奖励不重复发放', () => {
    const s = createInitialGameState('normal', '晨光高中', '林辰', 'FW')
    expect(towerUnlocked(s)).toBe(false)
    expect(() => runTowerExpedition(s, 1, 0, () => 0.5)).toThrow('12 条')

    s.expedition.cleared = trails.length
    expect(towerUnlocked(s)).toBe(true)
    expect(towerTrailForFloor(1)).toMatchObject({ recommended: 108, chance: 65, trait: '猛攻', visualStage: 1 })
    expect(towerTrailForFloor(13)).toMatchObject({ recommended: 156, visualStage: 1 })
    expect(towerTrailForFloor(30).chance).toBe(90)
    expect(towerMilestoneReward(4)).toBeNull()
    expect(towerMilestoneReward(5)?.consumableId).toBe('feast_sr')
    expect(towerMilestoneReward(10)).toMatchObject({ consumableId: 'feast_ssr', badge: 'tower_conqueror' })

    // Cannot skip straight to floor 2
    expect(() => runTowerExpedition(s, 2, 0, () => 0.5)).toThrow('前一层')

    // Strong team clears floors 1..5
    for (const p of s.roster) p.stats = mapStats(() => 180)
    for (let f = 1; f <= 5; f++) {
      s.actionPoints = 10
      const res = runTowerExpedition(s, f, s.expedition.runs, () => 0.4)
      expect(res.won).toBe(true)
      expect(res.floor).toBe(f)
      expect(s.expedition.towerBest).toBe(f)
      if (f === 5) {
        expect(res.milestoneBonus?.consumableId).toBe('feast_sr')
        expect(s.consumables.feast_sr).toBe(1)
      } else {
        expect(res.milestoneBonus).toBeNull()
      }
    }

    // Re-running floor 5 does NOT re-award milestone feast
    const feastBefore = s.consumables.feast_sr
    const replay = runTowerExpedition(s, 5, s.expedition.runs, () => 0.4)
    expect(replay.won).toBe(true)
    expect(replay.milestoneBonus).toBeNull()
    expect(s.consumables.feast_sr).toBe(feastBefore)
  })

  it('S-4: pendingScoutOffer 与 expedition.towerBest 存档往返完全一致且兼容旧存档', () => {
    const s = createInitialGameState('normal', '晨光高中', '林辰', 'FW')
    s.expedition.cleared = 12
    s.expedition.runs = 15
    s.expedition.towerBest = 7
    runScout(s, 'campus', 'DF', () => 0.3)

    const roundtrip = migrateGameState(serializeGameState(s))
    expect(roundtrip).toEqual(s)
    expect(roundtrip.expedition.towerBest).toBe(7)
    expect(roundtrip.pendingScoutOffer?.candidates).toHaveLength(3)

    // Legacy save without pendingScoutOffer or towerBest
    const legacy = JSON.parse(serializeGameState(s))
    delete legacy.pendingScoutOffer
    delete legacy.expedition.towerBest
    const migrated = migrateGameState(legacy)
    expect(migrated.pendingScoutOffer).toBeNull()
    expect(migrated.expedition.towerBest).toBeUndefined()
  })
})
