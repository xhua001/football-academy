import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  defaultClubIdentity, drawCrestCanvas, hydrateClubIdentity, type ClubIdentity,
} from '../src/data/clubIdentity'
import { aceSkillCutIns } from '../src/data/persona'
import { makePlayer } from '../src/data/players'
import { recordAlbumMemory } from '../src/engine/cheerAndAlbumEngine'
import {
  addCoachExp, coachLevelScale, finalizeFreshmanDraft, getCoachProgress,
} from '../src/engine/draftAndCoachEngine'
import { interactWithHeroine } from '../src/engine/heroineEngine'
import { equip } from '../src/engine/loadout'
import { recruitCoach, weeklyBudget } from '../src/engine/managementEngine'
import {
  createMatch, effectiveLineup, previewKeyMoment, resolveKeyMoment, settleMatchResult,
} from '../src/engine/matchEngine'
import {
  canPlayFreeKickMinigame, claimOnboardingBonus, dismissOnboarding, getOnboardingStatus, settleFreeKickMinigame,
} from '../src/engine/minigameAndGuideEngine'
import {
  assignDefaultJerseyNumbers, canPepTalk, pepTalkPlayer, rollWeeklyForm, setPlayerJerseyNumber,
} from '../src/engine/personaEngine'
import { previewTrain, statCap, train } from '../src/engine/progressionEngine'
import { createInitialGameState, validateLineup } from '../src/engine/protagonist'
import { migrateGameState, serializeGameState } from '../src/engine/saveManager'
import {
  advanceWeek, bookPracticeForWeek, cancelBookedPractice, careerWeek, dismissRecruitOffer, hasBlockingPendingMatch,
} from '../src/engine/seasonEngine'
import { fixture } from '../src/engine/tournaments'
import type { GameState } from '../src/engine/types'
import { posterFileName, renderSquadPosterCanvas, savePosterPng } from '../src/renderer/posterRenderer'

const fixed = () => .5
const fresh = (clubIdentity?: ClubIdentity) =>
  createInitialGameState('normal', '青禾实验中学', '林小雨', 'FW', undefined, { clubIdentity })
const reload = (s: GameState) => migrateGameState(serializeGameState(s))
const custom: ClubIdentity = {
  crestId: 'star', crestColor: '#cceeff',
  homeKit: { primary: '#123456', secondary: '#fedcba', shorts: '#101010', pattern: 'stripes' },
  awayKit: { primary: '#efefef', secondary: '#abcdef', shorts: '#304050', pattern: 'hoops' },
}

function spring(s = fresh()) {
  s.week = 52
  return advanceWeek(s, fixed)
}

function practice(s: GameState) {
  s.pendingMatch = fixture(s, 'practice', 1, 'practice_1')
  const match = createMatch(s, fixed)
  match.keyMoment = { kind: 'one_on_one', playerId: match.lineupIds[10], choices: ['推射', '过人', '爆射'] }
  return match
}

afterEach(() => { vi.unstubAllGlobals() })

describe('1 · 背号、状态与毕业记忆', () => {
  it('默认背号唯一，纠正重复和越界号码时保留已有合法背号', () => {
    const { roster } = fresh()
    const numbers = () => roster.map(p => p.jerseyNumber)
    expect(roster[0].jerseyNumber).toBe(10)
    expect(roster.find(p => p.position === 'GK')!.jerseyNumber).toBe(1)
    expect(new Set(numbers()).size).toBe(roster.length)
    roster[1].jerseyNumber = 10
    roster[2].jerseyNumber = 100
    delete roster[3].jerseyNumber
    roster[4].jerseyNumber = 99
    assignDefaultJerseyNumbers(roster)
    expect(numbers().every(n => Number.isInteger(n) && n! >= 1 && n! <= 99)).toBe(true)
    expect(new Set(numbers()).size).toBe(roster.length)
    expect(roster[4].jerseyNumber).toBe(99)
    const before = numbers()
    assignDefaultJerseyNumbers(roster)
    expect(numbers()).toEqual(before)
  })

  it('占用号码互换，拒绝非法号码且不改变名单', () => {
    const s = fresh()
    const [p, other] = s.roster
    const original = [p.jerseyNumber, other.jerseyNumber]
    expect(setPlayerJerseyNumber(s, p.id, other.jerseyNumber!)).toEqual({ swappedWith: other.name })
    expect([other.jerseyNumber, p.jerseyNumber]).toEqual(original)
    const before = structuredClone(s)
    for (const n of [0, 1.5, 100]) expect(() => setPlayerJerseyNumber(s, p.id, n)).toThrow()
    expect(s).toStrictEqual(before)
  })

  it.each([0, 1, 5])('继承名宿专长最多 +2，剩余空间 %i；换名宿不重复加点和记忆', room => {
    const s = spring()
    const [a, b] = s.clubCulture!.alumniWall
    const p = s.roster[0]
    const stat = a.specialtyStat
    const start = statCap(p) - room
    p.stats[stat] = start
    const bonus = Math.min(room, 2)
    expect(setPlayerJerseyNumber(s, p.id, a.jerseyNumber!).inherited).toStrictEqual({ alumniName: a.name, stat, bonus })
    expect(p.stats[stat]).toBe(start + bonus)
    const after = { ...p.stats }
    expect(setPlayerJerseyNumber(s, p.id, b.jerseyNumber!).inherited).toBeUndefined()
    expect(p.inheritedFrom).toBe(a.name + ' #' + a.jerseyNumber)
    expect(p.stats).toStrictEqual(after)
    expect(s.youthAlbum!.filter(m => m.id === 'jersey-' + p.id)).toEqual([
      expect.objectContaining({ category: 'bond', detail: expect.stringContaining(a.name) }),
    ])
  })

  it('高士气、疲劳和复出影响状态，换周重新抽取', () => {
    const s = fresh()
    const [fit, tired, back, regular] = s.roster
    fit.morale = back.morale = 90
    tired.fatigue = 80
    rollWeeklyForm(s, () => .3, new Set([back.id]))
    expect([fit.form, tired.form, back.form, regular.form]).toEqual(['hot', 'cold', 'cold', 'normal'])
    advanceWeek(s, fixed)
    expect(fit.form).toBe('good')
  })

  it('4-4-2 没有速度加成，比赛按每名球员的状态取整且不改基础属性', () => {
    const m = practice(fresh())
    const p = m.home.find(p => p.id === m.lineupIds[10])!
    const base = effectiveLineup(m)[10].stats.speed
    const stats = { ...p.stats }
    for (const [form, scale] of [['cold', .94], ['normal', 1], ['good', 1.04], ['hot', 1.08]] as const) {
      p.form = form
      expect(effectiveLineup(m)[10].stats.speed).toBe(Math.round(base * scale))
    }
    expect(p.stats).toStrictEqual(stats)
  })

  it('谈话全队每周一次，0 AP 可用，状态升一档且士气封顶', () => {
    const s = fresh()
    s.actionPoints = 0
    const [p, q] = s.roster
    p.morale = 70
    pepTalkPlayer(s, p.id)
    expect(p).toMatchObject({ form: 'good', morale: 76 })
    expect(s).toMatchObject({ actionPoints: 0, lastPepTalkWeek: 1 })
    expect(canPepTalk(s)).toBe(false)
    expect(() => pepTalkPlayer(s, q.id)).toThrow()
    advanceWeek(s, fixed)
    expect(canPepTalk(s)).toBe(true)
    q.morale = 99
    pepTalkPlayer(s, q.id)
    expect(q.morale).toBe(100)
  })

  it.each(['lethal_ace', 'maestro', 'speedster', 'iron_captain', 'iron_lung', 'guardian_wall'] as const)(
    '%s 在进球或扑救事件中带出对应的王牌信息', awakening => {
      const s = fresh()
      const saving = awakening === 'guardian_wall'
      const p = s.roster.find(p => p.id === s.lineupIds[saving ? 0 : 10])!
      p.awakening = awakening
      const m = practice(s)
      if (saving) m.keyMoment = { kind: 'keeper_save', playerId: p.id, choices: ['左', '中', '右'] }
      resolveKeyMoment(m, 0, () => 0)
      expect(m.events.at(-1)).toMatchObject({
        type: saving ? 'save' : 'goal', playerId: p.id,
        aceSkill: { awakeningId: awakening, playerName: p.name, ...aceSkillCutIns[awakening] },
      })
    })

  it('每名离队学长有一封毕业信，超过 60 条时先淘汰普通回忆', () => {
    const s = fresh()
    const seniors = s.roster.filter(p => p.grade === 3)
    expect(seniors.length).toBeGreaterThan(0)
    spring(s)
    const letters = s.youthAlbum!.filter(m => m.category === 'farewell')
    expect(letters.map(m => m.id)).toEqual(seniors.map(p => 'farewell-Y1-' + p.id))
    for (let i = 0; i < 65; i++) recordAlbumMemory(s, {
      id: 'game-' + i, category: 'match', title: '赛后', detail: '精彩瞬间', year: 2, week: 1,
    })
    expect(s.youthAlbum).toHaveLength(60)
    expect(s.youthAlbum!.some(m => m.id === 'game-0')).toBe(false)
    expect(reload(s).youthAlbum!.filter(m => m.category === 'farewell')).toStrictEqual(letters)
  })
})

function posterBrowser() {
  const noop = () => {}
  const colors: unknown[] = []
  const labels: string[] = []
  const ctx = {
    fillStyle: '' as unknown, strokeStyle: '' as unknown, lineWidth: 0, lineJoin: 'round' as const,
    fill() { colors.push(this.fillStyle) },
    fillText(text: string) { labels.push(text) },
    createLinearGradient: () => ({ addColorStop: noop }),
    beginPath: noop, arcTo: noop, arc: noop, moveTo: noop, lineTo: noop, transform: vi.fn(),
    stroke: noop, strokeRect: noop, fillRect: noop, save: noop, restore: noop,
  }
  const canvas = {
    getContext: () => ctx, toDataURL: () => 'data:image/png;base64,iVBORw==',
    toBlob: vi.fn((done: BlobCallback) => done(new Blob(['png'], { type: 'image/png' }))),
  }
  const link = { click: vi.fn(), remove: vi.fn(), href: '', download: '' }
  vi.stubGlobal('document', {
    createElement: (tag: string) => tag === 'canvas' ? canvas : link,
    body: { appendChild: noop },
  })
  vi.stubGlobal('URL', {})
  vi.stubGlobal('navigator', { userAgent: 'Desktop' })
  return { ctx, canvas, colors, labels, link }
}

describe('2 · 球衣与队徽', () => {
  it('开局复制默认形象，损坏的颜色、图案和队徽分别回退，保留其他自定义项', () => {
    const s = fresh()
    expect(s.clubIdentity).toStrictEqual(defaultClubIdentity)
    expect(s.clubIdentity!.homeKit).not.toBe(defaultClubIdentity.homeKit)
    expect(hydrateClubIdentity({
      homeKit: { ...custom.homeKit, primary: '#abc', shorts: 'red' },
      awayKit: { ...custom.awayKit, secondary: '#12zz34', pattern: 'bad' },
      crestId: 'unknown', crestColor: 'ffffff',
    })).toStrictEqual({
      ...defaultClubIdentity,
      homeKit: { ...defaultClubIdentity.homeKit, secondary: custom.homeKit.secondary, pattern: 'stripes' },
      awayKit: { ...defaultClubIdentity.awayKit, primary: custom.awayKit.primary, shorts: custom.awayKit.shorts },
    })
  })

  it('星形队徽、主场双色与全部首发背号绘制到海报', () => {
    const { ctx, colors, labels } = posterBrowser()
    const { homeKit, crestId, crestColor } = custom
    drawCrestCanvas(ctx, crestId, homeKit.primary, crestColor, 80, 90, 25)
    expect(ctx.transform).toHaveBeenCalledWith(.5, 0, 0, .5, 55, 65)
    expect(colors).toEqual([homeKit.primary, homeKit.primary, crestColor])
    colors.length = 0
    const s = fresh(custom)
    expect(s.clubIdentity).toStrictEqual(custom)
    setPlayerJerseyNumber(s, s.lineupIds[3], 98)
    renderSquadPosterCanvas(s, 'lineup')
    expect(colors.slice(0, 3)).toEqual([homeKit.primary, homeKit.primary, crestColor])
    expect(colors.filter(c => c === homeKit.secondary)).toHaveLength(11)
    expect(labels.filter(t => t.startsWith('#'))).toEqual(s.lineupIds.map(id =>
      '#' + s.roster.find(p => p.id === id)!.jerseyNumber))
    expect(labels).toContain('#98')
  })
})

describe('3 · 春季招新与执教成长', () => {
  it('连续 156 周不操作选秀，两次升学均自动录取 4 人，W3 关闭选秀且正常毕业', () => {
    const s = fresh()
    const springs: number[] = []
    let enrolled: string[] = []
    const roll = () => .25
    for (let week = 1; week <= 156; week++) {
      expect(careerWeek(s)).toBe(week)
      expect(s.completed).toBe(false)
      if (s.year > 1 && s.week <= 2) {
        const draft = s.pendingFreshmanDraft!
        expect(draft).toMatchObject({ year: s.year, expiresWeek: 2 })
        expect(hasBlockingPendingMatch(s)).toBe(false)
        expect(draft.candidates).toHaveLength(8)
        expect(new Set(draft.candidates.map(p => p.id)).size).toBe(8)
        expect(draft.candidates.some(p => p.quality === 'SR')).toBe(true)
        expect(draft.defaultEnrolledIds).toHaveLength(4)
        if (s.week === 1) {
          springs.push(s.year)
          enrolled = s.roster.filter(p => p.grade === 1).map(p => p.id)
        }
        expect(draft.defaultEnrolledIds).toEqual(enrolled)
        expect(draft.candidates.filter(p => s.roster.some(r => r.id === p.id)).map(p => p.id)).toEqual(enrolled)
      }
      if (s.year > 1 && s.week === 3) {
        expect(s.pendingFreshmanDraft).toBeNull()
        expect(s.roster.filter(p => p.grade === 1).map(p => p.id)).toEqual(enrolled)
        expect(() => finalizeFreshmanDraft(s, enrolled)).toThrow()
      }
      if (s.pendingMatch) {
        settleMatchResult(s, { matchId: s.pendingMatch.id, homeGoals: 2, awayGoals: 0 }, roll)
        dismissRecruitOffer(s)
      }
      advanceWeek(s, roll)
    }
    expect(springs).toEqual([2, 3])
    expect(s).toMatchObject({ completed: true, year: 3, week: 52, pendingFreshmanDraft: null })
  })

  it('满 28 人仍能 8 选 4，换出新生的装备退回背包并清空受影响的远征队', () => {
    const s = spring()
    const draft = s.pendingFreshmanDraft!
    for (let i = s.roster.length; i < 28; i++) s.roster.push(makePlayer('extra-' + i, '替补' + i, 'MF', 30, i))
    assignDefaultJerseyNumbers(s.roster)
    const outgoing = draft.candidates[0]
    const bag = { ...s.inventory }
    equip(s, outgoing.id, 'boots-R')
    equip(s, outgoing.id, 'shot-R')
    s.expedition.partyIds = [outgoing.id, ...s.roster.slice(0, 4).map(p => p.id)]
    const picks = draft.candidates.slice(4).map(p => p.id)
    const before = structuredClone(s)
    for (const invalid of [picks.slice(1), [...picks.slice(1), picks[1]], [...picks.slice(1), 'unknown']]) {
      expect(() => finalizeFreshmanDraft(s, invalid)).toThrow()
      expect(s).toStrictEqual(before)
    }
    finalizeFreshmanDraft(s, picks)
    expect(s.roster).toHaveLength(28)
    expect(s.roster.map(p => p.id)).toEqual(expect.arrayContaining(picks))
    expect(s.roster.some(p => draft.defaultEnrolledIds.includes(p.id))).toBe(false)
    expect(new Set(s.roster.map(p => p.jerseyNumber)).size).toBe(28)
    expect(s.inventory).toStrictEqual(bag)
    expect(outgoing.loadout).toBeUndefined()
    expect(s.expedition.partyIds).toBeNull()
    expect(s.pendingFreshmanDraft).toBeNull()
    expect(validateLineup(s).valid).toBe(true)
    expect(() => finalizeFreshmanDraft(s, picks)).toThrow()
  })

  it('超过上限拒绝整笔交换，正常混选保留未离队球员的装配和远征队', () => {
    const s = spring()
    const { candidates } = s.pendingFreshmanDraft!
    const keep = candidates[0]
    equip(s, keep.id, 'boots-R')
    const party = [keep.id, ...s.roster.slice(0, 4).map(p => p.id)]
    s.expedition.partyIds = party.slice()
    const picks = [keep.id, ...candidates.slice(5).map(p => p.id)]
    const over = structuredClone(s)
    for (let i = over.roster.length; i < 29; i++) over.roster.push(makePlayer('extra-' + i, '替补' + i, 'DF', 30, i))
    const before = structuredClone(over)
    expect(() => finalizeFreshmanDraft(over, picks)).toThrow(/28/)
    expect(over).toStrictEqual(before)
    finalizeFreshmanDraft(s, picks)
    expect(s.expedition.partyIds).toEqual(party)
    expect(s.roster.find(p => p.id === keep.id)!.loadout).toEqual(['boots-R'])
  })

  it('逐级验证经验阈值的前一分、临界值、加成倍率和满级继续积累', () => {
    const s = fresh()
    expect(getCoachProgress(s)).toStrictEqual({ level: 1, exp: 0 })
    expect([1, 2, 3, 4, 5].map(coachLevelScale)).toEqual([1, 1.12, 1.25, 1.4, 1.6])
    for (const [i, threshold] of [120, 280, 500, 800].entries()) {
      addCoachExp(s, threshold - getCoachProgress(s).exp - 1)
      expect(getCoachProgress(s)).toEqual({ level: i + 1, exp: threshold - 1 })
      expect(addCoachExp(s, 1)).toStrictEqual({ beforeLevel: i + 1, afterLevel: i + 2, exp: threshold, leveledUp: true })
    }
    expect(addCoachExp(s, 50)).toMatchObject({ afterLevel: 5, exp: 850, leveledUp: false })
  })

  it('缺省与显式 Lv.1 训练、周结、比赛完全相同，训练和练习赛经验只计给执教者', () => {
    const s = fresh()
    recruitCoach(s, 'lu_zhenyue')
    const preview = previewTrain(s, 'shooting')
    expect(preview.coachBonus).toBe(.15)
    const budget = weeklyBudget(s)
    const match = practice(s)
    addCoachExp(s, 0)
    expect(previewTrain(s, 'shooting')).toStrictEqual(preview)
    expect(weeklyBudget(s)).toStrictEqual(budget)
    expect(practice(s)).toStrictEqual(match)
    train(s, 'shooting', undefined, fixed)
    expect(getCoachProgress(s).exp).toBe(18)
    settleMatchResult(s, { matchId: match.matchId, homeGoals: 1, awayGoals: 0 }, fixed)
    expect(getCoachProgress(s).exp).toBe(58)
    expect(getCoachProgress(s, 'default_pe').exp).toBe(0)
    addCoachExp(s, 62)
    expect(previewTrain(s, 'shooting').coachBonus).toBeCloseTo(.15 * 1.12)
  })

  it('Lv.3 周士气额外 +2，Lv.5 关键回合成功率额外 +2 个百分点', () => {
    const s = fresh()
    s.reputation = 120
    recruitCoach(s, 'lin_jingming')
    expect(weeklyBudget(s).coachMorale).toBe(8)
    addCoachExp(s, 279)
    expect(weeklyBudget(s).coachMorale).toBe(9)
    addCoachExp(s, 1)
    expect(weeklyBudget(s).coachMorale).toBe(12)
    const before = s.roster[0].morale
    const campus = weeklyBudget(s).campus.morale
    advanceWeek(s, fixed)
    expect(s.roster[0].morale).toBe(before + campus + 12)
    addCoachExp(s, 519)
    const lv4 = practice(s)
    addCoachExp(s, 1)
    const lv5 = practice(s)
    expect([lv4.coachLevel, lv5.coachLevel]).toEqual([4, 5])
    const rate = previewKeyMoment(lv4)[0].estimatedRate
    expect(previewKeyMoment(lv5)[0].estimatedRate).toBeCloseTo(rate + .02)
    resolveKeyMoment(lv4, 0, () => rate + .01)
    resolveKeyMoment(lv5, 0, () => rate + .01)
    expect([lv4.homeGoals, lv5.homeGoals]).toEqual([0, 1])
  })
})

function completeGuide(s: GameState) {
  const steps = () => getOnboardingStatus(s).steps.map(step => step.done)
  expect(steps()).toEqual([false, false, false])
  train(s, 'shooting', undefined, fixed)
  expect(steps()).toEqual([true, false, false])
  bookPracticeForWeek(s, 1, 4, 'practice_1')
  expect(steps()).toEqual([true, true, false])
  expect(getOnboardingStatus(s).canClaimBonus).toBe(false)
  interactWithHeroine(s, s.selectedHeroineId)
  expect(getOnboardingStatus(s)).toMatchObject({ active: true, completedCount: 3, allDone: true, canClaimBonus: true })
}

describe('4 · 射门小游戏与新手引导', () => {
  it('0 AP 下 400 分 4 中，主罚双倍经验、队友加士气，同周不能重复结算', () => {
    const s = fresh()
    s.actionPoints = 0
    const [p, teammate, injured] = s.roster
    injured.injuryWeeks = 1
    const shooting = p.stats.shooting
    const points = s.trainingPoints
    expect(canPlayFreeKickMinigame(s)).toBe(true)
    expect(settleFreeKickMinigame(s, p.id, 400, 4)).toStrictEqual({
      tpGained: 21, teamExp: 26, shooterExp: 52, shootingBonus: 1, moraleBoostedAll: true,
    })
    expect(s).toMatchObject({ actionPoints: 0, trainingPoints: points + 21, lastMinigameWeek: 1 })
    expect(p).toMatchObject({ exp: 52, morale: 69, stats: { shooting: shooting + 1 } })
    expect(teammate).toMatchObject({ exp: 26, morale: 67 })
    expect(injured).toMatchObject({ exp: 0, morale: 67 })
    expect(canPlayFreeKickMinigame(s)).toBe(false)
    const before = structuredClone(s)
    expect(() => settleFreeKickMinigame(s, teammate.id, 500, 5)).toThrow()
    expect(s).toStrictEqual(before)
    advanceWeek(s, fixed)
    expect(canPlayFreeKickMinigame(s)).toBe(true)
    s.completed = true
    expect(canPlayFreeKickMinigame(s)).toBe(false)
  })

  it('分数和命中阈值独立，满级属性和士气不溢出，无效成绩不消耗机会', () => {
    const s = fresh()
    const [p, other] = s.roster
    const before = structuredClone(s)
    for (const [score, hits] of [[501, 5], [-1, 1], [10, 6], [10, 1.5]]) {
      expect(() => settleFreeKickMinigame(s, p.id, score, hits)).toThrow()
    }
    expect(s).toStrictEqual(before)
    const start = p.stats.shooting
    settleFreeKickMinigame(s, p.id, 399, 4)
    expect(p.stats.shooting).toBe(start)
    expect(other.morale).toBe(67)
    advanceWeek(s, fixed)
    p.stats.shooting = statCap(p)
    p.morale = 99
    const morale = other.morale
    expect(settleFreeKickMinigame(s, p.id, 400, 3)).toMatchObject({ shootingBonus: 0, moraleBoostedAll: false })
    expect(p.stats.shooting).toBe(statCap(p))
    expect(p.morale).toBe(100)
    expect(other.morale).toBe(morale)
  })

  it('三步引导完成后一次性领取，读档后再次领取不会增发', () => {
    const s = fresh()
    completeGuide(s)
    const { funds, trainingPoints } = s
    expect(claimOnboardingBonus(s)).toEqual({ funds: 1000, trainingPoints: 15 })
    expect(s).toMatchObject({ funds: funds + 1000, trainingPoints: trainingPoints + 15,
      onboardingBonusClaimed: true, onboardingDismissed: true })
    const restored = reload(s)
    expect(getOnboardingStatus(restored)).toMatchObject({ active: false, canClaimBonus: false })
    expect(() => claimOnboardingBonus(restored)).toThrow()
    expect(restored).toStrictEqual(s)
  })

  it('跳过不发奖，未跳过时第 2 周可完成互动步，第 3 周自动隐藏', () => {
    const s = fresh()
    const before = structuredClone(s)
    dismissOnboarding(s)
    expect(s).toStrictEqual({ ...before, onboardingDismissed: true })
    expect(getOnboardingStatus(reload(s)).active).toBe(false)
    advanceWeek(before, fixed)
    expect(getOnboardingStatus(before).steps[2].done).toBe(true)
    expect(getOnboardingStatus(before).active).toBe(true)
    advanceWeek(before, fixed)
    expect(getOnboardingStatus(before).active).toBe(false)
  })
})

describe('5 · 海报跨端保存与 v2.0 存档', () => {
  it('原生直存优先于分享和下载，只传 PNG 载荷并返回插件路径', async () => {
    const { canvas, link } = posterBrowser()
    const s = fresh(custom)
    const fileName = posterFileName(s, 'lineup')
    const path = 'Pictures/绿茵青春物语/' + fileName
    const savePng = vi.fn().mockResolvedValue({ saved: true, uri: 'content://media/1', path })
    const share = vi.fn()
    vi.stubGlobal('navigator', { canShare: () => true, share })
    vi.stubGlobal('Capacitor', { isNativePlatform: () => true, Plugins: { PosterSaver: { savePng } } })
    await expect(savePosterPng(s, 'lineup')).resolves.toStrictEqual({ method: 'native', fileName, path })
    expect(savePng).toHaveBeenCalledOnce()
    expect(savePng).toHaveBeenCalledWith({ base64: 'iVBORw==', fileName })
    expect(canvas.toBlob).not.toHaveBeenCalled()
    expect(share).not.toHaveBeenCalled()
    expect(link.click).not.toHaveBeenCalled()
  })

  it('原生拒绝后优先 Web Share，无分享能力时回退长按，桌面端跳过插件直接下载', async () => {
    const { canvas, link } = posterBrowser()
    const s = fresh()
    const fileName = posterFileName(s, 'graduation')
    const savePng = vi.fn().mockRejectedValue(new Error('UNSUPPORTED_ANDROID_VERSION'))
    const share = vi.fn()
    vi.stubGlobal('File', class extends Blob {
      constructor(parts: BlobPart[], readonly name: string, options: FilePropertyBag) { super(parts, options) }
    })
    vi.stubGlobal('navigator', { canShare: () => true, share })
    const Plugins = { PosterSaver: { savePng } }
    vi.stubGlobal('Capacitor', { isNativePlatform: () => true, Plugins })
    await expect(savePosterPng(s, 'graduation')).resolves.toEqual({ method: 'share', fileName })
    expect(share).toHaveBeenCalledOnce()
    expect(canvas.toBlob).toHaveBeenCalledOnce()
    vi.stubGlobal('navigator', { userAgent: 'Desktop' })
    await expect(savePosterPng(s, 'graduation')).resolves.toEqual({ method: 'longpress', fileName })
    savePng.mockResolvedValueOnce({ saved: false })
    await expect(savePosterPng(s, 'graduation')).resolves.toEqual({ method: 'longpress', fileName })
    expect(link.click).not.toHaveBeenCalled()
    expect(canvas.toBlob).toHaveBeenCalledOnce()
    vi.stubGlobal('Capacitor', { isNativePlatform: () => false, Plugins })
    await expect(savePosterPng(s, 'graduation')).resolves.toEqual({ method: 'download', fileName })
    expect(savePng).toHaveBeenCalledTimes(3)
    expect(link.click).toHaveBeenCalledOnce()
    expect(link.download).toBe(fileName)
  })

  it('旧档补齐形象、背号与状态，保持缺省周标记、教练与选秀字段的缺省语义', () => {
    const s = fresh()
    const legacy = structuredClone(s)
    delete legacy.clubIdentity
    for (const p of legacy.roster) {
      delete p.jerseyNumber
      delete p.form
    }
    expect(reload(legacy)).toStrictEqual(s)
  })

  it('自定义、名宿、背号传承、周标记、引导、教练、选秀及毕业信同时严格往返', () => {
    const s = fresh(custom)
    completeGuide(s)
    claimOnboardingBonus(s)
    cancelBookedPractice(s, 1, 4)
    spring(s)
    const alumnus = s.clubCulture!.alumniWall[0]
    const rookie = s.pendingFreshmanDraft!.candidates[0]
    setPlayerJerseyNumber(s, rookie.id, alumnus.jerseyNumber!)
    pepTalkPlayer(s, rookie.id)
    settleFreeKickMinigame(s, rookie.id, 420, 5)
    addCoachExp(s, 500)
    equip(s, rookie.id, 'boots-R')
    expect(s).toMatchObject({ clubIdentity: custom, lastPepTalkWeek: 53, lastMinigameWeek: 53,
      onboardingDismissed: true, onboardingBonusClaimed: true, pendingFreshmanDraft: { year: 2 } })
    expect(getCoachProgress(s).level).toBe(4)
    expect(rookie.inheritedFrom).toContain(alumnus.name)
    expect(s.youthAlbum!.some(m => m.category === 'farewell')).toBe(true)
    const restored = reload(s)
    expect(restored).toStrictEqual(s)
    expect(restored.pendingFreshmanDraft!.candidates[0]).toBe(restored.roster.find(p => p.id === rookie.id))
    expect(canPepTalk(restored)).toBe(false)
    expect(canPlayFreeKickMinigame(restored)).toBe(false)
    finalizeFreshmanDraft(restored, restored.pendingFreshmanDraft!.candidates.slice(4).map(p => p.id))
    expect(restored.pendingFreshmanDraft).toBeNull()
    expect(reload(restored)).toStrictEqual(restored)
  })
})
