import { describe, expect, it } from 'vitest'
import { generateRivalSquad, rivals } from '../src/data/rivals'
import { recruitCoach, selectCoach } from '../src/engine/managementEngine'
import {
  activateSpiritBurst, createMatch, effectiveLineup, resolveKeyMoment, setMentality,
  settleMatchResult, simulateMatch, substitute, tickMatch,
  activateCoachHalftimeTactic, applyHalftimeSupply, computeMatchMvp, maxSubstitutions,
  previewKeyMoment, resumeFromHalftime, setMatchFormation,
} from '../src/engine/matchEngine'
import type { MatchState } from '../src/engine/matchEngine'
import { createInitialGameState } from '../src/engine/protagonist'
import {
  advanceWeek, dismissRecruitOffer, recruitPlayerFromOffer, schedulePracticeMatch,
} from '../src/engine/seasonEngine'
import type { GameState, Stat } from '../src/engine/types'

const rival = rivals.find(r => r.tier === 'practice')!
const highRoll = () => 0.999

function practice() {
  const state = createInitialGameState('normal', '实验高中', '华堂堂', 'FW')
  schedulePracticeMatch(state, rival.id)
  return state
}

function playTo(match: MatchState, minute: number) {
  while (match.minute < minute) {
    if (match.halftimePaused || match.finished) throw new Error('无法推进到指定分钟')
    tickMatch(match, highRoll)
    if (match.keyMoment) resolveKeyMoment(match, 0, highRoll)
  }
}

describe('临场指挥', () => {
  it('领袖光环精确覆盖首发和替补，离场后还原', () => {
    const match = createMatch(practice())
    const raw = generateRivalSquad(rival.id)
    expect(raw.length).toBeGreaterThan(11)
    expect(match.away).toHaveLength(raw.length)
    expect(match.events[0].type).toBe('true_leader')
    match.away.forEach((p, i) => {
      for (const key of Object.keys(p.stats) as Stat[]) {
        expect(p.stats[key]).toBe(Math.round(raw[i].stats[key] * 0.9))
      }
    })
    const leader = match.home.find(p => p.isProtagonist)!
    substitute(match, leader.id, match.benchIds[0])
    expect(match.away).toEqual(raw)
    expect(() => substitute(match, match.lineupIds[0], leader.id)).toThrow()
  })

  it('固定随机种子模拟 200 场，进球场次达到 96%，预演不修改存档', () => {
    const state = practice()
    const original = JSON.stringify(state)
    const captain = state.roster.find(p => p.isProtagonist)!
    let seed = 217
    const random = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      return seed / 2 ** 32
    }
    let scored = 0
    for (let i = 0; i < 200; i++) {
      const match = simulateMatch(state, random)
      expect(match.minutes[captain.id]).toBe(90)
      const goals = match.events.filter(e => e.playerId === captain.id && (e.type === 'goal_machine' || e.type === 'goal'))
      if (goals.length) scored++
      const special = goals.filter(e => e.type === 'goal_machine')
      expect(special.length).toBeLessThanOrEqual(1)
      if (special.length) expect(special[0].minute).toBeGreaterThan(75)
    }
    expect(scored).toBeGreaterThanOrEqual(192)
    expect(JSON.stringify(state)).toBe(original)
  })

  it.each([[75, 0.989, 1], [75, 0.99, 0], [76, 0, 0]])(
    '第 %i 分钟换上，判定值 %f 时触发 %i 次专属进球',
    (minute, roll, count) => {
      const state = practice()
      const captain = state.roster.find(p => p.isProtagonist)!
      const slot = state.lineupIds.indexOf(captain.id)
      const replacement = state.benchIds[0]
      state.lineupIds[slot] = replacement
      state.benchIds[0] = captain.id
      const match = createMatch(state, highRoll)
      playTo(match, minute)
      substitute(match, replacement, captain.id)
      playTo(match, 89)
      tickMatch(match, () => roll)
      expect(match.minutes[captain.id]).toBe(90 - minute)
      expect(match.events.filter(e => e.type === 'goal_machine')).toHaveLength(count)
    },
  )

  it('满足出场时长后提前离场，失败判定不可反复重抽', () => {
    const match = createMatch(practice(), () => 0)
    playTo(match, 15)
    const captain = match.home.find(p => p.isProtagonist)!
    substitute(match, captain.id, match.benchIds[0])
    playTo(match, 76)
    expect(match.checkedIds).toContain(captain.id)
    while (!match.finished) {
      tickMatch(match, () => 0)
      if (match.keyMoment) resolveKeyMoment(match, 1, () => 0)
    }
    expect(match.events.some(e => e.type === 'goal_machine')).toBe(false)
  })

  it.each([0, 0.5, 0.999])('关键回合暂停直到有效三选一，随机数 %f', value => {
    const match = createMatch(practice(), () => value)
    let pauses = 0
    while (!match.finished) {
      tickMatch(match)
      if (!match.keyMoment) continue
      const minute = match.minute
      expect(match.keyMoment.choices).toHaveLength(3)
      tickMatch(match)
      expect(match.minute).toBe(minute)
      expect(() => resolveKeyMoment(match, -1)).toThrow()
      resolveKeyMoment(match, pauses++ % 3, () => 0)
      expect(() => resolveKeyMoment(match, 0)).toThrow()
    }
    expect(pauses).toBe(2 + Math.floor(value * 3))
    expect(match.minute).toBe(90)
    expect(() => setMentality(match, 'defend')).toThrow()
  })

  it('燃魂充能和 15 分钟时限，换人不超过三次', () => {
    const state = practice()
    for (let i = 0; i < 4; i++) {
      const id = 'extra' + i
      state.roster.push({ ...state.roster.find(p => !p.isProtagonist)!, id })
      state.benchIds.push(id)
    }
    const match = createMatch(state, () => 0)
    setMentality(match, 'attack')
    expect(match.mentality).toBe('attack')
    expect(() => activateSpiritBurst(match)).toThrow()
    expect(match.maxSubstitutions).toBe(3)
    for (let i = 0; i < maxSubstitutions; i++) substitute(match, match.lineupIds[i], match.benchIds[0])
    expect(() => substitute(match, match.lineupIds[3], match.benchIds[0])).toThrow()
    while (match.spirit < 100 && !match.finished) {
      tickMatch(match, () => 0)
      if (match.keyMoment) resolveKeyMoment(match, 1)
    }
    const before = effectiveLineup(match)[0]
    const start = match.minute
    activateSpiritBurst(match)
    expect(match.spirit).toBe(0)
    expect(effectiveLineup(match)[0].stats.speed).toBe(Math.round(before.stats.speed * 1.15))
    playTo(match, start + 15)
    expect(match.burstUntil).toBe(match.minute)
    tickMatch(match, () => 0)
    expect(match.spirit).toBeGreaterThan(0)
  })
})

function halftime(coachId: string) {
  const s = practice()
  s.reputation = 260
  recruitCoach(s, coachId)
  const m = createMatch(s, highRoll, { enableHalftimePause: true })
  playTo(m, 45)
  return { s, m }
}

describe('中场指挥', () => {
  it('45 分钟先处理关键回合，暂停不继续计时，跨半场共享三次换人', () => {
    const s = practice()
    s.roster.push({ ...s.roster[1], id: 'extra' })
    s.benchIds.push('extra')
    const m = createMatch(s, highRoll, true)
    m.momentSchedule = { 45: 'corner' }
    expect(() => setMatchFormation(m, '4-3-3')).toThrow()
    playTo(m, 20)
    substitute(m, m.lineupIds[1], m.benchIds[0])
    playTo(m, 44)
    tickMatch(m, highRoll)
    expect(m.keyMoment?.kind).toBe('corner')
    expect(m.halftimePaused).toBe(false)
    resolveKeyMoment(m, 0, highRoll)
    expect(m.halftimePaused).toBe(true)
    const frozen = structuredClone(m)
    tickMatch(m, highRoll)
    expect(m).toEqual(frozen)
    expect(() => activateCoachHalftimeTactic(m)).toThrow()
    substitute(m, m.lineupIds[2], m.benchIds[0])
    const ids = new Set(m.lineupIds)
    setMatchFormation(m, '4-3-3')
    setMentality(m, 'defend')
    expect(m.formation).toBe('4-3-3')
    expect(new Set(m.lineupIds)).toEqual(ids)
    expect(effectiveLineup(m).filter(p => p.position === 'FW')).toHaveLength(3)
    resumeFromHalftime(m)
    expect(() => resumeFromHalftime(m)).toThrow()
    tickMatch(m, highRoll)
    expect(m).toMatchObject({ minute: 46, halftimeDone: true, halftimePaused: false })
    substitute(m, m.lineupIds[3], m.benchIds[0])
    expect(m.subbedInIds).toHaveLength(3)
    expect(m.benchIds).toHaveLength(1)
    expect(() => substitute(m, m.lineupIds[4], m.benchIds[0])).toThrow()
    playTo(m, 90)
    expect(m.finished).toBe(true)
  })

  it('食物、水和士气饮品即时生效，库存不足、禁用品、重复与超额均不扣库存', () => {
    const { s, m } = halftime('zhou_tiejun')
    s.consumables = { noodles: 2, electrolyte: 1, tea: 1, milk: 1, feast_sr: 1, fire: 1, endurance: 1, rice: 1 }
    const [a, b, c, d] = m.lineupIds
    m.fatigue[a] = m.fatigue[b] = 30
    selectCoach(s, 'default_pe') // A live match retains the coach from kick-off.
    const inventory = { ...s.consumables }
    for (const id of ['recovery', 'milk', 'feast_sr', 'fire', 'endurance', 'rice', 'unknown']) {
      expect(() => applyHalftimeSupply(s, m, id, a)).toThrow()
    }
    expect(s.consumables).toEqual(inventory)
    expect(m.halftimeUsedSupplies).toBe(0)
    applyHalftimeSupply(s, m, 'noodles', a)
    expect(m.fatigue[a]).toBe(15)
    expect(() => applyHalftimeSupply(s, m, 'tea', a)).toThrow()
    applyHalftimeSupply(s, m, 'electrolyte', b)
    expect(m.fatigue[b]).toBe(10)
    applyHalftimeSupply(s, m, 'tea', c)
    expect(m.home.find(p => p.id === c)?.morale).toBe(90)
    expect(s.roster.find(p => p.id === c)?.morale).toBe(65)
    expect(m.halftimeSuppliedIds).toEqual([a, b, c])
    expect(m.halftimeUsedSupplies).toBe(3)
    expect(() => applyHalftimeSupply(s, m, 'noodles', d)).toThrow()
    expect(s.consumables).toMatchObject({ noodles: 1, electrolyte: 0, tea: 0 })
  })

  it('恢复饮料不会降低到负疲劳，恢复已满和恢复比赛后均不可重复使用', () => {
    const { s, m } = halftime('lu_zhenyue')
    const [a, b] = m.lineupIds
    s.consumables.recovery = 2
    expect(() => applyHalftimeSupply(s, m, 'recovery', m.benchIds[0])).toThrow()
    applyHalftimeSupply(s, m, 'recovery', a)
    expect(m.fatigue[a]).toBe(0)
    resumeFromHalftime(m)
    expect(() => applyHalftimeSupply(s, m, 'recovery', b)).toThrow()
    expect(s.consumables.recovery).toBe(1)
  })

  it('奇兵覆盖发动前和发动后换上的替补，运动能力和士气即时提升', () => {
    const { m } = halftime('xu_zhixing')
    const [a, b] = m.benchIds
    substitute(m, m.lineupIds[1], a)
    const before = effectiveLineup(m)[1].stats.speed
    activateCoachHalftimeTactic(m)
    expect(() => activateCoachHalftimeTactic(m)).toThrow()
    expect(effectiveLineup(m)[1].stats.speed).toBeGreaterThan(before)
    resumeFromHalftime(m)
    substitute(m, m.lineupIds[2], b)
    expect(effectiveLineup(m).slice(1, 3).map(p => p.morale)).toEqual([100, 100])
  })

  it('热血动员只作用到 65 分钟，落后时增强', () => {
    const { m } = halftime('lin_jingming')
    m.homeGoals = m.awayGoals
    const speed = () => effectiveLineup(m).find(p => p.isProtagonist)!.stats.speed
    const base = speed()
    activateCoachHalftimeTactic(m)
    expect(m.coachTacticUntil).toBe(65)
    expect(speed()).toBe(Math.round(base * 1.1))
    m.awayGoals++
    resumeFromHalftime(m)
    playTo(m, 65)
    expect(speed()).toBe(Math.round(base * 1.14))
    tickMatch(m, highRoll)
    expect(speed()).toBe(base)
  })

  it('铁肺续航在被动减耗基础上继续减缓疲劳', () => {
    const { m } = halftime('zhou_tiejun')
    const id = m.lineupIds[0]
    const interval = 3 + Math.floor(effectiveLineup(m)[0].stats.stamina / 30)
    expect(m.fatigue[id]).toBeCloseTo(Math.floor(45 / interval) * .88)
    const without = structuredClone(m)
    activateCoachHalftimeTactic(m)
    for (const match of [m, without]) {
      resumeFromHalftime(match)
      playTo(match, 90)
    }
    expect(m.fatigue[id]).toBeLessThan(without.fatigue[id])
  })

  it('传控提速提高传控及燃魂充能，铜墙铁壁强化防线', () => {
    const { m } = halftime('shen_qinghe')
    const passing = effectiveLineup(m)[0].stats.passing
    activateCoachHalftimeTactic(m)
    expect(effectiveLineup(m)[0].stats.passing).toBeGreaterThan(passing)
    resumeFromHalftime(m)
    tickMatch(m, () => 0)
    expect(m.spirit).toBeCloseTo(3 * 1.05 * 1.2)

    const { m: defense } = halftime('han_zhenshan')
    const gk = () => effectiveLineup(defense)[0].stats.gk
    const base = gk()
    setMentality(defense, 'defend')
    expect(gk()).toBeGreaterThan(base)
    const counter = gk()
    activateCoachHalftimeTactic(defense)
    expect(gk()).toBeGreaterThan(counter)
  })

  it('全线压上只在发动后增加射门成功率', () => {
    const { m } = halftime('lu_zhenyue')
    const unchanged = structuredClone(m)
    activateCoachHalftimeTactic(m)
    for (const match of [m, unchanged]) {
      match.momentSchedule = { 46: 'free_kick' }
      resumeFromHalftime(match)
      tickMatch(match, () => 0)
    }
    const base = previewKeyMoment(unchanged)[0].estimatedRate
    expect(previewKeyMoment(m)[0].estimatedRate).toBeCloseTo(Math.min(.97, base + .08))
  })

  it('名帅正式赛加成与白若溪战术共存，练习赛无此增益', () => {
    const s = createInitialGameState('normal', '实验高中', '队长', 'MF')
    s.reputation = 260
    recruitCoach(s, 'gao_yuanzhi')
    const training = structuredClone(s)
    schedulePracticeMatch(training, rival.id)
    const practiceMatch = createMatch(training, highRoll)
    s.week = 5
    advanceWeek(s, () => 0.5)
    const official = createMatch(s, highRoll)
    selectCoach(s, 'default_pe')
    const normal = createMatch(s, highRoll)
    expect(official.tacticsBonus).toBeCloseTo(.04)
    expect(practiceMatch.tacticsBonus).toBe(0)
    const speed = (match: MatchState) => effectiveLineup(match)[0].stats.speed
    expect(speed(official)).toBe(Math.round(speed(normal) * 1.1))
    expect(speed(practiceMatch)).toBe(speed(normal))
  })

  it('冠军决断即时增加燃魂且不超过上限', () => {
    const { m } = halftime('gao_yuanzhi')
    const capped = structuredClone(m)
    capped.spirit = 90
    activateCoachHalftimeTactic(capped)
    expect(capped.spirit).toBe(100)
    m.spirit = 40
    activateCoachHalftimeTactic(m)
    expect(m.spirit).toBe(65)
    expect(m.coachTacticUntil).toBe(90)
  })

  it('范德林允许无损变阵，并叠加下半场传控和射门', () => {
    const { m } = halftime('van_der_lin')
    // Isolate the coach effect from the captain's own all-position mastery.
    for (const p of m.home) p.allPositionMastery = false
    setMatchFormation(m, '5-3-2')
    const [id] = m.formationReliefIds
    expect(id).toBeDefined()
    const before = effectiveLineup(m).find(p => p.id === id)!
    expect(before.stats.speed).toBe(Math.round(m.home.find(p => p.id === id)!.stats.speed * 1.03))
    expect(before.stats.stamina).toBe(m.home.find(p => p.id === id)!.stats.stamina)
    activateCoachHalftimeTactic(m)
    const after = effectiveLineup(m).find(p => p.id === id)!
    expect(after.stats.passing).toBeGreaterThan(before.stats.passing)
    expect(after.stats.shooting).toBeGreaterThan(before.stats.shooting)
  })
})

function expectConsistentStats(m: MatchState) {
  const stats = m.stats
  expect(stats.homePossessionTicks + stats.awayPossessionTicks).toBe(m.minute)
  expect(stats.homeShotsOnTarget).toBe(m.homeGoals + stats.awaySaves)
  expect(stats.awayShotsOnTarget).toBe(m.awayGoals + stats.homeSaves)
  expect(stats.homeShots).toBeGreaterThanOrEqual(stats.homeShotsOnTarget)
  expect(stats.awayShots).toBeGreaterThanOrEqual(stats.awayShotsOnTarget)
  expect(stats.keyMomentSuccesses).toBeLessThanOrEqual(stats.keyMoments)
  expect(Object.values(stats).every(x => Number.isInteger(x) && x >= 0)).toBe(true)
}

describe('技术统计、关键回合与 MVP', () => {
  it('默认循环及逐分钟统计覆盖普通进球、抢断、扑救和隐藏进球', () => {
    const s = practice()
    for (const roll of [0, .4, .8, .999]) {
      const simulated = simulateMatch(s, () => roll)
      expect(simulated.minute).toBe(90)
      expectConsistentStats(simulated)
    }
    const m = createMatch(s, highRoll)
    m.momentSchedule = {}
    const rolls = [.999, 0, 0, .999, .999, .999, 0, 0, .45]
    for (let i = 0; i < 3; i++) tickMatch(m, () => rolls.shift()!)
    expect(m.stats).toMatchObject({ homeTackles: 1, awayTackles: 1, homeSaves: 1 })
    playTo(m, 89)
    tickMatch(m, () => 0)
    expect(m.events.some(e => e.type === 'goal_machine')).toBe(true)
    expectConsistentStats(m)
  })

  it('90 分钟角球未进后，点球决胜也有对应射门与射正', () => {
    const m = createMatch(practice(), highRoll)
    m.tier = 'city_cup'
    m.momentSchedule = { 90: 'corner' }
    playTo(m, 90)
    expect(m.events.at(-1)?.type).toBe('shootout')
    expect(m.awayGoals).toBe(1)
    expectConsistentStats(m)
  })

  it.each(['one_on_one', 'free_kick', 'penalty', 'keeper_save', 'corner'] as const)(
    '%s 三种选项预览只读，判定严格使用显示概率且体力代价一致', kind => {
      const m = createMatch(practice(), highRoll)
      expect(previewKeyMoment(m)).toEqual([])
      m.momentSchedule = { 1: kind }
      tickMatch(m, highRoll)
      const before = structuredClone(m)
      const previews = previewKeyMoment(m)
      expect(m).toEqual(before)
      expect(previews.map(p => p.label)).toEqual(m.keyMoment!.choices)
      const id = m.keyMoment!.playerId
      previews.forEach(({ estimatedRate, fatigueCost }, choice) => {
        expect(estimatedRate).toBeGreaterThan(0)
        expect(estimatedRate).toBeLessThan(1)
        expect(fatigueCost).toBe(choice === 2 ? 8 : 0)
        for (const succeeds of [true, false]) {
          const copy = structuredClone(m)
          resolveKeyMoment(copy, choice, () => estimatedRate - (succeeds ? 1e-8 : 0))
          expect(copy.stats.keyMomentSuccesses).toBe(Number(succeeds))
          expect(copy.fatigue[id]).toBe(m.fatigue[id] + fatigueCost)
          if (kind === 'keeper_save') expect(copy.awayGoals).toBe(Number(!succeeds))
          else expect(copy.homeGoals).toBe(Number(succeeds))
          expectConsistentStats(copy)
        }
      })
    })

  it('门将完成关键扑救后即使被换下仍能获评 MVP，结算只含实际出场者', () => {
    const s = practice()
    const keeper = s.roster.find(p => p.id === s.lineupIds[0])!
    keeper.exp = 59
    const m = createMatch(s, highRoll)
    m.momentSchedule = { 1: 'keeper_save' }
    tickMatch(m, highRoll)
    resolveKeyMoment(m, 0, () => 0)
    const [incoming, unused] = m.benchIds
    substitute(m, keeper.id, incoming)
    playTo(m, 90)
    const snapshot = structuredClone(m)
    expect(computeMatchMvp(m)).toMatchObject({ playerId: keeper.id, goals: 0, saves: 1 })
    expect(m).toEqual(snapshot)
    const result = settleMatchResult(s, m, highRoll)
    expect(result.playerGrowth).toHaveLength(12)
    expect(result.playerGrowth.map(p => p.playerId)).toContain(incoming)
    expect(result.playerGrowth.map(p => p.playerId)).not.toContain(unused)
    expect(result.playerGrowth.find(p => p.playerId === keeper.id)).toMatchObject({
      expBefore: 59, expAfter: 14, levelBefore: 1, levelAfter: 2,
      growthPointsGained: keeper.growthPoints, fatigueAfter: keeper.fatigue,
    })
  })
})

function win(state: GameState) {
  const result = { matchId: state.pendingMatch!.id, homeGoals: 2, awayGoals: 0 }
  settleMatchResult(state, result, () => 0.2)
  return result
}

describe('结算与挖人', () => {
  it('实况结果可直接结算，未上场替补不增加比赛疲劳', () => {
    const state = practice()
    const match = simulateMatch(state, () => 0)
    const starter = state.roster.find(p => state.lineupIds.includes(p.id))!
    const substitutePlayer = state.roster.find(p => state.benchIds.includes(p.id))!
    const beforeStarter = starter.fatigue
    const beforeBench = substitutePlayer.fatigue
    expect(match.finished).toBe(true)
    expect(match.homeGoals).toBeGreaterThan(match.awayGoals)
    settleMatchResult(state, match, () => 0.1)
    expect(state.pendingMatch).toBeNull()
    expect(state.pendingRecruit).toBeNull()
    expect(starter.fatigue).toBeGreaterThan(beforeStarter)
    expect(substitutePlayer.fatigue).toBe(beforeBench)
  })

  it.each([0, 1])('联赛平局或失利不产生候选，客队进球 %i', awayGoals => {
    const state = createInitialGameState('normal', '实验高中', '队长', 'MF')
    for (let i = 0; i < 5; i++) advanceWeek(state)
    settleMatchResult(state, { matchId: state.pendingMatch!.id, homeGoals: 0, awayGoals })
    expect(state.pendingRecruit).toBeNull()
  })

  it('练习赛赢球发放四类奖励，拒绝重复结算和同周重约', () => {
    const state = practice()
    const { funds, trainingPoints } = state
    const items = () => Object.values(state.consumables).reduce((sum, n) => sum + n, 0)
    const before = items()
    const result = win(state)
    expect(state.funds).toBeGreaterThan(funds)
    expect(state.trainingPoints).toBeGreaterThan(trainingPoints)
    expect(items()).toBeGreaterThan(before)
    expect(state.roster.some(p => p.exp > 0 || p.level > 1)).toBe(true)
    expect(state.pendingRecruit).toBeNull()
    expect(() => settleMatchResult(state, result)).toThrow()
    expect(() => schedulePracticeMatch(state, rival.id)).toThrow()
  })

  it('四项正式赛事获胜均有三名不同候选，一份邀请只可招募一次', () => {
    const state = createInitialGameState('normal', '实验高中', '队长', 'MF')
    const tiers = new Set<string>()
    for (let i = 0; i < 104 && tiers.size < 4; i++) {
      state.roster.forEach(p => { p.academics = 90 })
      if (state.pendingMatch) {
        const { tier } = state.pendingMatch
        win(state)
        const candidates = state.pendingRecruit!.candidates
        expect(candidates).toHaveLength(3)
        expect(new Set(candidates.map(p => p.id)).size).toBe(3)
        if (!tiers.has(tier)) {
          const id = candidates[0].id
          const size = state.roster.length
          recruitPlayerFromOffer(state, id)
          expect(state.roster).toHaveLength(size + 1)
          expect(state.pendingRecruit).toBeNull()
          expect(() => recruitPlayerFromOffer(state, id)).toThrow()
        } else dismissRecruitOffer(state)
        tiers.add(tier)
      }
      advanceWeek(state)
    }
    expect([...tiers]).toEqual(['school_league', 'city_cup', 'national_cup', 'world_cup'])
  })

  it('满员不自动踢人，保护队长并允许指定替换', () => {
    const state = createInitialGameState('normal', '实验高中', '队长', 'DF')
    for (let i = 0; i < 5; i++) advanceWeek(state)
    win(state)
    const extra = state.roster.find(p => !p.isProtagonist)!
    while (state.roster.length < 28) state.roster.push({ ...extra, id: 'extra' + state.roster.length })
    const id = state.pendingRecruit!.candidates[0].id
    expect(() => recruitPlayerFromOffer(state, id)).toThrow()
    expect(() => recruitPlayerFromOffer(state, id, state.roster.find(p => p.isProtagonist)!.id)).toThrow()
    recruitPlayerFromOffer(state, id, 'extra27')
    expect(state.roster).toHaveLength(28)
    expect(state.roster.some(p => p.id === 'extra27')).toBe(false)
    expect(state.roster.some(p => p.id === id)).toBe(true)
  })
})
