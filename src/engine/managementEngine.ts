import { activities, sponsors } from '../data/sponsors'
import { calendar } from '../data/calendar'
import { defaultCoach, findCoach, type CoachDefinition } from '../data/coaches'
import { homeId } from './tournaments'
import { facilityDefinition, getCampusBonuses } from './campusEngine'
import { gainAffection, passiveBonuses } from './heroineEngine'
import { weeklyFanIncome } from './clubCultureEngine'
import { coachWeeklyMorale, getCoachProgress } from './draftAndCoachEngine'
import type { GameState } from './types'

export function coachTerms(state: GameState, coach: CoachDefinition) {
  if (!state.activePerks?.includes('coach_discount')) return coach
  return { ...coach, signingFee: Math.round(coach.signingFee * 0.75), monthlySalary: Math.round(coach.monthlySalary * 0.75) }
}

export function getActiveCoach(state: GameState) {
  return coachTerms(state, findCoach(state.activeCoachId) ?? defaultCoach)
}

export function reachedNationalSemifinal(state: GameState) {
  return !!state.nationalSemifinal || !!state.cupBrackets.national_cup?.rounds.some(
    teams => teams.length === 4 && teams.includes(homeId))
}

export function canRecruitCoach(state: GameState, coachId: string): boolean {
  const coach = findCoach(coachId)
  if (!coach || state.completed || state.hiredCoachIds.includes(coachId) ||
      state.actionPoints < 1 || state.funds < coachTerms(state, coach).signingFee) return false
  return state.reputation >= coach.requiredReputation ||
    (!!coach.unlockTrophy && state.trophies.includes(coach.unlockTrophy)) ||
    (coach.unlockTrophy === 'national_cup' && reachedNationalSemifinal(state))
}

export function recruitCoach(state: GameState, coachId: string) {
  const coach = findCoach(coachId)
  if (!coach || !canRecruitCoach(state, coachId)) throw new Error('教练未解锁、已签约或资源不足')
  const terms = coachTerms(state, coach)
  state.actionPoints--
  state.funds -= terms.signingFee
  state.hiredCoachIds.push(coachId)
  state.activeCoachId = coachId
  return terms
}

export function selectCoach(state: GameState, coachId: string) {
  if (state.completed || !findCoach(coachId) || !state.hiredCoachIds.includes(coachId)) throw new Error('无法任命该教练')
  state.activeCoachId = coachId
}

export function sponsorSlots(state: GameState) {
  return state.reputation >= 120 ? 4 : state.reputation >= 40 ? 3 : 2
}

function requireAction(state: GameState, cost = 0) {
  if (state.completed || state.actionPoints < 1 || state.funds < cost) throw new Error('行动点或经费不足')
}

export function signSponsor(state: GameState, sponsorId: string) {
  requireAction(state)
  const sponsor = sponsors.find(s => s.id === sponsorId)
  if (!sponsor || sponsor.reputation > state.reputation) throw new Error('赞助商尚未开放')
  if (state.sponsors.some(s => s.sponsorId === sponsorId)) throw new Error('已签约')
  if (state.sponsors.length >= sponsorSlots(state)) throw new Error('赞助名额已满')
  state.actionPoints--
  state.sponsors.push({ sponsorId, satisfaction: 1 })
}

function contractFor(state: GameState, id: string) {
  const contract = state.sponsors.find(s => s.sponsorId === id)
  if (!contract || state.completed) throw new Error('合同不可用')
  return contract
}

export function cancelSponsor(state: GameState, id: string) {
  const contract = contractFor(state, id)
  state.sponsors.splice(state.sponsors.indexOf(contract), 1)
}

export function adjustSatisfaction(state: GameState, id: string, change: number) {
  const contract = contractFor(state, id)
  if (!Number.isInteger(change)) throw new Error('无效满意度')
  contract.satisfaction = Math.max(1, Math.min(3, contract.satisfaction + change))
}

export function renewSponsor(state: GameState, id: string) {
  if (state.week !== 25 && state.week !== 26) throw new Error('仅限春季续约')
  requireAction(state)
  if (contractFor(state, id).satisfaction >= 3) throw new Error('已达到最高满意度')
  adjustSatisfaction(state, id, 1)
  state.actionPoints--
}

export function previewActivity(state: GameState, event: typeof activities[number]) {
  const interview = event.id === 'interview' && passiveBonuses(state).interview
  const reputation = Math.round(event.reputation * (interview ? 3 : 1) * (1 + getCampusBonuses(state).reputation))
  const average = (key: 'morale' | 'academics') =>
    state.roster.reduce((sum, p) => sum + Math.min(100 - p[key], event[key]), 0) / Math.max(1, state.roster.length)
  return { interview, reputation, morale: average('morale'), academics: average('academics'),
    affection: Math.min(100 - state.heroines[event.heroine].affection, event.affection),
    satisfaction: (event.id === 'festival' || interview) && state.sponsors.some(c => c.satisfaction < 3) }
}

export function runActivity(state: GameState, id: string) {
  const event = activities.find(a => a.id === id)
  if (!event) throw new Error('未知活动')
  requireAction(state, event.cost)
  const { reputation, satisfaction } = previewActivity(state, event)
  state.actionPoints--
  state.funds -= event.cost
  state.reputation += reputation
  for (const p of state.roster) {
    p.morale = Math.min(100, p.morale + event.morale)
    p.academics = Math.min(100, p.academics + event.academics)
  }
  gainAffection(state, event.heroine, event.affection)
  if (satisfaction) {
    for (const s of state.sponsors) adjustSatisfaction(state, s.sponsorId, 1)
  }
}

export function sponsorPayout(sponsor: typeof sponsors[number], level: number) {
  const factor = 1 + (level - 1) * .25
  return { funds: Math.round(sponsor.funds * factor), points: Math.round(sponsor.points * factor) }
}

function discountedUpkeep(state: GameState, baseUpkeep: number, level: number) {
  const perkRate = state.activePerks?.includes('upkeep_cut') ? 0.8 : 1
  return baseUpkeep * level * (1 - passiveBonuses(state).discount) * perkRate
}

export function facilityBaseUpkeep(state: GameState, baseUpkeep: number, level: number): number {
  return Math.round(discountedUpkeep(state, baseUpkeep, level))
}

export function facilityWeeklyUpkeep(state: GameState, baseUpkeep: number, level: number): number {
  return Math.round(discountedUpkeep(state, baseUpkeep, level) * (state.week === 25 ? 2 : 1))
}

export function weeklyBudget(state: GameState) {
  if (state.completed) throw new Error('已毕业')
  const campus = getCampusBonuses(state)
  const bond = passiveBonuses(state)
  const maintenance = state.facilities.reduce((sum, p) =>
    sum + facilityDefinition(p.facilityId).upkeep * p.level, 0)
  // Round the aggregate once, after discounts and the week 25 multiplier.
  const upkeep = facilityWeeklyUpkeep(state, maintenance, 1)
  const coach = getActiveCoach(state)
  const coachMorale = coachWeeklyMorale(coach, getCoachProgress(state, coach.id).level)
  const monthEnd = calendar[state.week - 1].month !== calendar[state.week]?.month
  const monthlySubsidy = monthEnd ? Math.round(2000 * (1 + campus.monthlyBonus)) : 0
  const coachSalary = monthEnd ? coach.monthlySalary : 0
  let monthlySponsors = 0
  let monthlyPoints = 0
  for (const contract of state.sponsors) {
    const sponsor = sponsors.find(s => s.id === contract.sponsorId)
    if (!sponsor) continue
    const payout = sponsorPayout(sponsor, contract.satisfaction)
    monthlySponsors += payout.funds
    monthlyPoints += payout.points
  }
  const sponsorIncome = monthEnd ? monthlySponsors : 0
  const points = 5 + campus.trainingPoints + (monthEnd ? monthlyPoints : 0)
  const fanIncome = weeklyFanIncome(state)
  const baseSubsidy = state.challengeModifiers?.includes('tight_budget') ? 350 : 500
  const income = baseSubsidy + campus.income + monthlySubsidy + sponsorIncome + fanIncome
  const availableFunds = Math.max(0, state.funds + income - upkeep)
  const salaryShortfall = Math.max(0, coachSalary - availableFunds)
  const balance = Math.max(0, availableFunds - coachSalary)
  const upkeepShortfall = Math.max(0, upkeep - state.funds - income)
  const weeksLeft = calendar.slice(state.week).filter(w => w.month === calendar[state.week - 1].month).length
  return { campus, bond, coach, coachMorale, monthlySponsors, monthlyPoints, weeksLeft, balance,
    bill: { income, upkeep, upkeepShortfall, points, sponsorIncome, coachSalary, salaryShortfall,
      monthEnd, monthlySubsidy, facilityIncome: campus.income, baseSubsidy, fanIncome } }
}

export function applyWeeklyManagement(state: GameState) {
  const { bill, campus, bond, coachMorale, balance } = weeklyBudget(state)
  if (bill.monthEnd) {
    for (const contract of state.sponsors) {
      if (sponsors.some(s => s.id === contract.sponsorId))
        adjustSatisfaction(state, contract.sponsorId, Math.round(campus.satisfaction + bond.satisfaction))
    }
  }
  state.funds = balance
  state.trainingPoints += bill.points
  const reputationDelta = Math.round(campus.popularity * (1 + campus.reputation))
  state.reputation += reputationDelta
  for (const p of state.roster) {
    p.fatigue = Math.max(0, p.fatigue - 8 - bond.recovery - campus.recovery)
    p.morale = Math.min(100, p.morale + campus.morale + coachMorale)
    p.academics = Math.min(100, p.academics + campus.study)
  }
  return { ...bill, reputationDelta }
}
