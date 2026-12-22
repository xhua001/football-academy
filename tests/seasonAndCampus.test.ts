import { describe, expect, it } from 'vitest'
import { examWeeks } from '../src/data/calendar'
import { combos } from '../src/data/combos'
import { difficulties } from '../src/data/difficulties'
import { facilities } from '../src/data/facilities'
import { endings, heroineIds } from '../src/data/heroines'
import { rivals } from '../src/data/rivals'
import {
  canPlaceFacility, detectActiveCombos, facilityDefinition, getFacilityComboOpportunities, occupiedCells,
} from '../src/engine/campusEngine'
import { findPath } from '../src/engine/campusPathfinding'
import { chooseGraduationPartner, gainAffection, passiveBonuses } from '../src/engine/heroineEngine'
import { available, createInitialGameState, validateLineup } from '../src/engine/protagonist'
import {
  deleteSaveSlot, listSaveSlots, loadFromSlot, loadNgPlusMeta, migrateGameState,
  saveNgPlusMeta, saveToSlot, serializeGameState, type StorageLike,
} from '../src/engine/saveManager'
import {
  advanceWeekWithSummary, bookPracticeForWeek, cancelBookedPractice,
  advanceWeek, careerWeek, dismissRecruitOffer, hasBlockingPendingMatch, schedulePracticeMatch,
} from '../src/engine/seasonEngine'
import { settleMatchResult } from '../src/engine/settlement'
import { newLeague } from '../src/engine/tournaments'
import type { GameState } from '../src/engine/types'

const start = () => createInitialGameState('normal', '青禾中学', '林风', 'MF')
const roll = () => 0.25
function win(s: GameState) {
  settleMatchResult(s, { matchId: s.pendingMatch!.id, homeGoals: 2, awayGoals: 0 }, roll)
  dismissRecruitOffer(s)
}

describe('三年生涯', () => {
  it('逐周处理全部正式赛，完成第 156 周后一次性结算竞技与情感结局', () => {
    const s = start()
    gainAffection(s, 'lin_qingxia', 100)
    let matches = 0
    for (let week = 1; week <= 156; week++) {
      expect(careerWeek(s)).toBe(week)
      expect(s.completed).toBe(false)
      expect(s.endings).toBeNull()
      if (s.pendingMatch) {
        win(s)
        matches++
      }
      if (week === 155) chooseGraduationPartner(s, 'lin_qingxia')
      advanceWeek(s, roll)
    }
    expect(matches).toBe(42) // 3 × (5 联赛 + 3 城市 + 4 全国) + 2 × 3 世界
    expect(Object.values(s.leagueBook!).map(season=>season!.round)).toEqual([5,5,5])
    expect(s).toMatchObject({ year: 3, week: 52, completed: true, actionPoints: 0, pendingMatch: null })
    const expected = { competitive: endings.competitive.world_cup, emotional: endings.emotional.lin_qingxia }
    expect(s.endings).toEqual(expected)
    expect(s.unlockedEndings).toEqual(expect.arrayContaining(Object.values(expected)))
    expect(s.unlockedCGs).toContain('graduation')
    expect(s.legacy?.unlockedEndings).toEqual(s.unlockedEndings)
    expect(migrateGameState(serializeGameState(s))).toEqual(s)
    expect(() => advanceWeek(s, roll)).toThrow()
  })

  it.each(examWeeks)('第 %i 周考试低于红线停赛一周，刚好达线可参赛', week => {
    const s = start()
    s.week = week - 1
    const [below, passing] = s.roster
    const threshold = difficulties[s.difficulty].redline - passiveBonuses(s).academics
    below.academics = threshold - 1
    passing.academics = threshold
    advanceWeek(s, roll)
    expect(below.suspendedWeeks).toBe(1)
    expect(available(below)).toBe(false)
    expect(s.lineupIds).not.toContain(below.id)
    expect(passing.suspendedWeeks).toBe(0)
    if (s.pendingMatch) win(s)
    advanceWeek(s, roll)
    expect(below.suspendedWeeks).toBe(0)
    expect(available(below)).toBe(true)
  })

  it('未结算时阻止周推进且不扣资源，结算后放行', () => {
    const s = start()
    expect(hasBlockingPendingMatch(s)).toBe(false)
    schedulePracticeMatch(s, rivals.find(r => r.tier === 'practice')!.id)
    const snapshot = serializeGameState(s)
    expect(hasBlockingPendingMatch(s)).toBe(true)
    expect(() => advanceWeek(s, roll)).toThrow(/比赛/)
    expect(serializeGameState(s)).toBe(snapshot)
    win(s)
    expect(hasBlockingPendingMatch(s)).toBe(false)
    expect(advanceWeek(s, roll).week).toBe(2)
  })
})

describe('校园设施与寻路', () => {
  it('24 种可建设施均按真实占地检查冲突和越界', () => {
    expect(facilities).toHaveLength(24)
    expect(new Set(facilities.map(f => f.id)).size).toBe(24)
    for (const f of facilities) {
      const plot = { facilityId: f.id, x: 0, y: 0 }
      expect(occupiedCells(plot)).toHaveLength(f.width * f.height)
      expect(canPlaceFacility([], plot)).toBe(true)
      expect(canPlaceFacility([plot], plot)).toBe(false)
      expect(canPlaceFacility([], { ...plot, x: 13 - f.width })).toBe(false)
    }
  })

  it('逐组识别 16 种相性，缺一栋或断开均不激活', () => {
    expect(combos).toHaveLength(16)
    expect(new Set(combos.map(c => c.id)).size).toBe(16)
    for (const combo of combos) {
      let x = 0
      const plots = combo.requires.map(facilityId => {
        const plot = { facilityId, x, y: 0 }
        x += facilityDefinition(facilityId).width
        return plot
      })
      expect(detectActiveCombos(plots)).toEqual([combo])
      expect(detectActiveCombos(plots.slice(1))).toEqual([])
      plots[2].x++
      expect(detectActiveCombos(plots)).toEqual([])
    }
  })

  it('优先推荐可同时完成两组相性的设施与位置', () => {
    const placed = [
      { facilityId: 'turf', x: 0, y: 0 }, { facilityId: 'board', x: 3, y: 0 },
      { facilityId: 'bus', x: 5, y: 0 }, { facilityId: 'study', x: 5, y: 1 },
      { facilityId: 'wall', x: 3, y: 1 },
    ]
    const [first, second] = getFacilityComboOpportunities(placed)
    expect(first.facility.id).toBe('video')
    expect(first.placements[0].combos.map(c => c.id).sort()).toEqual(['possession', 'study_trip'])
    expect(second.combos).toHaveLength(1)
    const { x, y } = first.placements[0]
    const plot = { x, y, facilityId: first.facility.id }
    expect(canPlaceFacility(placed, plot)).toBe(true)
    expect(detectActiveCombos([...placed, plot])).toEqual(first.placements[0].combos)
  })

  it('A* 空地可斜行，单侧有墙需绕行，双侧封口无法穿角', () => {
    const a = { x: 0, y: 0 }, b = { x: 1, y: 1 }
    const right = { x: 1, y: 0 }, down = { x: 0, y: 1 }
    expect(findPath(a, b)).toEqual([a, b])
    expect(findPath(a, b, [right])).toEqual([a, down, b])
    expect(findPath(a, b, [down])).toEqual([a, right, b])
    expect(findPath(a, b, [right, down])).toEqual([])
    expect(findPath(a, b, [b])).toEqual([])
  })
})

function memoryStorage(): StorageLike {
  const data = new Map<string, string>()
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => { data.set(key, value) },
    removeItem: key => { data.delete(key) },
  }
}

describe('本地存档', () => {
  it('新档与新周均为 10 AP，旧档保留已消费的本周余额，反复读档不补点', () => {
    for (const mode of ['normal','hard','hell'] as const) {
      expect(createInitialGameState(mode,'模拟中学','测试队长','GK').actionPoints).toBe(10)
    }
    expect(migrateGameState({week:2}).actionPoints).toBe(10)
    for (const balance of [0,1,2,3,7,10]) {
      const s = migrateGameState({week:2,actionPoints:balance})
      const again = migrateGameState(serializeGameState(s))
      expect(again.actionPoints).toBe(balance)
      advanceWeek(again, roll)
      expect(again.actionPoints).toBe(10)
    }
  })

  it('四个独立快照可覆盖和删除，不影响跨周目数据', () => {
    const store = memoryStorage()
    const s = start()
    expect(listSaveSlots(store)).toEqual([null, null, null, null])
    for (let slot = 0; slot < 4; slot++) {
      s.funds = slot
      saveToSlot(slot, s, store)
    }
    expect(listSaveSlots(store).map(saved => saved?.funds)).toEqual([0, 1, 2, 3])
    const meta = { unlockedCGs: ['graduation'], unlockedEndings: ['冠军'], legacyFundsBonus: 500, legacyPlayer: structuredClone(s.roster[0]) }
    saveNgPlusMeta(meta, store)
    s.week = 5
    advanceWeek(s, roll)
    saveToSlot(0, s, store)
    const loaded = loadFromSlot(0, store)!
    expect(loaded).toEqual(s)
    expect(loaded.pendingMatch).not.toBeNull()
    win(loaded)
    expect(loadFromSlot(0, store)).toEqual(s)
    for (const slot of [-1, 0.5, 4]) expect(() => saveToSlot(slot, s, store)).toThrow(RangeError)
    deleteSaveSlot(0, store)
    expect(loadFromSlot(0, store)).toBeNull()
    expect(loadFromSlot(3, store)?.funds).toBe(3)
    expect(loadNgPlusMeta(store)).toEqual(meta)
    const geneMeta = { ...meta, legacyPlayer: s.roster[0].stats }
    saveNgPlusMeta(geneMeta, store)
    expect(loadNgPlusMeta(store)).toEqual(geneMeta)
  })

  it('旧档保留零值、进度、球员和已读剧情，补齐赛程及缺失子字段后能继续比赛', () => {
    const initial = start()
    const old = {
      version: '0.1', year: 2, week: 5, funds: 0, actionPoints: 0, facilities: [],
      roster: [{ id: 'captain', name: '华堂堂', position: 'FW', stats: { shooting: 99 }, level: 9 },
        ...initial.roster.slice(1)],
      heroines: { lin_qingxia: { affection: 75, completedEvents: ['intro'] } },
      leagueState: { standings: [{ id: 'home', points: 7 }] }, unlockedCGs: ['champion'],
    }
    const s = migrateGameState(old)
    expect(s).toMatchObject({ year: 2, week: 5, funds: 0, actionPoints: 0, facilities: [], unlockedCGs: ['champion'] })
    expect(s.roster[0]).toMatchObject({
      level: 9, allPositionMastery: true, stats: { shooting: 99, passing: 86 }, suspendedWeeks: 0,
    })
    expect(validateLineup(s).valid).toBe(true)
    expect(Object.keys(s.heroines)).toHaveLength(heroineIds.length)
    expect(s.heroines.lin_qingxia).toMatchObject({ affection: 75, bondLevel: 4, completedEvents: ['intro'] })
    expect(s.leagueState.fixtures).toEqual(newLeague(2).fixtures)
    expect(s.leagueState.standings.find(row => row.id === 'home')?.points).toBe(7)
    advanceWeek(s, roll)
    win(s)
    expect(s.leagueState.standings.find(row => row.id === 'home')?.points).toBe(10)
    expect(old.roster[1]).toEqual(start().roster[1])
  })

  it('保留旧版的完整抽签、客队积分与自选首发，缺替补名单也不重排', () => {
    const old = start()
    old.year = 2
    old.week = 5
    old.lineupIds.reverse()
    const opponent = old.leagueState.fixtures[0][0][1]
    old.leagueState.standings.find(row => row.id === opponent)!.points = 4
    const s = migrateGameState({ ...old, benchIds: undefined })
    expect(s.lineupIds).toEqual(old.lineupIds)
    expect(s.leagueState).toEqual(old.leagueState)
    advanceWeek(s, roll)
    expect(s.pendingMatch?.rivalId).toBe(opponent)
    settleMatchResult(s, { matchId: s.pendingMatch!.id, homeGoals: 0, awayGoals: 1 }, roll)
    expect(s.leagueState.standings.find(row => row.id === opponent)?.points).toBe(7)
  })

  it('损坏的 JSON 不会伪装成有效档，读档不覆盖原文', () => {
    const store = memoryStorage()
    store.getItem = () => '{bad'
    store.setItem = () => { throw new Error('禁止回写') }
    expect(loadFromSlot(1, store)).toBeNull()
    expect(loadNgPlusMeta(store).legacyPlayer).toBeNull()
    expect(migrateGameState(null)).toEqual(createInitialGameState('normal', '青禾中学', '队长', 'MF'))
  })
})

describe('跨周练习赛', () => {
  const free = rivals.find(r => r.tier === 'practice' && r.rank === 1)!.id
  const elite = rivals.find(r => r.tier === 'practice' && r.rank === 6)!.id

  it('按学年和周次更新、取消，提前预约不扣资源，升学后只激活一次', () => {
    const s = start()
    s.week = 52
    s.actionPoints = 0
    const funds = s.funds
    bookPracticeForWeek(s, 2, 1, free)
    bookPracticeForWeek(s, 3, 1, free)
    bookPracticeForWeek(s, 2, 1, elite)
    cancelBookedPractice(s, 3, 1)
    expect(s).toMatchObject({funds, actionPoints: 0, pendingMatch: null})
    expect(s.scheduledPractices).toEqual([{year: 2, week: 1, rivalId: elite}])
    const loaded = migrateGameState(serializeGameState(s))
    advanceWeek(loaded, roll)
    expect(loaded).toMatchObject({year: 2, week: 1, actionPoints: 9, scheduledPractices: [],
      pendingMatch: {tier: 'practice', rivalId: elite}})
    expect(() => advanceWeek(loaded, roll)).toThrow()
    win(loaded)
    expect(advanceWeek(loaded, roll).pendingMatch).toBeNull()
  })

  it('拒绝过去、正式赛周、非法对手、本周重复和已完赛预约', () => {
    const s = start()
    s.week = 3
    for (const week of [0, 2, 3.5, 6, 47, 53]) expect(() => bookPracticeForWeek(s, 1, week, free)).toThrow()
    expect(() => bookPracticeForWeek(s, 1, 4, 'city_cup_1')).toThrow()
    bookPracticeForWeek(s, 1, 3, free)
    expect(s.actionPoints).toBe(9)
    expect(() => bookPracticeForWeek(s, 1, 3, elite)).toThrow()
    win(s)
    expect(() => bookPracticeForWeek(s, 1, 3, elite)).toThrow()
    expect(s.scheduledPractices).toEqual([])
  })

  it('考试奖励和约赛费用独立结算', () => {
    const s = start()
    s.week = 18
    s.facilities = []
    bookPracticeForWeek(s, 1, 19, elite)
    expect(advanceWeekWithSummary(s, roll)).toMatchObject({examReward: 6000, practiceFee: 500,
      netFunds: 6000, pendingMatch: {rivalId: elite}})
  })

  it('月末付薪后不足以约赛，自动撤约并保留行动点', () => {
    const s = start()
    s.funds = 0
    s.week = 4
    s.hiredCoachIds.push('lin_jingming')
    s.activeCoachId = 'lin_jingming'
    bookPracticeForWeek(s, 1, 5, elite)
    expect(advanceWeekWithSummary(s, roll).practiceCancellation).toContain('经费不足')
    expect(s).toMatchObject({pendingMatch: null, scheduledPractices: [], funds: 0, actionPoints: 10})
  })

  it('迁移旧档并过滤过期、冲突和损坏数据，同周保留最后一次有效预约', () => {
    expect(migrateGameState({year: 2}).scheduledPractices).toEqual([])
    const valid = {year: 2, week: 5, rivalId: elite}
    const s = migrateGameState({year: 2, week: 4, scheduledPractices: [
      null, {}, {...valid, rivalId: free}, valid, {...valid, year: 1}, {...valid, year: 4},
      ...[3, 4, 6, 53, 7.5, '7'].map(week => ({...valid, week})),
      {...valid, rivalId: 'school_league_1'},
    ]})
    expect(s.scheduledPractices).toEqual([valid])
  })
})
