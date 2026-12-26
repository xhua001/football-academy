import { describe, expect, it } from 'vitest'
import { examWeeks } from '../src/data/calendar'
import { campusEvents } from '../src/data/campusEvents'
import { allMissions, careerMissions, yearlyMissions } from '../src/data/missions'
import { rivals } from '../src/data/rivals'
import { maybeTriggerCampusEvent, resolveCampusEvent } from '../src/engine/campusEventsEngine'
import { settleMatchResult } from '../src/engine/matchEngine'
import { claimMission, evaluateMissions } from '../src/engine/missionEngine'
import { createInitialGameState } from '../src/engine/protagonist'
import { migrateGameState, serializeGameState } from '../src/engine/saveManager'
import { advanceWeek, schedulePracticeMatch } from '../src/engine/seasonEngine'

const practiceRival = rivals.find(r => r.tier === 'practice')!

describe('v1.5 校园动态突发事件', () => {
  it('E-1: 24 个事件结构完整、至少保留一个零经费安全项，触发避让考试/大赛并遵守冷却与去重', () => {
    expect(campusEvents).toHaveLength(24)
    expect(new Set(campusEvents.map(e => e.id)).size).toBe(24)
    for (const ev of campusEvents) {
      expect(ev.choices.length).toBeGreaterThanOrEqual(2)
      expect(ev.choices.some(c => (c.effect.funds ?? 0) >= 0)).toBe(true)
    }

    const s = createInitialGameState('normal', '星辰高中', '林辰', 'MF')
    const triggeredWeeks: number[] = []
    const triggeredIds: string[] = []
    for (let i = 0; i < 20; i++) {
      if (s.pendingMatch) {
        settleMatchResult(s, { matchId: s.pendingMatch.id, homeGoals: 2, awayGoals: 0 }, () => 0.5)
        s.pendingRecruit = null
      }
      advanceWeek(s, () => 0.5)
      if (s.activeCampusEvent) {
        expect(examWeeks).not.toContain(s.week)
        expect(s.pendingMatch).toBeNull()
        expect(s.week).not.toBe(52)
        if (triggeredWeeks.length) {
          expect(s.week - triggeredWeeks.at(-1)!).toBeGreaterThanOrEqual(2)
        }
        triggeredWeeks.push(s.week)
        triggeredIds.push(s.activeCampusEvent.eventId)
        // Resolve every second event to verify both resolve & auto-expire paths
        if (triggeredWeeks.length % 2 === 1) {
          const ev = campusEvents.find(e => e.id === s.activeCampusEvent!.eventId)!
          const safeIdx = ev.choices.findIndex(c => (c.effect.funds ?? 0) >= 0)
          resolveCampusEvent(s, safeIdx, () => 0.2)
          expect(s.activeCampusEvent).toBeNull()
        }
      }
    }
    expect(triggeredWeeks.length).toBeGreaterThanOrEqual(4)
    // Resolved events should not immediately repeat
    expect(new Set(triggeredIds).size).toBe(triggeredIds.length)
  })

  it('E-2: 事件分支精确结算资金/装备掉落/图鉴点亮/女主好感，经费不足安全拦截', () => {
    const s = createInitialGameState('normal', '星辰高中', '林辰', 'FW')
    s.funds = 1000
    s.activeCampusEvent = { eventId: 'alumni_crate', year: 1, week: 3 }

    // Choice 1 costs ¥4,000 -> blocked safely without mutating state
    expect(() => resolveCampusEvent(s, 1)).toThrow('经费不足')
    expect(s.activeCampusEvent?.eventId).toBe('alumni_crate')
    expect(s.funds).toBe(1000)

    // Give enough funds and pick SR crate -> grants SR item and updates codex
    s.funds = 5000
    const beforeTp = s.trainingPoints
    const res = resolveCampusEvent(s, 1, () => 0.1)
    expect(s.funds).toBe(1000)
    expect(res.lootItem?.quality).toBe('SR')
    expect(s.inventory[res.lootItem!.id]).toBe(1)
    expect(s.discoveredItems).toContain(res.lootItem!.id)
    expect(s.activeCampusEvent).toBeNull()
    expect(s.eventTracker?.resolvedCount).toBe(1)
    expect(s.trainingPoints).toBe(beforeTp)

    // Heroine event updates affection and bond level
    s.activeCampusEvent = { eventId: 'heroine_lin_drink', year: 1, week: 5 }
    const beforeAff = s.heroines.lin_qingxia.affection
    resolveCampusEvent(s, 0)
    expect(s.heroines.lin_qingxia.affection).toBe(beforeAff + 6)
    expect(s.eventTracker?.resolvedCount).toBe(2)

    // Attempting to resolve when no active event throws
    expect(() => resolveCampusEvent(s, 0)).toThrow()
    // Exam week skips trigger cleanly
    s.week = 10
    expect(maybeTriggerCampusEvent(s)).toBeNull()
  })
})

describe('v1.5 赛季委托任务板与存档兼容', () => {
  it('E-3: 学年委托与 8 项生涯里程碑准确追踪进度、支持随机装备箱并幂等领奖', () => {
    expect(yearlyMissions).toHaveLength(12)
    expect(careerMissions).toHaveLength(8)
    expect(allMissions).toHaveLength(20)

    const s = createInitialGameState('normal', '星辰高中', '林辰', 'FW')
    const init = evaluateMissions(s)
    expect(init.yearly.map(m => m.def.id)).toEqual(['y1_wins', 'y1_campus', 'y1_expedition', 'y1_exam'])
    expect(init.career).toHaveLength(8)
    expect(init.claimableCount).toBe(0)

    // Win 3 matches -> unlocks y1_wins
    for (let i = 0; i < 3; i++) {
      s.playedThisWeek = false
      s.actionPoints = 10
      schedulePracticeMatch(s, practiceRival.id)
      settleMatchResult(s, { matchId: s.pendingMatch!.id, homeGoals: 3, awayGoals: 0 }, () => 0.4)
    }
    // Clear expedition stage 2 -> unlocks y1_expedition (rewards SR loot!)
    s.expedition.cleared = 2
    const afterProgress = evaluateMissions(s)
    expect(afterProgress.yearly.find(m => m.def.id === 'y1_wins')?.claimable).toBe(true)
    expect(afterProgress.yearly.find(m => m.def.id === 'y1_expedition')?.claimable).toBe(true)
    expect(afterProgress.claimableCount).toBe(2)

    const fundsBefore = s.funds
    const tpBefore = s.trainingPoints
    const claimedWin = claimMission(s, 'y1_wins')
    expect(claimedWin.lootItem).toBeNull()
    expect(s.funds).toBe(fundsBefore + 8000)
    expect(s.trainingPoints).toBe(tpBefore + 30)
    // Idempotent: cannot claim twice
    expect(() => claimMission(s, 'y1_wins')).toThrow('已领取')

    const claimedExp = claimMission(s, 'y1_expedition', () => 0.2)
    expect(claimedExp.lootItem?.quality).toBe('SR')
    expect(s.discoveredItems).toContain(claimedExp.lootItem!.id)

    // Cannot claim Year 2 mission while still in Year 1
    expect(() => claimMission(s, 'y2_wins')).toThrow('非本学年')

    // Career milestone: 8 resolved events + 2 trophies
    s.eventTracker!.resolvedCount = 8
    s.trophies = ['school_league', 'city_cup']
    const careerEval = evaluateMissions(s)
    expect(careerEval.career.find(m => m.def.id === 'career_events_8')?.claimable).toBe(true)
    expect(careerEval.career.find(m => m.def.id === 'career_trophy_2')?.claimable).toBe(true)
    claimMission(s, 'career_trophy_2')
    expect(s.badges).toContain('mission_legend')
    expect(s.consumables.feast_ssr).toBe(1)
  })

  it('E-4: 旧存档无事件与委托字段可无痛迁移，新存档序列化往返完全一致', () => {
    const s = createInitialGameState('normal', '星辰高中', '林辰', 'MF')
    s.activeCampusEvent = { eventId: 'net_repair', year: 1, week: 4 }
    s.eventTracker = { lastEventWeek: 4, recentIds: ['rain_drill'], resolvedCount: 1 }
    s.missionState = { yearlyWins: 2, yearlyExamPassed: true, claimedIds: ['y1_exam'] }

    const roundtrip = migrateGameState(serializeGameState(s))
    expect(roundtrip).toEqual(s)

    // Legacy save without v1.5 fields
    const legacyRaw = JSON.parse(serializeGameState(s))
    delete legacyRaw.activeCampusEvent
    delete legacyRaw.eventTracker
    delete legacyRaw.missionState
    const migrated = migrateGameState(legacyRaw)
    expect(migrated.activeCampusEvent).toBeNull()
    expect(migrated.eventTracker).toEqual({ lastEventWeek: 0, recentIds: [], resolvedCount: 0 })
    expect(migrated.missionState).toEqual({ yearlyWins: 0, yearlyExamPassed: false, claimedIds: [] })
  })
})
