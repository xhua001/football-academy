import { describe, expect, it } from 'vitest'
import { awakeningCost, canRunTrainingCamp, runTrainingCamp, learnSecondaryPosition, awakenPlayer, canAwakenPlayer } from '../src/engine/developmentEngine'
import { scoutRival, canScoutRival, settleYearlyAwards, recordMatchHonorsData } from '../src/engine/honorsEngine'
import {
  runClubActivity, canRunClubActivity, weeklyFanIncome, inductAlumni, inviteAlumniMentor, canInviteAlumniMentor, homeAtmosphereBonus,
} from '../src/engine/clubCultureEngine'
import { weeklyBudget } from '../src/engine/managementEngine'
import { createMatch, simulateMatch } from '../src/engine/matchEngine'
import { settleMatchResult, type MatchResult } from '../src/engine/settlement'
import { statCap } from '../src/engine/progressionEngine'
import { createInitialGameState, effectiveStats, validateLineup } from '../src/engine/protagonist'
import { schedulePracticeMatch } from '../src/engine/seasonEngine'
import { evaluateLineupChemistry } from '../src/engine/tacticsEngine'
import { migrateGameState, serializeGameState } from '../src/engine/saveManager'

const seeded = (seed = 7) => {
  let x = seed
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648
    return x / 2147483648
  }
}
const fresh = () => createInitialGameState('normal', '晨光高中', '林辰', 'MF')
const roundtrip = (s: ReturnType<typeof fresh>) => expect(migrateGameState(serializeGameState(s))).toEqual(s)

describe('v1.7 模块 A：特训合宿营 / 副位置 / 王牌觉醒', () => {
  it('A-1: 合宿营仅在节假日窗口开放、每窗口每学年 1 次，结算属性/经验/资源', () => {
    const s = fresh()
    s.funds = 50000; s.trainingPoints = 200
    expect(canRunTrainingCamp(s, 'stamina_hell').ok).toBe(false)
    s.week = 4
    const p = s.roster.find(x => !x.isProtagonist)!
    const stamina = p.stats.stamina, speed = p.stats.speed
    const ap = s.actionPoints, funds = s.funds, tp = s.trainingPoints
    const report = runTrainingCamp(s, 'stamina_hell', () => 0.999)
    expect(report.participants).toBe(s.roster.length)
    expect(p.stats.stamina).toBe(Math.min(statCap(p), stamina + 3))
    expect(p.stats.speed).toBe(Math.min(statCap(p), speed + 2))
    expect(s.actionPoints).toBe(ap - 2)
    expect(s.funds).toBe(funds - 4000)
    expect(s.trainingPoints).toBe(tp - 12)
    expect(canRunTrainingCamp(s, 'mental_retreat').ok).toBe(false)
    s.week = 21; s.actionPoints = 10
    expect(canRunTrainingCamp(s, 'mental_retreat').ok).toBe(true)
    runTrainingCamp(s, 'mental_retreat')
    expect(s.campTracker?.completedWindows).toEqual(['Y1-national', 'Y1-winter'])
    roundtrip(s)
  })

  it('A-2: 副位置首发视同本位，无错位折损与警告，可计入战术连线', () => {
    const s = fresh()
    s.funds = 50000; s.trainingPoints = 200
    const df = s.roster.find(p => p.position === 'DF' && !p.isProtagonist)!
    const before = effectiveStats(df, 'MF')
    learnSecondaryPosition(s, df.id, 'MF')
    expect(df.secondaryPosition).toBe('MF')
    const after = effectiveStats(df, 'MF')
    expect(after.defense).toBeGreaterThan(before.defense)
    expect(after).toEqual(effectiveStats(df, 'DF'))
    expect(() => learnSecondaryPosition(s, df.id, 'MF')).toThrow('已掌握')
    // Put the DF into an MF slot: no mismatch warning
    const mfSlot = s.lineupIds.findIndex(id => s.roster.find(p => p.id === id)?.position === 'MF')
    const dfIdx = s.lineupIds.indexOf(df.id)
    if (dfIdx >= 0) { [s.lineupIds[dfIdx], s.lineupIds[mfSlot]] = [s.lineupIds[mfSlot], s.lineupIds[dfIdx]] } else s.lineupIds[mfSlot] = df.id
    const warnings = validateLineup(s).warnings
    expect(warnings.some(w => w.startsWith(df.name))).toBe(false)
    const chem = evaluateLineupChemistry(s.lineupIds.map(id => s.roster.find(p => p.id === id)), s.formation)
    expect(chem).toBeTruthy()
    roundtrip(s)
  })

  it('A-3: Lv.12+ 王牌觉醒终身唯一，属性提升且上限 +5', () => {
    const s = fresh()
    s.funds = 50000; s.trainingPoints = 500
    const fw = s.roster.find(p => p.position === 'FW' && !p.isProtagonist)!
    fw.level = 11
    expect(canAwakenPlayer(s, fw.id, 'lethal_ace').ok).toBe(false)
    fw.level = awakeningCost.minLevel
    const capBefore = statCap(fw), shoot = fw.stats.shooting
    awakenPlayer(s, fw.id, 'lethal_ace')
    expect(fw.awakening).toBe('lethal_ace')
    expect(statCap(fw)).toBe(capBefore + 5)
    expect(fw.stats.shooting).toBe(Math.min(statCap(fw), shoot + 4))
    expect(canAwakenPlayer(s, fw.id, 'maestro').ok).toBe(false)
    roundtrip(s)
  })
})

describe('v1.7 模块 B：宿敌侦察 / 赛季数据 / 年度奖项', () => {
  it('B-1: 侦察生效且未匹配心态时比赛结果与未侦察完全一致', () => {
    const base = fresh()
    schedulePracticeMatch(base, 'practice_1')
    const intelState = migrateGameState(serializeGameState(base))
    intelState.funds = 50000
    expect(canScoutRival(intelState, 'practice_1').ok).toBe(true)
    const intel = scoutRival(intelState, 'practice_1')
    expect(intel.topPlayers).toHaveLength(3)
    expect(canScoutRival(intelState, 'practice_1').ok).toBe(false)
    intelState.rivalIntel!.practice_1.counterMentality = 'attack'
    expect(createMatch(base, seeded()).intelCounter).toBeNull()
    expect(createMatch(intelState, seeded()).intelCounter).toBe('attack')
    const m1 = simulateMatch(base, seeded(11))
    const m2 = simulateMatch(intelState, seeded(11))
    expect([m2.homeGoals, m2.awayGoals]).toEqual([m1.homeGoals, m1.awayGoals])
    expect(m2.events).toEqual(m1.events)
  })

  it('B-2: 结算累计宿敌战绩与个人数据，学年颁奖发放奖金与粉丝且不重复', () => {
    const s = fresh()
    schedulePracticeMatch(s, 'practice_1')
    const m = simulateMatch(s, seeded(3))
    settleMatchResult(s, m as unknown as MatchResult, seeded(5))
    const rec = s.rivalRecords!.practice_1
    expect(rec.wins + rec.draws + rec.losses).toBe(1)
    expect(rec.gf).toBe(m.homeGoals)
    const entries = Object.values(s.seasonStats!)
    expect(entries.length).toBeGreaterThanOrEqual(11)
    expect(entries.reduce((n, e) => n + e.goals, 0)).toBe(m.events.filter(e => e.side === 'home' && (e.type === 'goal' || e.type === 'goal_machine')).length)
    // Guarantee award categories with synthetic events
    const striker = s.roster.find(p => p.position === 'FW')!
    const mid = s.roster.find(p => p.position === 'MF' && p.id !== striker.id)!
    const gk = s.roster.find(p => p.position === 'GK')!
    recordMatchHonorsData(s, 'practice_2', 3, 0, {
      matchId: 'x', homeGoals: 3, awayGoals: 0, savesByPlayer: { [gk.id]: 4 },
      events: [{ minute: 10, type: 'goal', side: 'home', playerId: striker.id, partnerId: mid.id, text: '' }],
    }, [striker.id, mid.id, gk.id])
    const funds = s.funds, fans = s.clubCulture!.fans
    const award = settleYearlyAwards(s)!
    expect(award.goldenBoot).toBeTruthy()
    expect(award.assistKing).toBeTruthy()
    expect(award.goldenGlove?.playerId).toBe(gk.id)
    expect(award.mvp).toBeTruthy()
    expect(s.funds).toBe(funds + 6000 + 5000 + 5000 + 8000)
    expect(s.clubCulture!.fans).toBe(fans + 180 + 140 + 140 + 260)
    expect(settleYearlyAwards(s)).toBeNull()
    roundtrip(s)
  })
})

describe('v1.7 模块 C：社团粉丝 / 校园活动 / 名宿墙', () => {
  it('C-1: 初始零粉丝零变化；活动每周限 1 次；粉丝达标解锁周边收入与主场光环', () => {
    const s = fresh()
    expect(weeklyFanIncome(s)).toBe(0)
    expect(weeklyBudget(s).bill.fanIncome).toBe(0)
    expect(homeAtmosphereBonus(s).spiritBonus).toBe(0)
    const funds = s.funds
    runClubActivity(s, 'merch_sale')
    expect(s.clubCulture!.fans).toBe(120)
    expect(s.funds).toBe(funds - 1500 + 2000)
    expect(canRunClubActivity(s, 'open_day').ok).toBe(false)
    expect(weeklyFanIncome(s)).toBe(180)
    const bill = weeklyBudget(s).bill
    expect(bill.fanIncome).toBe(180)
    s.clubCulture!.fans = 700
    expect(homeAtmosphereBonus(s).spiritBonus).toBeCloseTo(0.1)
    s.week = 2
    expect(canRunClubActivity(s, 'open_day').ok).toBe(true)
    roundtrip(s)
  })

  it('C-2: 毕业主力入名宿墙、返校指导有冷却，并通过 Legacy 继承到二周目', () => {
    const s = fresh()
    const seniors = s.roster.filter(p => p.grade === 3 && !p.isProtagonist)
    const inducted = inductAlumni(s, seniors, 1)
    expect(inducted.length).toBe(Math.min(2, seniors.length))
    const alumni = inducted[0]
    const ap = s.actionPoints, tp = s.trainingPoints
    inviteAlumniMentor(s, alumni.id)
    expect(s.actionPoints).toBe(ap - 1)
    expect(s.trainingPoints).toBe(tp + 25)
    expect(canInviteAlumniMentor(s, alumni.id).ok).toBe(false)
    s.week += 8
    expect(canInviteAlumniMentor(s, alumni.id).ok).toBe(true)
    roundtrip(s)
    const legacy = { funds: 0, gene: s.roster[0].stats, unlockedCGs: [], badges: [], unlockedEndings: [], alumniWall: s.clubCulture!.alumniWall }
    const ng = createInitialGameState('normal', '晨光高中', '林辰', 'MF', legacy)
    expect(ng.clubCulture!.alumniWall.map(a => a.id)).toEqual(s.clubCulture!.alumniWall.map(a => a.id))
    roundtrip(ng)
  })
})
