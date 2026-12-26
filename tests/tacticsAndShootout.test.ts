import { describe, expect, it } from 'vitest'
import { formations } from '../src/data/formations'
import { makePlayer } from '../src/data/players'
import { rivals } from '../src/data/rivals'
import { chemistryPairKey, pairChemistryTier } from '../src/data/tactics'
import {
  createMatch, finishShootoutAuto, matchChemistry, previewKeyMoment, previewShootoutKick,
  resolveKeyMoment, resolveShootoutKick, settleMatchResult, substitute, tickMatch,
  type MatchState,
} from '../src/engine/matchEngine'
import { createInitialGameState } from '../src/engine/protagonist'
import { migrateGameState, serializeGameState } from '../src/engine/saveManager'
import { schedulePracticeMatch } from '../src/engine/seasonEngine'
import {
  autoAssignMatchRoles, evaluateLineupChemistry, recordMatchChemistry, resolveMatchWeather,
} from '../src/engine/tacticsEngine'
import type { FormationId, Player, Position } from '../src/engine/types'

const practiceRival = rivals.find(r => r.tier === 'practice')!

function makeLineup(formation: FormationId, customize?: (p: Player, idx: number, pos: Position) => void): Player[] {
  return formations[formation].slots.map((slot, i) => {
    const p = makePlayer(`p-${i}`, `球员${i}`, slot.position, 42, i, 'R', 1)
    p.traits = []
    customize?.(p, i, slot.position)
    return p
  })
}

function setupPractice(name = '林辰') {
  const s = createInitialGameState('normal', '星海高中', name, 'FW')
  schedulePracticeMatch(s, practiceRival.id)
  return s
}

describe('v1.4 战术连携与并肩默契', () => {
  it('T-1: 精确判定全部 8 组团队连携并生成连线', () => {
    // 1) 4-3-3 全星耀 + 中轴 + 双星 + 铁三角 + 门卫 + 两翼 + 同级生
    const superSquad = makeLineup('4-3-3', (p, i) => {
      p.quality = i < 9 ? 'SR' : 'R'
      p.grade = 2
      p.stats.passing = 60
      p.stats.speed = 62
      if (p.position === 'FW') p.traits = ['finisher']
      if (p.position === 'MF') p.traits = ['playmaker', 'sprinter']
      if (p.position === 'GK') p.traits = ['safe_hands']
    })
    const res = evaluateLineupChemistry(superSquad, '4-3-3')
    const ids = res.activeLinks.map(l => l.def.id)
    expect(ids).toContain('twin_strikers')
    expect(ids).toContain('midfield_triangle')
    expect(ids).toContain('iron_wall')
    expect(ids).toContain('wing_storm')
    expect(ids).toContain('classmates_bond')
    expect(ids).toContain('ace_spine')
    expect(ids).toContain('all_star_eleven')
    expect(ids).not.toContain('mentor_legacy')
    for (const link of res.activeLinks) {
      expect(link.edges.length).toBeGreaterThan(0)
    }

    // 2) 老带新传承需要资深高三 (Lv.5+ 或 SR+) 与高一共同首发
    const mentorSquad = makeLineup('4-4-2', (p, i) => {
      if (i === 1 || i === 2) { p.grade = 3; p.level = 6 }
      if (i === 3 || i === 4) { p.grade = 1; p.level = 1 }
      if (i > 4) p.grade = 2
    })
    const mentorRes = evaluateLineupChemistry(mentorSquad, '4-4-2')
    expect(mentorRes.activeLinks.map(l => l.def.id)).toContain('mentor_legacy')
    expect(mentorRes.totals.expMultiplier).toBeCloseTo(1.15)

    // 3) 错位导致全员星耀与同级生不触发
    const broken = makeLineup('4-4-2', p => { p.quality = 'SR'; p.grade = 1 })
    broken[0].position = 'FW' // GK slot mismatch
    const brokenRes = evaluateLineupChemistry(broken, '4-4-2')
    expect(brokenRes.activeLinks.map(l => l.def.id)).not.toContain('all_star_eleven')
    expect(brokenRes.activeLinks.map(l => l.def.id)).not.toContain('ace_spine')
  })

  it('T-2: 赛后累计并肩默契并在高默契下触发连携破门与经验加成', () => {
    const s = setupPractice()
    const [a, b] = s.lineupIds
    expect(pairChemistryTier(0).level).toBe(0)
    expect(pairChemistryTier(3).level).toBe(1)
    expect(pairChemistryTier(8).level).toBe(2)
    expect(pairChemistryTier(15).level).toBe(3)

    // Pre-seed 14 matches so next match upgrades to Lv.3 (15)
    const pairKey = chemistryPairKey(a, b)
    s.chemistryPairs![pairKey] = 14
    // Ensure 2 starters are Lv.5 seniors and 2 starters are freshmen so mentor_legacy (+15% EXP) activates
    const starters = s.lineupIds.map(id => s.roster.find(p => p.id === id)!)
    starters[1].grade = 3; starters[1].level = 5
    starters[2].grade = 3; starters[2].level = 5
    starters[3].grade = 1
    starters[4].grade = 1

    const m = createMatch(s, () => 0.999)
    expect(m.chemistryExpMultiplier).toBeCloseTo(1.15)
    m.momentSchedule = {}
    // Force a home goal with low roll (0.01) so comboGoalChance triggers
    const rolls = [0.01, 0.01, 0.0, 0.01]
    tickMatch(m, () => rolls.shift() ?? 0.999)
    const comboGoal = m.events.find(e => e.type === 'goal' && e.partnerId && e.linkName)
    expect(comboGoal).toBeDefined()
    expect(comboGoal!.text).toContain('连携配合')

    // Settle match and check chemistry pair increments + mentor EXP bonus applies
    m.finished = true
    m.homeGoals = 2
    m.awayGoals = 0
    const settled = settleMatchResult(s, m, () => 0.5)
    expect(settled.exp).toBe(Math.round(36 * 1.15))
    expect(s.chemistryPairs![pairKey]).toBe(15)
    expect(pairChemistryTier(s.chemistryPairs![pairKey]).level).toBe(3)
    recordMatchChemistry(s, [a, b])
    expect(s.chemistryPairs![pairKey]).toBe(16)
  })
})

describe('v1.4 战术职责与季节天气', () => {
  it('T-3: 指定主罚手强制执行对应关键回合 (+6% 专精)，换下后安全兜底', () => {
    const s = setupPractice()
    const auto = autoAssignMatchRoles(s.roster, s.lineupIds)
    expect(auto.captainId).toBe('captain')
    expect(auto.penaltyTakerId).toBeTruthy()
    expect(auto.setPieceTakerId).toBeTruthy()

    const customPenaltyId = s.lineupIds[8]
    const customSetPieceId = s.lineupIds[6]
    s.matchRoles = { captainId: 'captain', penaltyTakerId: customPenaltyId, setPieceTakerId: customSetPieceId }

    const m = createMatch(s, () => 0.999, { weather: 'sunny' })
    m.momentSchedule = { 1: 'penalty', 2: 'free_kick' }
    tickMatch(m, () => 0.999)
    expect(m.keyMoment?.playerId).toBe(customPenaltyId)
    const specRate = previewKeyMoment(m)[0].estimatedRate
    expect(previewKeyMoment(m)[0].primaryHint).toContain('点球专精+6%')

    // Compare against same player NOT designated as penalty taker
    const mNoSpec = structuredClone(m)
    mNoSpec.matchRoles.penaltyTakerId = s.lineupIds[9]
    const plainRate = previewKeyMoment(mNoSpec)[0].estimatedRate
    expect(specRate - plainRate).toBeCloseTo(0.06)

    resolveKeyMoment(m, 0, () => 0.999)
    tickMatch(m, () => 0.999)
    expect(m.keyMoment?.playerId).toBe(customSetPieceId)
    expect(previewKeyMoment(m)[0].primaryHint).toContain('定位球专精+6%')
    resolveKeyMoment(m, 0, () => 0.999)

    // Sub off penalty taker -> next penalty falls back to an on-field player
    substitute(m, customPenaltyId, m.benchIds[0])
    m.momentSchedule = { 3: 'penalty' }
    tickMatch(m, () => 0.999)
    expect(m.lineupIds).toContain(m.keyMoment!.playerId)
    expect(m.keyMoment!.playerId).not.toBe(customPenaltyId)
  })

  it('T-4: 4 种天气确定性生成且在疲劳、定位球与燃魂充能上生效', () => {
    expect(resolveMatchWeather(1, 1, 'practice', 'r1', 1)).toBe('sunny')
    expect(resolveMatchWeather(1, 6, 'school_league', 'r1', 1)).toBe('sunny')
    expect(resolveMatchWeather(2, 48, 'world_cup', 'w1', 1)).toBe('night')
    expect(resolveMatchWeather(2, 33, 'city_cup', 'c1', 3)).toBe('night')

    const seen = new Set<string>()
    for (let w = 1; w <= 52; w++) {
      seen.add(resolveMatchWeather(1, w, 'practice', 'rival-' + w, 1))
    }
    expect(seen.has('sunny')).toBe(true)
    expect(seen.has('rainy')).toBe(true)
    expect(seen.has('windy')).toBe(true)

    const s = setupPractice()
    // Rainy increases fatigue tick by +8%
    const mSun = createMatch(s, () => 0.999, { weather: 'sunny' })
    const mRain = createMatch(s, () => 0.999, { weather: 'rainy' })
    mSun.momentSchedule = {}
    mRain.momentSchedule = {}
    for (let i = 0; i < 20; i++) {
      tickMatch(mSun, () => 0.999)
      tickMatch(mRain, () => 0.999)
    }
    expect(mRain.fatigue[mRain.lineupIds[0]]).toBeCloseTo(mSun.fatigue[mSun.lineupIds[0]] * 1.08)

    // Windy lowers free_kick rate by 3% vs sunny
    const mWind = createMatch(s, () => 0.999, { weather: 'windy' })
    const mCalm = createMatch(s, () => 0.999, { weather: 'sunny' })
    mWind.momentSchedule = { 1: 'free_kick' }
    mCalm.momentSchedule = { 1: 'free_kick' }
    tickMatch(mWind, () => 0.999)
    tickMatch(mCalm, () => 0.999)
    expect(previewKeyMoment(mCalm)[0].estimatedRate - previewKeyMoment(mWind)[0].estimatedRate).toBeCloseTo(0.03)

    // Night boosts spirit charge by +15%
    const mNight = createMatch(s, () => 0.999, { weather: 'night' })
    const mDay = createMatch(s, () => 0.999, { weather: 'sunny' })
    mNight.momentSchedule = {}
    mDay.momentSchedule = {}
    tickMatch(mNight, () => 0)
    tickMatch(mDay, () => 0)
    expect(mNight.spirit).toBeCloseTo(mDay.spirit * 1.15)
  })
})

describe('v1.4 淘汰赛互动点球大战与存档兼容', () => {
  function cupDrawAt90(interactive: boolean): MatchState {
    const s = setupPractice()
    s.matchRoles = { ...s.matchRoles, penaltyTakerId: s.lineupIds[9] }
    const m = createMatch(s, () => 0.999, { enableInteractiveShootout: interactive, weather: 'night' })
    m.tier = 'city_cup'
    m.momentSchedule = {}
    for (let i = 0; i < 90; i++) tickMatch(m, () => 0.999)
    return m
  }

  it('T-5a: 互动点球大战在 90 分钟战平暂停，指定点球手第 1 顺位主罚，3-0 提前锁胜并统计守恒', () => {
    const m = cupDrawAt90(true)
    expect(m.finished).toBe(false)
    expect(m.shootout).not.toBeNull()
    expect(m.shootout!.round).toBe(1)
    expect(m.shootout!.turn).toBe('home')
    expect(m.shootout!.homeOrder[0]).toBe(m.matchRoles.penaltyTakerId)

    const preview = previewShootoutKick(m)!
    expect(preview.turn).toBe('home')
    expect(preview.isSpecialist).toBe(true)
    expect(preview.placedRate).toBeGreaterThan(0.4)

    // 3 rounds: home scores all 3 (rng=0), away misses all 3 (rng=0 -> awayRoll=1) -> early clinch 3:0!
    for (let r = 0; r < 3; r++) {
      const hk = resolveShootoutKick(m, { zone: 'left', style: 'placed' }, () => 0)
      expect(hk.scored).toBe(true)
      const ak = resolveShootoutKick(m, { zone: 'left' }, () => 0)
      expect(ak.scored).toBe(false)
    }
    expect(m.shootout!.finished).toBe(true)
    expect(m.shootout!.winner).toBe('home')
    expect(m.shootout!.homeScore).toBe(3)
    expect(m.shootout!.awayScore).toBe(0)
    expect(m.finished).toBe(true)
    expect(m.homeGoals).toBe(1)
    expect(m.awayGoals).toBe(0)
    expect(m.events.at(-1)?.type).toBe('shootout')
    expect(m.events.at(-1)?.text).toContain('3 ∶ 0')
    expect(m.stats.homeShotsOnTarget).toBe(m.homeGoals + m.stats.awaySaves)
    expect(m.stats.awayShotsOnTarget).toBe(m.awayGoals + m.stats.homeSaves)
  })

  it('T-5b: 5 轮打平进入突然死亡，一键快进稳定决胜不死循环', () => {
    const m = cupDrawAt90(true)
    // Simulate 5 rounds tied 5:5 (home scores with 0.01, away scores with 0.99 -> awayRoll=0.01)
    for (let r = 0; r < 5; r++) {
      resolveShootoutKick(m, { zone: 'right', style: 'power' }, () => 0.01)
      resolveShootoutKick(m, { zone: 'left' }, () => 0.99)
    }
    expect(m.shootout!.finished).toBe(false)
    expect(m.shootout!.suddenDeath).toBe(true)
    expect(m.shootout!.homeScore).toBe(5)
    expect(m.shootout!.awayScore).toBe(5)

    // Test constant rng=0.5 in auto finish -> must terminate cleanly!
    finishShootoutAuto(m, () => 0.5)
    expect(m.shootout!.finished).toBe(true)
    expect(m.finished).toBe(true)
    expect(m.homeGoals).not.toBe(m.awayGoals)
  })

  it('T-6: 旧存档无 matchRoles / chemistryPairs 可无痛迁移，新存档完整往返一致', () => {
    const s = setupPractice()
    s.chemistryPairs = { [chemistryPairKey(s.lineupIds[0], s.lineupIds[1])]: 9 }
    const roundtrip = migrateGameState(serializeGameState(s))
    expect(roundtrip).toEqual(s)
    expect(matchChemistry(createMatch(roundtrip)).pairBonds.length).toBeGreaterThan(0)

    // Simulate legacy v1.2 save missing matchRoles & chemistryPairs
    const raw = JSON.parse(serializeGameState(s))
    delete raw.matchRoles
    delete raw.chemistryPairs
    const migrated = migrateGameState(raw)
    expect(migrated.matchRoles?.captainId).toBe('captain')
    expect(migrated.matchRoles?.penaltyTakerId).toBeTruthy()
    expect(migrated.chemistryPairs).toEqual({})
  })
})
