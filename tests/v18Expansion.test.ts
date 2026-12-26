import { describe, expect, it } from 'vitest'
import {
  applyCareService, canEnterMiniCup, canUseCareService, playMiniCup,
} from '../src/engine/careAndCupEngine'
import { getUnlockedCheers, recordAlbumMemory } from '../src/engine/cheerAndAlbumEngine'
import { gainAffection } from '../src/engine/heroineEngine'
import { activateHeroineCheer, createMatch, simulateMatch } from '../src/engine/matchEngine'
import { applyLineupPreset, saveLineupPreset } from '../src/engine/presetEngine'
import { createInitialGameState, validateLineup } from '../src/engine/protagonist'
import { migrateGameState, serializeGameState } from '../src/engine/saveManager'
import { schedulePracticeMatch } from '../src/engine/seasonEngine'
import { settleMatchResult } from '../src/engine/settlement'

const seeded = (seed = 13) => {
  let x = seed
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648
    return x / 2147483648
  }
}
const fresh = () => createInitialGameState('normal', '晨光高中', '林辰', 'MF')
const roundtrip = (s: ReturnType<typeof fresh>) => expect(migrateGameState(serializeGameState(s))).toEqual(s)

describe('v1.8 模块 A：女主赛场声援技与青春回忆相册', () => {
  it('A-1: 羁绊 Lv.3/Lv.5 解锁基础与强化声援技，每场限 1 次，未触发时零影响', () => {
    const s = fresh()
    expect(getUnlockedCheers(s)).toHaveLength(0)
    gainAffection(s, 'lin_qingxia', 50) // Lv.3
    gainAffection(s, 'su_wanqing', 100) // Lv.5 + bond album memory
    const cheers = getUnlockedCheers(s)
    expect(cheers.map(c => [c.heroineId, c.enhanced])).toEqual([
      ['lin_qingxia', false],
      ['su_wanqing', true],
    ])
    expect(s.youthAlbum?.some(m => m.id === 'bond-su_wanqing')).toBe(true)

    schedulePracticeMatch(s, 'practice_1')
    const m1 = createMatch(s, seeded(1))
    expect(m1.availableCheers).toHaveLength(2)
    expect(() => activateHeroineCheer(m1, 'chen_zhiyao')).toThrow('Lv.3')
    activateHeroineCheer(m1, 'lin_qingxia')
    expect(m1.spirit).toBe(30)
    expect(m1.cheerUsed).toBe(true)
    expect(m1.activeCheer?.heroineId).toBe('lin_qingxia')
    expect(() => activateHeroineCheer(m1, 'su_wanqing')).toThrow('已使用')

    const m2 = createMatch(s, seeded(2))
    m2.fatigue[m2.lineupIds[0]] = 25
    activateHeroineCheer(m2, 'su_wanqing')
    expect(m2.fatigue[m2.lineupIds[0]]).toBe(5)
    roundtrip(s)
  })

  it('A-2: 经典大胜自动收录回忆相册且 id 去重，支持存档迁移', () => {
    const s = fresh()
    schedulePracticeMatch(s, 'practice_1')
    settleMatchResult(s, { matchId: s.pendingMatch!.id, homeGoals: 5, awayGoals: 1, finished: true }, seeded(9))
    expect(s.youthAlbum?.some(m => m.category === 'match')).toBe(true)
    const countBefore = s.youthAlbum!.length
    expect(recordAlbumMemory(s, s.youthAlbum![0])).toBe(false)
    expect(s.youthAlbum!.length).toBe(countBefore)
    roundtrip(s)
  })
})

describe('v1.8 模块 B：3 套阵容预设一键切换与离队伤停安全回填', () => {
  it('B-1: 保存与切换阵型/首发/职责，且遇到队员离队或受伤时自动补全有效 11 人', () => {
    const s = fresh()
    s.formation = '4-3-3'
    saveLineupPreset(s, 0, '杯赛主阵')
    s.formation = '5-3-2'
    saveLineupPreset(s, 1)
    expect(s.lineupPresets?.[0]?.formation).toBe('4-3-3')
    expect(s.lineupPresets?.[1]?.formation).toBe('5-3-2')

    // Injure one starter from preset 0 and switch back to preset 0
    const injuredId = s.lineupPresets![0]!.lineupIds[1]
    s.roster.find(p => p.id === injuredId)!.injuryWeeks = 2
    const res = applyLineupPreset(s, 0)
    expect(res.formation).toBe('4-3-3')
    expect(res.replacedCount).toBeGreaterThanOrEqual(1)
    expect(s.lineupIds).not.toContain(injuredId)
    expect(validateLineup(s).valid).toBe(true)
    roundtrip(s)
  })
})

describe('v1.8 模块 C：寒暑假迷你交流杯 + 伤病理疗与考前补习', () => {
  it('C-1: 交流杯仅在寒暑假窗口开放且每窗口每学年限 1 次，夺冠发装备箱并记入相册', () => {
    const s = fresh()
    s.funds = 50000
    expect(canEnterMiniCup(s, 'winter_exchange').ok).toBe(false)
    s.week = 21
    expect(canEnterMiniCup(s, 'winter_exchange').ok).toBe(true)
    // Low RNG guarantees wins in both rounds
    const report = playMiniCup(s, 'winter_exchange', () => 0.01)
    expect(report.placement).toBe('champion')
    expect(report.matches).toHaveLength(2)
    expect(report.lootItemId).toBeTruthy()
    expect(s.discoveredItems).toContain(report.lootItemId!)
    expect(s.youthAlbum?.some(m => m.id === 'minicup-Y1-winter_exchange')).toBe(true)
    expect(canEnterMiniCup(s, 'winter_exchange').ok).toBe(false)

    // Summer international cup guarantees SSR loot
    s.week = 46; s.actionPoints = 10
    const sumReport = playMiniCup(s, 'summer_international', () => 0.01)
    expect(sumReport.placement).toBe('champion')
    expect(sumReport.lootItemId?.endsWith('-SSR')).toBe(true)
    roundtrip(s)
  })

  it('C-2: 定向理疗加速伤愈降疲劳，考前补习提学业并减免停赛', () => {
    const s = fresh()
    s.funds = 30000
    const p = s.roster[1]
    p.fatigue = 10; p.injuryWeeks = 0
    expect(canUseCareService(s, 'rehab_therapy', p.id).ok).toBe(false)
    p.injuryWeeks = 2; p.fatigue = 60
    expect(canUseCareService(s, 'rehab_therapy', p.id).ok).toBe(true)
    applyCareService(s, 'rehab_therapy', p.id)
    expect(p.injuryWeeks).toBe(0)
    expect(p.fatigue).toBe(25)

    p.academics = 50; p.suspendedWeeks = 1
    expect(canUseCareService(s, 'academic_tutoring', p.id).ok).toBe(true)
    applyCareService(s, 'academic_tutoring', p.id)
    expect(p.academics).toBe(68)
    expect(p.suspendedWeeks).toBe(0)

    // Unrelated match simulation remains deterministic
    schedulePracticeMatch(s, 'practice_1')
    const sim = simulateMatch(s, seeded(21))
    expect(sim.finished).toBe(true)
    roundtrip(s)
  })
})
