import { describe, expect, it } from 'vitest'
import { facilities } from '../src/data/facilities'
import { coaches } from '../src/data/coaches'
import { assetSources, v2Assets } from '../src/data/assetManifest'
import { migrateGameState, serializeGameState } from '../src/engine/saveManager'
import { advanceWeekWithSummary } from '../src/engine/seasonEngine'
import { combos } from '../src/data/combos'
import { activities, sponsors } from '../src/data/sponsors'
import { consumables, rollDrop } from '../src/data/consumables'
import { makePlayer, mapStats } from '../src/data/players'
import { createInitialGameState } from '../src/engine/protagonist'
import { gainAffection } from '../src/engine/heroineEngine'
import {
  demolishFacility, detectActiveCombos, facilityDefinition, getCampusBonuses,
  getFacilityComboOpportunities, moveFacility, occupiedCells, placeFacility, upgradeFacility,
} from '../src/engine/campusEngine'
import { findPath } from '../src/engine/campusPathfinding'
import {
  adjustSatisfaction, applyWeeklyManagement, cancelSponsor,
  renewSponsor, runActivity, signSponsor, sponsorSlots, canRecruitCoach, recruitCoach, selectCoach, getActiveCoach,
} from '../src/engine/managementEngine'
import {
  allocateStat, buyConsumable, expNeed, gainExp, smartAllocate, train, previewTrain, useConsumable,
} from '../src/engine/progressionEngine'

function school() {
  const s = createInitialGameState('normal', '星河中学', '陈星', 'MF')
  s.facilities = []
  s.trainingPoints = 30
  s.reputation = 0
  return s
}

describe('campus footprints', () => {
  it('supports all 16 connected trios, excludes diagonals and sorts feasible previews first', () => {
    expect(facilities).toHaveLength(24)
    for (const group of ['football', 'fitness', 'life', 'support']) {
      expect(facilities.filter(f => f.category === group)).toHaveLength(6)
    }
    expect(combos).toHaveLength(16)
    for (const combo of combos) {
      const s = school()
      const [left, middle, right] = combo.requires
      const x = facilityDefinition(left).width
      const y = facilityDefinition(middle).height
      placeFacility(s, left, 0, 0)
      placeFacility(s, middle, x, 0)
      const first = getFacilityComboOpportunities(s.facilities)[0]
      expect(first.facility.id).toBe(right)
      expect(first.combos).toContain(combo)
      const edge = x + facilityDefinition(middle).width
      const b = placeFacility(s, right, edge, y)
      expect(detectActiveCombos(s.facilities)).toHaveLength(0)
      moveFacility(s, b.id, edge, 0)
      expect(detectActiveCombos(s.facilities)).toEqual([combo])
    }
  })

  it('uses every tile, forbids overlap and never charges for failed actions', () => {
    const s = school()
    const pitch = placeFacility(s, 'turf', 9, 10)
    expect(occupiedCells(pitch)).toHaveLength(6)
    const funds = s.funds
    expect(() => placeFacility(s, 'gym', 10, 11)).toThrow()
    expect(() => moveFacility(s, pitch.id, 10, 10)).toThrow()
    expect(() => placeFacility(s, 'gym', 1.5, 0)).toThrow()
    expect(s.funds).toBe(funds)
    moveFacility(s, pitch.id, 8, 10)
    upgradeFacility(s, pitch.id)
    upgradeFacility(s, pitch.id)
    expect(getCampusBonuses(s).trainingPoints).toBe(24)
    expect(() => upgradeFacility(s, pitch.id)).toThrow()
    demolishFacility(s, pitch.id)
    expect(s.facilities).toHaveLength(0)
    expect(s.actionPoints).toBe(10)
  })

  it('does not join disconnected copies or preview an impossible bridge', () => {
    const s = school()
    placeFacility(s, 'canteen', 0, 0)
    placeFacility(s, 'kiosk', 11, 11)
    expect(getFacilityComboOpportunities(s.facilities).every(r => !r.combos.length)).toBe(true)
    placeFacility(s, 'soup', 1, 0)
    placeFacility(s, 'soup', 11, 10)
    expect(detectActiveCombos(s.facilities)).toEqual([])
  })

  it('takes the shortest unobstructed path and forbids diagonal cutting through either corner', () => {
    const start = { x: 0, y: 0 }
    const end = { x: 1, y: 1 }
    const wall = { x: 1, y: 0 }
    const gap = { x: 0, y: 1 }
    expect(findPath(start, end)).toEqual([start, end])
    expect(findPath(start, end, [wall])).toEqual([start, gap, end])
    expect(findPath(start, end, [gap, wall])).toEqual([])
    expect(findPath(start, end, [end])).toEqual([])
    expect(findPath(start, start)).toEqual([start])
    expect(findPath(start, { x: 12, y: 0 })).toEqual([])
  })
})

describe('club budget', () => {
  it('limits slots and allows renewals during spring', () => {
    const s = school()
    expect(sponsors).toHaveLength(12)
    expect(sponsorSlots(s)).toBe(2)
    expect(() => signSponsor(s, 'drink')).toThrow()
    signSponsor(s, 'noodle')
    expect(() => signSponsor(s, 'noodle')).toThrow()
    signSponsor(s, 'copy')
    expect(() => signSponsor(s, 'sport')).toThrow()
    cancelSponsor(s, 'copy')
    expect(() => renewSponsor(s, 'noodle')).toThrow()
    s.week = 25
    renewSponsor(s, 'noodle')
    expect(s.sponsors[0].satisfaction).toBe(2)
    adjustSatisfaction(s, 'noodle', 10)
    expect(s.sponsors[0].satisfaction).toBe(3)
    s.reputation = 40
    expect(sponsorSlots(s)).toBe(3)
    s.reputation = 120
    expect(sponsorSlots(s)).toBe(4)
  })

  it('pays sponsors twelve times a year, deducts upkeep and restores fatigue', () => {
    const s = school()
    placeFacility(s, 'turf', 0, 0)
    signSponsor(s, 'noodle')
    s.roster[0].fatigue = 90
    const settlements: number[] = []
    for (let w = 1; w <= 52; w++) {
      s.week = w
      const before = s.funds
      const { income, upkeep, points } = applyWeeklyManagement(s)
      expect(s.funds).toBe(before + income - upkeep)
      expect(upkeep).toBeGreaterThan(0)
      if (points === 18) settlements.push(w)
    }
    expect(settlements).toEqual([4, 8, 13, 17, 21, 24, 29, 33, 38, 42, 46, 52])
    expect(s.roster[0].fatigue).toBe(0)
  })

  it('checks resources first and applies all eight activities with bond gains', () => {
    expect(activities).toHaveLength(8)
    for (const a of activities) {
      const s = school()
      s.actionPoints = 1
      runActivity(s, a.id)
      expect(s.heroines[a.heroine].affection).toBe(a.affection)
      expect(() => runActivity(s, a.id)).toThrow()
      expect(s.heroines[a.heroine].affection).toBe(a.affection)
    }
    const s = school()
    gainAffection(s, 'chen_zhiyao', 75)
    runActivity(s, 'interview')
    expect(s.reputation).toBe(30)
  })
})

describe('教练席与周报', () => {
  it('可选资源按制作清单映射，缺图可降级', () => {
    const paths = Object.values(v2Assets).flatMap(group => typeof group === 'string' ? [group] : Object.values(group))
    expect(new Set(paths).size).toBe(37)
    for (const path of paths) {
      expect(path).toMatch(/^\.\/assets\//)
      expect(assetSources(path).at(-1)).toMatch(/^data:image\/svg/)
    }
  })

  it('旧档、损坏的教练字段与新档往返', () => {
    const s = migrateGameState({ funds: 30000, week: 4 })
    expect(s.hiredCoachIds).toEqual(['default_pe'])
    expect(getActiveCoach(s)).toMatchObject({ id: 'default_pe', monthlySalary: 0 })
    recruitCoach(s, 'lu_zhenyue')
    expect(migrateGameState(serializeGameState(s))).toEqual(s)
    expect(migrateGameState({ hiredCoachIds: ['ghost', 'lu_zhenyue', 'lu_zhenyue'], activeCoachId: 'shen_qinghe' }))
      .toMatchObject({ hiredCoachIds: ['default_pe', 'lu_zhenyue'], activeCoachId: 'default_pe' })
  })

  it('逐档检查声望、费用和 AP，失败不扣款且不可重复招募', () => {
    expect(coaches).toHaveLength(9)
    for (const c of coaches.filter(c => c.tier)) {
      const s = school()
      s.reputation = c.requiredReputation - 1
      expect(canRecruitCoach(s, c.id)).toBe(false)
      expect(() => recruitCoach(s, c.id)).toThrow()
      s.reputation++
      s.funds = c.signingFee - 1
      expect(() => recruitCoach(s, c.id)).toThrow()
      s.funds++
      s.actionPoints = 0
      expect(() => recruitCoach(s, c.id)).toThrow()
      s.actionPoints = 1
      expect(canRecruitCoach(s, c.id)).toBe(true)
      recruitCoach(s, c.id)
      expect(s).toMatchObject({ funds: 0, actionPoints: 0, activeCoachId: c.id })
      s.actionPoints = 1
      s.funds = c.signingFee
      const before = serializeGameState(s)
      expect(() => recruitCoach(s, c.id)).toThrow()
      expect(() => selectCoach(s, 'missing')).toThrow()
      selectCoach(s, 'default_pe')
      selectCoach(s, c.id)
      expect(serializeGameState(s)).toBe(before)
    }
  })

  it('城市赛冠军与全国四强分别解锁名帅，升学不丢四强资格', () => {
    const s = school()
    s.trophies.push('city_cup')
    expect(canRecruitCoach(s, 'van_der_lin')).toBe(true)
    expect(canRecruitCoach(s, 'gao_yuanzhi')).toBe(false)
    s.cupBrackets.national_cup = { rounds: [['home', 'national_cup_1', 'national_cup_2', 'national_cup_3']], champion: null }
    expect(canRecruitCoach(s, 'gao_yuanzhi')).toBe(true)
    s.week = 52
    expect(advanceWeekWithSummary(s)).toMatchObject({ year: 1, week: 52, currentYear: 2, currentWeek: 1, newFreshmenCount: 4 })
    expect(canRecruitCoach(migrateGameState(s), 'gao_yuanzhi')).toBe(true)
  })

  it('仅支付在任月薪，周恢复、赞助与现金缺口均计入账单', () => {
    const s = school()
    s.reputation = 120
    recruitCoach(s, 'lu_zhenyue')
    recruitCoach(s, 'lin_jingming')
    signSponsor(s, 'noodle')
    const morale = s.roster[0].morale
    expect(applyWeeklyManagement(s).coachSalary).toBe(0)
    expect(s.roster[0].morale).toBe(morale + 8)
    selectCoach(s, 'lu_zhenyue')
    s.week = 4
    const before = s.funds
    const bill = advanceWeekWithSummary(s)
    expect(bill).toMatchObject({ monthEnd: true, sponsorIncome: 2200, coachSalary: 1200, income: 4700,
      netFunds: 3500, trainingPointsGained: 10, nextMilestone: { weeksAway: 1 } })
    expect(s.funds).toBe(before + bill.netFunds)
    selectCoach(s, 'lin_jingming')
    s.sponsors = []
    s.week = 8
    s.funds = 100
    expect(advanceWeekWithSummary(s)).toMatchObject({ coachSalary: 4500, salaryShortfall: 1900, netFunds: -100 })
    expect(s.funds).toBe(0)
  })

  it('周报准确反映考试、禁赛、待赛与期末奖励，不持有存档引用', () => {
    const s = school()
    s.week = 9
    s.roster.forEach(p => { p.fatigue = 20 })
    s.roster[0].academics = 40
    const report = advanceWeekWithSummary(s)
    expect(report).toMatchObject({ currentWeek: 10, examTriggered: true, suspendedNames: [s.roster[0].name],
      avgFatigueDelta: -14, pendingMatch: { tier: 'school_league' } })
    expect(report.avgAcademicsDelta).toBeCloseTo(10 / s.roster.length)
    expect(report.pendingMatch).not.toBe(s.pendingMatch)
    expect(() => advanceWeekWithSummary(s)).toThrow()
    const end = school()
    end.week = 18
    expect(advanceWeekWithSummary(end)).toMatchObject({ examReward: 6000, netFunds: 6500 })
  })
})

describe('训练预览和战报', () => {
  it('距满级只差 1 EXP 时仅预报和结算可吸收部分', () => {
    const s = school()
    const p = s.roster[0]
    p.level = 29
    p.exp = expNeed(29) - 1
    p.stats.speed = 99
    expect(previewTrain(s, 'speed', p.id)).toMatchObject({ expectedExp: 1, expectedGrowth: 1 })
    const result = train(s, 'speed', p.id)
    expect(result).toMatchObject({ exp: 1, growth: 1 })
    expect(result.report.entries[0]).toMatchObject({ levelAfter: 30, expAfter: 0, statAfter: 100 })
  })

  it('特训合并设施、教练和羁绊，准确报告升级、伤停与学业风险', () => {
    const s = school()
    placeFacility(s, 'wall', 0, 0)
    recruitCoach(s, 'lu_zhenyue')
    const p = s.roster[0]
    p.fatigue = 47
    p.academics = 50
    p.exp = 10
    const statBefore = p.stats.shooting
    const before = serializeGameState(s)
    const preview = previewTrain(s, 'shooting', p.id)
    expect(serializeGameState(s)).toBe(before)
    expect(preview).toMatchObject({ coachBonus: .15, campusBonus: .1, heroineBonus: .05,
      expectedGrowth: 4, expectedExp: 59, injuryRiskIds: [p.id], academicRiskIds: [p.id] })
    const result = train(s, 'shooting', p.id, () => 0)
    expect(result).toMatchObject({ exp: preview.expectedExp, growth: preview.expectedGrowth, trainedIds: preview.eligibleIds })
    expect(result.report.entries).toEqual([{ playerId: p.id, statBefore, statAfter: statBefore + 4,
      expBefore: 10, expAfter: 9, levelBefore: 1, levelAfter: 2, growthPointsGained: 3,
      fatigueBefore: 47, fatigueAfter: 71, injured: true, belowRedline: true }])
  })

  it('合练逐人兑现青训、集训和满级上限，排除伤停及满疲劳球员', () => {
    const s = school()
    s.week = 21
    s.reputation = 120
    recruitCoach(s, 'xu_zhixing')
    const [young, senior, capped, injured, banned, exhausted] = s.roster
    capped.stats.passing = 100
    capped.level = 30
    injured.injuryWeeks = banned.suspendedWeeks = 1
    exhausted.fatigue = 100
    young.fatigue = 54
    young.academics = 50
    const plan = previewTrain(s, 'passing')
    expect(plan).toMatchObject({ expBonus: .25, expectedExp: 34, baseMultiplier: 1.3,
      unavailableIds: [injured.id, banned.id, exhausted.id], academicRiskIds: [], injuryRiskIds: [] })
    const { report, trainedIds } = train(s, 'passing')
    expect(trainedIds).toEqual(plan.eligibleIds)
    expect(plan.entries[0]).toMatchObject({ playerId: young.id, expectedGrowth: 2 })
    expect(plan.entries[1]).toMatchObject({ playerId: senior.id, expectedGrowth: 1 })
    expect(plan.entries[2]).toMatchObject({ expectedGrowth: 0, expectedExp: 0 })
    report.entries.forEach((r, i) => {
      expect(r.statAfter - r.statBefore).toBe(plan.entries[i].expectedGrowth)
      expect(r.expAfter - r.expBefore).toBe(plan.entries[i].expectedExp)
    })
  })
})

describe('player development', () => {
  it.each([['R', 3], ['SR', 5], ['SSR', 8]] as const)('levels %s up to 30', (quality, points) => {
    const p = makePlayer('p', '韩宁', 'GK', 30, 0, quality)
    expect(expNeed(1)).toBe(60)
    expect(expNeed(2)).toBe(95)
    gainExp(p, 156)
    expect(p).toMatchObject({ level: 3, exp: 1, growthPoints: 2 * points })
    expect(() => allocateStat(p, 'gk', -1)).toThrow()
    allocateStat(p, 'passing', 2 * points - 1)
    const gk = p.stats.gk
    smartAllocate(p)
    expect(p.stats.gk).toBe(gk + 1)
    gainExp(p, 100000)
    expect(p).toMatchObject({ level: 30, exp: 0, growthPoints: 27 * points })
    p.stats = mapStats(() => quality === 'SSR' ? 120 : 100)
    smartAllocate(p)
    expect(p.growthPoints).toBe(27 * points)
  })

  it('uses correctly ordered feasts, preserves failed items and protects existing traits', () => {
    const s = school()
    const p = s.roster[0]
    p.quality = 'R'
    expect(consumables).toHaveLength(14)
    buyConsumable(s, 'feast_ssr')
    buyConsumable(s, 'feast_sr')
    expect(() => useConsumable(s, 'feast_ssr', p.id)).toThrow()
    expect(s.consumables.feast_ssr).toBe(1)
    useConsumable(s, 'feast_sr', p.id)
    expect(p.quality).toBe('SR')
    useConsumable(s, 'feast_ssr', p.id)
    expect(p.quality).toBe('SSR')
    p.stats.shooting = 119
    buyConsumable(s, 'noodles')
    useConsumable(s, 'noodles', p.id)
    expect(p.stats.shooting).toBe(120)
    p.traits = ['playmaker', 'safe_hands']
    buyConsumable(s, 'fire')
    expect(() => useConsumable(s, 'fire', p.id)).toThrow()
    expect(p.traits).toEqual(['playmaker', 'safe_hands'])
    expect(s.actionPoints).toBe(10)
    expect(rollDrop('world_cup', () => .99999)).toBe('feast_ssr')
    expect(rollDrop('practice', () => .99999)).not.toContain('feast')
  })

  it('applies camps and injury prevention and excludes unavailable players', () => {
    const s = school()
    const p = s.roster[0]
    p.fatigue = 85
    train(s, 'stamina', p.id, () => 0)
    expect(p.injuryWeeks).toBe(2)
    expect(() => train(s, 'stamina', p.id)).toThrow()
    p.injuryWeeks = 0
    p.fatigue = 85
    placeFacility(s, 'gym', 0, 0)
    placeFacility(s, 'ice', 2, 0)
    placeFacility(s, 'massage', 3, 0)
    train(s, 'stamina', p.id, () => 0)
    expect(p.injuryWeeks).toBe(0)
    s.week = 21
    const result = train(s, 'passing', undefined, () => .9)
    expect(result.exp).toBe(Math.round(20 * 1.05 * 1.3))
    expect(result.trainedIds).not.toContain(p.id)
    expect(s.actionPoints).toBe(7)
    expect(s.trainingPoints).toBe(19)
  })
})
