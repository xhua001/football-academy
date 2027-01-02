import { afterEach, describe, expect, it, vi } from 'vitest'
import { autosave, readLegacy, saveProgress } from '../src/components/SaveLoadModal'
import { achievements, challengeModifiers, ngPlusPerks } from '../src/data/achievements'
import { roundWeeks } from '../src/data/calendar'
import { heroineIds } from '../src/data/heroines'
import { items } from '../src/data/loadout'
import { getRivalDeclaration } from '../src/data/rivalQuotes'
import {
  challengeScoreMultiplier, evaluateAchievements, loadAchievementMeta, seasonRules, syncAchievements,
  totalAchievementPoints, type AchievementMeta,
} from '../src/engine/achievementEngine'
import { getActiveMiniCup, playMiniCup } from '../src/engine/careAndCupEngine'
import { recordAlbumMemory } from '../src/engine/cheerAndAlbumEngine'
import { inductAlumni } from '../src/engine/clubCultureEngine'
import { getActiveCampWindow, runTrainingCamp } from '../src/engine/developmentEngine'
import { buildRivalIntel } from '../src/engine/honorsEngine'
import { equippedPlayer } from '../src/engine/loadout'
import { facilityBaseUpkeep, facilityWeeklyUpkeep, recruitCoach, weeklyBudget } from '../src/engine/managementEngine'
import { createMatch } from '../src/engine/matchEngine'
import { scanWeeklyOpportunities } from '../src/engine/opportunityEngine'
import { previewTrain, statCap } from '../src/engine/progressionEngine'
import { createInitialGameState } from '../src/engine/protagonist'
import {
  loadNgPlusMeta, migrateGameState, saveNgPlusMeta, saveToSlot, serializeGameState, type StorageLike,
} from '../src/engine/saveManager'
import { canRunScout, dismissScoutOffer, runScout, scoutCost } from '../src/engine/scoutingEngine'
import { advanceWeek, advanceWeekWithSummary, examRequirements } from '../src/engine/seasonEngine'
import {
  exportSquadCode, importSquadCode, presetDreamCodes, simulateDreamMatch,
} from '../src/engine/squadShareEngine'
import { fixture } from '../src/engine/tournaments'
import type { GameState } from '../src/engine/types'

const fresh = (perks: string[] = [], challenges: string[] = []) =>
  createInitialGameState('normal', '青禾实验中学', '林小雨', 'FW', undefined, { perks, challenges })
const reload = (s: GameState) => migrateGameState(serializeGameState(s))
const starter = (s: GameState, i: number) => s.roster.find(p => p.id === s.lineupIds[i])!
const fixed = () => .5

describe('A · 每周机会与宿敌宣言', () => {
  it('同周按优先级列出六个正确入口，毕业后全部隐藏', () => {
    const s = fresh()
    s.year = 3
    s.week = 50
    runScout(s, 'campus', 'any', fixed)
    inductAlumni(s, s.roster, 2)
    s.discoveredItems = items.slice(0, 9).map(item => item.id)
    s.pendingMatch = fixture(s, 'world_cup', 3, 'world_cup_1')
    const before = structuredClone(s)
    expect(scanWeeklyOpportunities(s).map(o => [o.id, o.target.kind, o.target.tab])).toEqual([
      ['camp', 'manage', 'camp'], ['mini_cup', 'manage', 'cup'], ['scout_offer', 'manage', 'scout'],
      ['alumni_ready', 'manage', 'fans'], ['item_codex', 'workshop', 'codex'], ['unscouted_match', 'manage', 'honors'],
    ])
    expect(s).toStrictEqual(before)
    s.completed = true
    expect(scanWeeklyOpportunities(s)).toEqual([])
  })

  it('截止周标急，已参加、冷却中、已领图鉴、练习赛均不提醒', () => {
    const s = fresh()
    s.week = 24
    expect(scanWeeklyOpportunities(s).map(o => [o.id, o.urgent])).toEqual([['camp', true], ['mini_cup', true]])
    s.campTracker!.completedWindows.push(getActiveCampWindow(s)!.key)
    s.miniCupCompleted!.push(getActiveMiniCup(s)!.key)
    s.discoveredItems = items.slice(0, 9).map(item => item.id)
    s.claimedItemMilestones = [9]
    inductAlumni(s, s.roster, 1)
    s.clubCulture!.lastAlumniWeek = 24
    s.pendingMatch = fixture(s, 'practice', 1, 'practice_1')
    expect(scanWeeklyOpportunities(s)).toEqual([])
  })

  it('本学年侦察有效，跨年情报过期', () => {
    const s = fresh()
    s.week = 6
    s.pendingMatch = fixture(s, 'school_league', 1, 'school_league_1')
    const id = s.pendingMatch.rivalId
    s.rivalIntel![id] = buildRivalIntel(id, s.year, s.roster)
    expect(scanWeeklyOpportunities(s)).toEqual([])
    s.year = 2
    expect(scanWeeklyOpportunities(s)).toMatchObject([{ id: 'unscouted_match', urgent: true }])
  })

  it.each(['school_league', 'city_cup', 'national_cup', 'world_cup'] as const)('%s 分阶段、确定性选择宣言，附交锋记录', tier => {
    const id = tier + '_1'
    const last = roundWeeks[tier].length
    expect(getRivalDeclaration(tier, id, 1).stage).toBe('关键战')
    if (tier !== 'school_league') expect(getRivalDeclaration(tier, id, last - 1).stage).toBe('半决赛')
    const first = getRivalDeclaration(tier, id, last)
    expect(first.stage).toBe(tier === 'school_league' ? '收官战' : '决赛')
    expect(first.quote.length).toBeGreaterThan(0)
    expect(first.history).toBe('')
    expect(getRivalDeclaration(tier, id, last)).toStrictEqual(first)
    const rematch = getRivalDeclaration(tier, id, last, { wins: 1, draws: 2, losses: 3 })
    expect(rematch.quote).toBe(first.quote)
    expect(rematch.history).toContain('1胜 2平 3负')
    expect(rematch.history).toContain('复仇之战')
    expect(getRivalDeclaration(tier, id, last, { wins: 1, draws: 0, losses: 0 }).history).not.toContain('复仇')
  })
})

function memoryStorage(): StorageLike {
  const entries = new Map<string, string>()
  return {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => { entries.set(key, value) },
    removeItem: key => { entries.delete(key) },
  }
}

describe('B · 刷新后的名宿传承', () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it('周目数据按 ID 去重，保留前八名名宿和完整传承信息', () => {
    const db = memoryStorage()
    const s = fresh()
    const [entry] = inductAlumni(s, s.roster, 1)
    const wall = Array.from({ length: 10 }, (_, i) => ({ ...entry, id: 'alumnus-' + i }))
    const meta = { unlockedCGs: ['graduation'], unlockedEndings: [], legacyFundsBonus: 300, legacyPlayer: s.roster[0].stats }
    saveNgPlusMeta({ ...meta, alumniWall: [wall[0], ...wall] }, db)
    expect(loadNgPlusMeta(db)).toStrictEqual({ ...meta, alumniWall: wall.slice(0, 8) })
  })

  it('毕业后仅凭周目数据恢复，后续无新图鉴时也合并名宿且不重复、不清空', () => {
    vi.stubGlobal('localStorage', memoryStorage())
    const s = fresh()
    s.year = 3
    s.week = 52
    advanceWeek(s, fixed)
    const original = s.legacy!.alumniWall!
    expect(original.length).toBeGreaterThan(0)
    saveProgress(s)
    expect(readLegacy()?.alumniWall).toEqual(original)
    const next = fresh()
    const newest = { ...original[0], id: 'next-captain' }
    next.clubCulture!.alumniWall = [newest, original[0]]
    saveProgress(next)
    saveProgress(next)
    saveProgress(fresh())
    const legacy = readLegacy()!
    expect(legacy.alumniWall).toEqual([newest, ...original])
    expect(createInitialGameState('normal', '青禾', '林小雨', 'FW', legacy).clubCulture!.alumniWall)
      .toEqual(legacy.alumniWall)
  })

  it('旧周目无名宿时跳过未毕业自动档和空墙，回退到手动毕业档的社团名宿', () => {
    vi.stubGlobal('localStorage', memoryStorage())
    const s = fresh()
    inductAlumni(s, s.roster.slice(-2), 1)
    autosave(s)
    s.year = 3
    s.week = 52
    advanceWeek(s, fixed)
    saveNgPlusMeta({ unlockedCGs: [], unlockedEndings: [], legacyFundsBonus: 0, legacyPlayer: s.legacy!.gene })
    s.legacy!.alumniWall = []
    const wall = s.clubCulture!.alumniWall
    s.clubCulture!.alumniWall = []
    saveToSlot(0, s)
    s.clubCulture!.alumniWall = wall
    saveToSlot(3, s)
    expect(readLegacy()?.alumniWall).toEqual(wall)
    const graduate = { ...wall[0], honor: '毕业典礼最佳球员' }
    s.legacy!.alumniWall = [graduate]
    saveToSlot(3, s)
    expect(readLegacy()?.alumniWall).toEqual([graduate, ...wall.slice(1)])
  })
})

describe('B · 永久成就与跨存档统计', () => {
  const empty: AchievementMeta = { unlockedIds: [], bestScore: 0, totalGraduations: 0 }

  it.each([[890.9, 890], [-4.5, 0]])('旧毕业分数 %s 在读档和成就中统一取非负整数', (score, expected) => {
    const s = fresh()
    s.completed = true
    s.graduationScore = score
    expect(reload(s).graduationScore).toBe(expected)
    expect(evaluateAchievements(s, empty).meta.bestScore).toBe(expected)
  })

  it('相册满时优先淘汰普通比赛，交流杯冠军徽章可独立恢复成就', () => {
    const s = fresh()
    s.week = 24
    expect(playMiniCup(s, 'winter_exchange', () => .01).placement).toBe('champion')
    expect(s.badges).toContain('mini_cup_champ')
    const cup = s.youthAlbum!.find(m => m.category === 'cup')!
    expect(cup.id).toBe('minicup-Y1-winter_exchange')
    const matches = Array.from({ length: 60 }, (_, i) => ({ ...cup, id: 'match-' + i, category: 'match' as const }))
    for (const entry of matches) recordAlbumMemory(s, entry)
    const expected = [cup, ...matches.slice(1)]
    expect(s.youthAlbum).toEqual(expected)
    s.youthAlbum = [cup, ...matches]
    expect(reload(s).youthAlbum).toEqual(expected)
    s.youthAlbum = []
    expect(evaluateAchievements(reload(s), empty).meta.unlockedIds).toContain('mini_cup')
  })

  it('按阈值累计点数，参赛未夺冠和重复图鉴不算解锁', () => {
    const s = fresh()
    s.missionState!.yearlyWins = 1
    s.clubCulture!.fans = 499
    s.miniCupCompleted = ['Y1-winter_exchange']
    s.discoveredItems = Array(27).fill('boots-R')
    const first = evaluateAchievements(s, empty)
    expect(first.meta.unlockedIds).toEqual(['first_win'])
    expect(first.totalPoints).toBe(10)
    s.clubCulture!.fans++
    s.trophies = ['city_cup']
    const next = evaluateAchievements(s, first.meta)
    expect(next.newlyUnlocked.map(a => a.id)).toEqual(['city_champion', 'fans_500'])
    expect(next.totalPoints).toBe(40)
    expect(totalAchievementPoints([...next.meta.unlockedIds, 'first_win', 'unknown'])).toBe(40)
    expect(first.meta.unlockedIds).toEqual(['first_win'])
    expect(empty.unlockedIds).toEqual([])
  })

  it('覆盖四类全部 24 项，重复评估不改变输入、不重复发奖', () => {
    const s = fresh()
    s.trophies = ['school_league', 'city_cup', 'national_cup', 'world_cup']
    s.missionState!.yearlyWins = 15
    for (const p of s.roster) p.quality = 'SSR'
    Object.assign(s.roster[0], { level: 30, awakening: 'lethal_ace', secondaryPosition: 'MF' })
    s.campTracker!.completedWindows = ['Y1-national', 'Y1-winter', 'Y1-mayday']
    s.expedition = { cleared: 12, runs: 12, towerBest: 10 }
    s.discoveredItems = items.map(item => item.id)
    s.youthAlbum = [{ id: 'minicup-Y1-winter_exchange', year: 1, week: 21, title: '冠军', detail: '夺冠', category: 'cup' }]
    for (const id of heroineIds) s.heroines[id].bondLevel = 5
    s.clubCulture!.fans = 1500
    inductAlumni(s, s.roster, 1)
    s.completed = true
    s.graduationScore = 600
    const before = structuredClone(s)
    const first = evaluateAchievements(s, empty)
    expect(first.newlyUnlocked).toHaveLength(24)
    expect(first.totalPoints).toBe(achievements.reduce((sum, a) => sum + a.points, 0))
    expect(evaluateAchievements(s, first.meta)).toStrictEqual({ ...first, newlyUnlocked: [] })
    expect(s).toStrictEqual(before)
  })

  it('毕业事件只在跨入毕业时计数，重复读档不增加，下一周目保留最高分和成就', () => {
    const db = memoryStorage()
    const s = fresh()
    s.completed = true
    s.graduationScore = 890
    s.clubCulture!.fans = 500
    const first = syncAchievements(s, db, true)
    expect(first.meta).toMatchObject({ totalGraduations: 1, bestScore: 890 })
    expect(JSON.parse(db.getItem('football-academy:achievements')!)).toStrictEqual(first.meta)
    expect(syncAchievements(reload(s), db)).toStrictEqual({ ...first, newlyUnlocked: [] })
    const next = fresh()
    expect(syncAchievements(next, db).meta).toStrictEqual(first.meta)
    next.completed = true
    next.graduationScore = 350
    syncAchievements(next, db, true)
    expect(loadAchievementMeta(db)).toStrictEqual({ ...first.meta, totalGraduations: 2 })
    expect(syncAchievements(next, db).meta.totalGraduations).toBe(2)
    expect(loadAchievementMeta(memoryStorage())).toEqual(empty)
  })

  it('首次读取旧毕业档补记一次，存储读失败时不覆盖原数据', () => {
    const db = memoryStorage()
    const s = fresh()
    s.completed = true
    expect(syncAchievements(s, db).meta.totalGraduations).toBe(1)
    expect(syncAchievements(s, db).meta.totalGraduations).toBe(1)
    const broken = { ...db, getItem: () => { throw new Error('读取失败') } }
    expect(loadAchievementMeta(broken)).toEqual(empty)
    expect(() => syncAchievements(fresh(), broken)).toThrow('读取失败')
    expect(loadAchievementMeta(db).totalGraduations).toBe(1)
  })
})

describe('B · 周目天赋与挑战', () => {
  it('炼狱叠加高压魔鬼后正式赛倍率精确为 1.38', () => {
    expect(seasonRules('hell', ['iron_schedule']).officialOpponentMultiplier).toBe(1.38)
  })

  it.each([false, true])('训练预警和抗压营补偿以实际红线为界，重点名校=%s', strict => {
    const s = fresh([], strict ? ['strict_exam'] : [])
    const [p, boundary] = s.roster
    p.academics = 58
    boundary.academics = 59
    const plan = previewTrain(s, 'shooting')
    expect(plan.entries.find(e => e.playerId === p.id)).toMatchObject({ academicsAfter: 57, belowRedline: strict })
    expect(plan.academicRiskIds.includes(p.id)).toBe(strict)
    expect(plan.academicRiskIds).not.toContain(boundary.id)
    s.week = 24
    p.academics = 50
    boundary.academics = 52
    runTrainingCamp(s, 'mental_retreat', fixed)
    expect(p.academics).toBe(strict ? 58 : 56)
    expect(boundary.academics).toBe(58)
  })

  it('精明后勤与初始羁绊叠加，第 25 周检修翻倍后才取整', () => {
    const s = fresh(['upkeep_cut'])
    // 51 × 2 × 0.95 × 0.8 = 77.52
    expect(facilityBaseUpkeep(s, 51, 2)).toBe(78)
    expect(facilityWeeklyUpkeep(s, 51, 2)).toBe(78)
    s.week = 25
    expect(facilityBaseUpkeep(s, 51, 2)).toBe(78)
    expect(facilityWeeklyUpkeep(s, 51, 2)).toBe(155)
  })

  it('继承高属性门将时门神加成不突破品质上限', () => {
    const gene = { ...fresh().roster[0].stats, defense: 1250, gk: 1250 }
    const s = createInitialGameState('normal', '青禾', '林小雨', 'GK',
      { gene, funds: 0, badges: [], unlockedCGs: [], unlockedEndings: [] }, { perks: ['starter_sr_gk'] })
    const keeper = starter(s, 0)
    expect(keeper.isProtagonist).toBe(true)
    expect(keeper.stats.gk).toBe(statCap(keeper))
    expect(keeper.stats.defense).toBe(statCap(keeper))
  })

  it('粉丝开局首周分红计入周报，明细之和等于资金净变化', () => {
    const s = fresh(['fan_kickstart'])
    const r = advanceWeekWithSummary(s, fixed)
    expect(r.fanIncome).toBe(360)
    expect(r.baseSubsidy + r.facilityIncome + r.monthlySubsidy + r.sponsorIncome + r.fanIncome + r.examReward
      + r.upkeepShortfall - r.upkeep + r.salaryShortfall - r.coachSalary - r.practiceFee).toBe(r.netFunds)
  })

  it('默认开局与全选开局均严格往返，零层试炼塔省略', () => {
    const base = createInitialGameState('normal', '青禾实验中学', '林小雨', 'FW')
    expect(base).toStrictEqual(fresh())
    expect(base).toMatchObject({ activePerks: [], challengeModifiers: [], freeScoutUsed: false, funds: 180000, trainingPoints: 30 })
    const all = fresh(ngPlusPerks.map(p => p.id), challengeModifiers.map(c => c.id))
    expect(all.funds).toBe(94000)
    expect(challengeScoreMultiplier(all.challengeModifiers)).toBeCloseTo(2.07)
    for (const state of [base, all]) {
      expect(reload(state)).toStrictEqual(state)
      expect(reload(state).expedition).not.toHaveProperty('towerBest')
    }
  })

  it('启动基金、训练点、门神、初始学业、考试加权和主场热度各自生效', () => {
    const s = fresh(['extra_funds', 'extra_tp', 'starter_sr_gk', 'academic_floor', 'fan_kickstart'])
    const base = fresh()
    expect(s.funds - base.funds).toBe(8000)
    expect(s.trainingPoints - base.trainingPoints).toBe(60)
    expect(starter(s, 0)).toMatchObject({ quality: 'SR', position: 'GK' })
    for (const k of ['gk', 'defense'] as const) expect(starter(s, 0).stats[k] - starter(base, 0).stats[k]).toBe(6)
    expect(s.roster.map(p => p.academics)).toEqual(base.roster.map(p => p.academics + 8))
    expect(examRequirements(s).bonus - examRequirements(base).bonus).toBe(4)
    expect(s.clubCulture).toMatchObject({ fans: 200, heat: 20 })
  })

  it('设施维护与教练签约、月薪按折扣实际结算', () => {
    const s = fresh(['upkeep_cut', 'coach_discount'])
    const base = fresh()
    expect(weeklyBudget(s).bill.upkeep).toBe(Math.round(weeklyBudget(base).bill.upkeep * .8))
    const start = s.funds
    recruitCoach(s, 'lu_zhenyue')
    expect(start - s.funds).toBe(4500)
    expect(weeklyBudget(s).bill.coachSalary).toBe(0)
    s.week = 52
    expect(weeklyBudget(s).bill.coachSalary).toBe(900)
  })

  it.each(['campus', 'city'] as const)('%s 仅首次免费，读档后另一档也照常付费', tier => {
    const s = fresh(['free_scout'])
    expect(scoutCost(s, tier)).toBe(0)
    expect(scoutCost(s, 'elite')).toBe(45000)
    s.funds = 0
    if (tier === 'city') expect(canRunScout(s, tier).ok).toBe(false)
    s.reputation = 30
    const ap = s.actionPoints
    s.actionPoints = 0
    expect(canRunScout(s, tier).ok).toBe(false)
    s.actionPoints = ap
    runScout(s, tier, 'any', fixed)
    expect(s).toMatchObject({ freeScoutUsed: true, funds: 0, actionPoints: ap - 1 })
    dismissScoutOffer(s)
    const restored = reload(s)
    expect(restored).toStrictEqual(s)
    const other = tier === 'campus' ? 'city' : 'campus'
    expect(scoutCost(restored, 'campus')).toBe(6000)
    expect(scoutCost(restored, 'city')).toBe(18000)
    expect(canRunScout(restored, other).ok).toBe(false)
    restored.funds = 18000
    runScout(restored, other, 'any', fixed)
    expect(restored.funds).toBe(other === 'city' ? 0 : 12000)
  })

  it('名校特招不消耗首免，纯血青训不能用首免绕过', () => {
    const s = fresh(['free_scout'])
    s.reputation = 120
    runScout(s, 'elite', 'any', fixed)
    expect(s.funds).toBe(135000)
    expect(s.freeScoutUsed).toBe(false)
    const blocked = fresh(['free_scout'], ['pure_academy'])
    const before = structuredClone(blocked)
    expect(canRunScout(blocked, 'campus').ok).toBe(false)
    expect(() => runScout(blocked, 'campus', 'any', fixed)).toThrow('纯血青训')
    expect(blocked).toStrictEqual(before)
  })

  it('高压魔鬼只提高正式赛对手倍率', () => {
    for (const tier of ['practice', 'school_league', 'city_cup', 'national_cup', 'world_cup'] as const) {
      const s = fresh([], ['iron_schedule'])
      s.pendingMatch = fixture(s, tier, 1, tier + '_1')
      expect(createMatch(s, fixed).opponentMultiplier).toBeCloseTo(tier === 'practice' ? 1 : 1.08)
    }
  })

  it('极限预算减半开局经费，并削减每周基础补贴', () => {
    const base = fresh()
    const s = fresh([], ['tight_budget'])
    expect(s.funds).toBe(base.funds / 2)
    expect(weeklyBudget(s).bill.baseSubsidy).toBe(350)
    expect(weeklyBudget(base).bill.income - weeklyBudget(s).bill.income).toBe(150)
  })

  it('重点名校提高考试红线，实际毕业按 1.15 倍计分', () => {
    const s = fresh([], ['strict_exam'])
    expect(examRequirements(s).line - examRequirements(fresh()).line).toBe(8)
    s.week = 52
    s.year = 3
    s.trophies = ['city_cup']
    s.reputation = 200
    advanceWeek(s, fixed)
    expect(s.completed).toBe(true)
    expect(s.graduationScore).toBe(Math.round((s.reputation + 100) * 1.15))
  })
})

// Encode deliberately malformed wire payloads independently of the exporter.
function wire(data: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(data))
  return 'FA1:' + btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

describe('C · 梦幻 11 人阵容码', () => {
  it('UTF-8 快照按首发顺序无损往返，包含装备共鸣、中文名、副位置和觉醒', () => {
    const s = fresh()
    s.schoolName = '星河🌟实验中学'
    s.year = 2
    s.trophies = ['school_league', 'city_cup']
    const p = starter(s, 10)
    p.name = '秦一鸣'
    p.level = 20
    p.quality = 'SSR'
    p.secondaryPosition = 'MF'
    p.awakening = 'lethal_ace'
    p.traits = ['finisher', 'sprinter']
    p.loadout = ['boots-R', 'pads-R', 'band-R', 'shot-R', 'shot-SR']
    const before = structuredClone(s)
    const code = exportSquadCode(s)
    expect(code).toMatch(/^FA1:[A-Za-z0-9_-]+$/)
    const payload = importSquadCode(' \n' + code + '\t ')
    expect(payload).toMatchObject({ v: 1, schoolName: s.schoolName, year: 2, trophies: 2, formation: s.formation })
    expect(payload.ovr).toBeGreaterThan(0)
    expect(payload.players).toStrictEqual(s.lineupIds.map((_, i) => {
      const player = starter(s, i)
      return {
        name: player.name, position: player.position, level: player.level, quality: player.quality,
        traits: player.traits, stats: equippedPlayer(player).stats,
        ...(player.secondaryPosition && { secondaryPosition: player.secondaryPosition }),
        ...(player.awakening && { awakening: player.awakening }),
      }
    }))
    expect(payload.players[10].stats.shooting).toBeGreaterThan(p.stats.shooting)
    expect(s).toStrictEqual(before)
  })

  it('校名按码点截断，导出限制能力值，导入仅保留三项不同的合法特技', () => {
    const s = fresh()
    s.schoolName = '一二三四五六七八九十星🌟实验中学'
    starter(s, 0).stats.gk = 149
    starter(s, 0).stats.shooting = 0
    const payload = importSquadCode(exportSquadCode(s))
    expect(payload.schoolName).toBe('一二三四五六七八九十星🌟')
    expect(payload.players[0].stats).toMatchObject({ gk: 130, shooting: 1 })
    payload.players[0].traits = ['unknown', 'safe_hands', 'safe_hands', 'stopper', 'iron_lung', 'finisher']
    expect(importSquadCode(wire(payload)).players[0].traits).toEqual(['safe_hands', 'stopper', 'iron_lung'])
  })

  it.each(['', 'FA2:abcd', 'FA1:%%%', 'FA1:A', 'FA1:_w', 'FA1:eA', 'FA1:'])('拒绝损坏或不兼容的阵容码 %s', code => {
    expect(() => importSquadCode(code)).toThrow(/阵容码/)
  })

  it('拒绝错误版本、伪造阵型、空校名、非法学年、奖杯数、总评和首发人数', () => {
    const payload = importSquadCode(exportSquadCode(fresh()))
    for (const invalid of [
      { v: 2 }, { formation: 'constructor' }, { formation: '9-1' }, { schoolName: '  ' }, { year: 4 },
      { trophies: -1 }, { ovr: undefined }, { players: payload.players.slice(1) }, { players: [...payload.players, payload.players[0]] },
    ]) expect(() => importSquadCode(wire({ ...payload, ...invalid }))).toThrow()
  })

  it('逐项拒绝缺失字段、非法球员和越界或非数字的任一属性', () => {
    const payload = importSquadCode(exportSquadCode(fresh()))
    const p = payload.players[0]
    for (const invalid of [
      { name: '' }, { name: '林'.repeat(13) }, { name: '林\n雨' }, { name: '林\u007f雨' },
      { position: 'ST' }, { secondaryPosition: '??' }, { secondaryPosition: p.position }, { quality: 'UR' }, { level: 31 },
      { awakening: 'unknown' }, { stats: undefined }, { traits: undefined },
    ]) {
      const players = [{ ...p, ...invalid }, ...payload.players.slice(1)]
      expect(() => importSquadCode(wire({ ...payload, players }))).toThrow(/球员/)
    }
    for (const k of Object.keys(p.stats)) {
      for (const bad of [undefined, NaN, '80', 0, 131]) {
        payload.players[0] = { ...p, stats: { ...p.stats, [k]: bad } }
        expect(() => importSquadCode(wire(payload))).toThrow(/属性/)
      }
    }
  })

  it('同一球员可有两项专属特技，第二人藏在第四项的专属特技仍会被拒绝', () => {
    const payload = importSquadCode(exportSquadCode(fresh()))
    payload.players[0].traits = ['goal_machine', 'true_leader']
    expect(importSquadCode(wire(payload)).players[0].traits).toEqual(payload.players[0].traits)
    payload.players[1].traits = ['sprinter', 'safe_hands', 'stopper', 'true_leader']
    expect(() => importSquadCode(wire(payload))).toThrow(/专属/)
  })

  it('拒绝缺员或同一球员重复首发，避免生成好友无法使用的阵容码', () => {
    const s = fresh()
    s.lineupIds[1] = s.lineupIds[0]
    expect(() => exportSquadCode(s)).toThrow(/11/)
    s.lineupIds.pop()
    expect(() => exportSquadCode(s)).toThrow(/11/)
  })

  it('两个传奇队均可切磋，赛前赛后完整状态一致，统计与逐球记录可核对', () => {
    const s = fresh(['free_scout'], ['iron_schedule'])
    s.actionPoints = 0
    s.funds = 0
    s.week = 6
    s.pendingMatch = fixture(s, 'school_league', 1, 'school_league_1')
    s.scheduledPractices.push({ year: 1, week: 7, rivalId: 'practice_1' })
    s.rivalRecords!.school_league_1 = { wins: 2, losses: 1, draws: 0, gf: 4, ga: 3 }
    s.chemistryPairs = { [s.lineupIds.slice(-2).sort().join('|')]: 12 }
    starter(s, 9).fatigue = 70
    starter(s, 9).loadout = ['boots-R', 'shot-R']
    starter(s, 9).awakening = 'lethal_ace'
    starter(s, 10).position = 'MF'
    starter(s, 10).secondaryPosition = 'FW'
    const before = structuredClone(s)
    expect(presetDreamCodes).toHaveLength(2)
    const teams = presetDreamCodes.map(importSquadCode)
    expect(teams[0].schoolName).not.toBe(teams[1].schoolName)
    for (const opponent of teams) {
      const awayBefore = structuredClone(opponent)
      function replay() {
        let seed = 42
        return simulateDreamMatch(s, opponent, () => (seed = seed * 16807 % 2147483647) / 2147483647)
      }
      const r = replay()
      expect(s).toStrictEqual(before)
      expect(opponent).toStrictEqual(awayBefore)
      expect(replay()).toStrictEqual(r)
      expect(r.homeSchool).toBe(s.schoolName)
      expect(r.awaySchool).toBe(opponent.schoolName)
      expect(r.homePossession).toBeGreaterThanOrEqual(0)
      expect(r.homePossession).toBeLessThanOrEqual(100)
      expect(r.homeShots).toBeGreaterThanOrEqual(r.homeShotsOnTarget)
      expect(r.awayShots).toBeGreaterThanOrEqual(r.awayShotsOnTarget)
      expect(r.homeShotsOnTarget).toBeGreaterThanOrEqual(r.homeGoals)
      expect(r.awayShotsOnTarget).toBeGreaterThanOrEqual(r.awayGoals)
      expect(r.goals.filter(g => g.side === 'home')).toHaveLength(r.homeGoals)
      expect(r.goals.filter(g => g.side === 'away')).toHaveLength(r.awayGoals)
      const home = s.lineupIds.map((_, i) => starter(s, i).name)
      const away = opponent.players.map(p => p.name)
      for (const [i, g] of r.goals.entries()) {
        expect(g.minute).toBeGreaterThanOrEqual(r.goals[i - 1]?.minute ?? 1)
        expect(g.minute).toBeLessThanOrEqual(90)
        expect(g.side === 'home' ? home : away).toContain(g.scorer)
      }
      expect([...home, ...away]).toContain(r.mvpName)
      expect(r.summary).toContain('90')
    }
    expect(s).toStrictEqual(before)
  })

  it('镜像阵容用相同控球判定，传控觉醒会改变球权，虚报总评不会', () => {
    const s = fresh()
    const opponent = importSquadCode(exportSquadCode(s))
    const possession = () => simulateDreamMatch(s, opponent, () => .51).homePossession
    expect(possession()).toBe(0)
    opponent.ovr = 1
    expect(possession()).toBe(0)
    starter(s, 5).awakening = 'maestro'
    expect(possession()).toBe(100)
  })

  it('双方均有进球时按分钟和球队区分同名射手', () => {
    const s = fresh()
    const opponent = importSquadCode(exportSquadCode(s))
    // Alternate possession and force a shot, on-target attempt and goal each minute.
    let draw = 0
    const r = simulateDreamMatch(s, opponent, () => draw++ % 10 === 5 ? .99 : 0)
    expect(r).toMatchObject({ homeGoals: 45, awayGoals: 45, homePossession: 50 })
    expect(r.goals).toHaveLength(90)
    expect(r.goals[0]).toMatchObject({ minute: 1, side: 'home' })
    expect(r.goals[89]).toMatchObject({ minute: 90, side: 'away', scorer: r.goals[0].scorer })
  })

  it('无射门的 90 分钟也完整结束，毕业后仍可切磋', () => {
    const s = fresh()
    s.completed = true
    const before = structuredClone(s)
    const r = simulateDreamMatch(s, importSquadCode(presetDreamCodes[0]), () => .999)
    expect(r).toMatchObject({ homeGoals: 0, awayGoals: 0, homeShots: 0, awayShots: 0, goals: [] })
    expect(s).toStrictEqual(before)
  })
})
