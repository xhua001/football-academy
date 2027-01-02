import { weeklyAP } from '../data/calendar'
import { careerWeekOf } from './campusEventsEngine'
import { gainExp, statCap } from './progressionEngine'
import { available } from './protagonist'
import type { GameState } from './types'

export function canPlayFreeKickMinigame(s: GameState): boolean {
  return !s.completed && s.lastMinigameWeek !== careerWeekOf(s.year, s.week)
}

export function settleFreeKickMinigame(s: GameState, shooterId: string, score: number, hits: number) {
  if (!canPlayFreeKickMinigame(s)) throw new Error('当前无法进行射门加练')
  const shooter = s.roster.find(p => p.id === shooterId)
  if (!shooter) throw new Error('主罚球员不在队内')
  if (!Number.isInteger(score) || score < 0 || score > 500 ||
      !Number.isInteger(hits) || hits < 0 || hits > 5) throw new Error('无效的射门成绩')

  const tpGained = 8 + Math.round(score / 30)
  const teamExp = 10 + Math.round(score / 25)
  const shooterExp = available(shooter) ? teamExp * 2 : 0
  const moraleBoostedAll = hits >= 4
  s.trainingPoints += tpGained
  for (const p of s.roster) {
    if (available(p)) gainExp(p, p.id === shooterId ? shooterExp : teamExp)
    if (p.id === shooterId) p.morale = Math.min(100, p.morale + 4)
    else if (moraleBoostedAll) p.morale = Math.min(100, p.morale + 2)
  }
  const before = shooter.stats.shooting
  if (score >= 400) shooter.stats.shooting = Math.min(statCap(shooter), before + 1)
  const shootingBonus = shooter.stats.shooting > before ? 1 : 0
  s.lastMinigameWeek = careerWeekOf(s.year, s.week)
  return { tpGained, teamExp, shooterExp, shootingBonus, moraleBoostedAll }
}

export function getOnboardingStatus(s: GameState) {
  const active = s.year === 1 && s.week <= 2 && !s.completed && !s.onboardingDismissed
  const steps = [
    {
      id: 'train', label: '去训练中心完成首次训练', target: 'train',
      done: s.actionPoints < weeklyAP || s.trainingPoints !== 30,
    },
    {
      id: 'tactics', label: '去布阵或赛程了解首发与赛历', target: s.pendingMatch ? 'lineup' : 'schedule',
      done: s.pendingMatch !== null || s.scheduledPractices.length > 0 || s.formation !== '4-4-2' || s.playedThisWeek,
    },
    {
      id: 'bond', label: '与部室伙伴互动一次或推进至第 2 周', target: 'invite',
      done: s.week >= 2 || Object.values(s.heroines).some(h => h.affection > 0),
    },
  ] as const
  const completedCount = steps.filter(step => step.done).length
  const allDone = completedCount === steps.length
  return { active, steps, completedCount, allDone, canClaimBonus: active && allDone && !s.onboardingBonusClaimed }
}

export function dismissOnboarding(s: GameState) {
  s.onboardingDismissed = true
}

export function claimOnboardingBonus(s: GameState) {
  if (s.completed || s.onboardingBonusClaimed) throw new Error('无法领取新人鼓励礼包')
  const reward = { funds: 1000, trainingPoints: 15 }
  s.funds += reward.funds
  s.trainingPoints += reward.trainingPoints
  s.onboardingBonusClaimed = true
  dismissOnboarding(s)
  return reward
}

export function hydrateMinigameAndGuide(
  s: GameState, rawLastMinigameWeek: unknown, rawDismissed: unknown, rawClaimed: unknown,
) {
  if (typeof rawLastMinigameWeek === 'number' && Number.isInteger(rawLastMinigameWeek) &&
      rawLastMinigameWeek >= 1 && rawLastMinigameWeek <= careerWeekOf(s.year, s.week)) {
    s.lastMinigameWeek = rawLastMinigameWeek
  } else delete s.lastMinigameWeek
  if (typeof rawDismissed === 'boolean') s.onboardingDismissed = rawDismissed
  else delete s.onboardingDismissed
  if (typeof rawClaimed === 'boolean') s.onboardingBonusClaimed = rawClaimed
  else delete s.onboardingBonusClaimed
}
