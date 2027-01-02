import {calendar,examWeeks,roundWeeks,weeklyAP} from '../data/calendar'
import {returnLoadout} from './loadout'
import {seasonRules} from './achievementEngine'
import {makePlayer} from '../data/players'
import {yearlyAwardRewards} from '../data/honors'
import {rivals} from '../data/rivals'
import {getCampusBonuses} from './campusEngine'
import {passiveBonuses,resolveEndings} from './heroineEngine'
import {applyWeeklyManagement,reachedNationalSemifinal} from './managementEngine'
import {autoBestLineup,available,positions,validateLineup} from './protagonist'
import {createFreshmanDraft,expireFreshmanDraftIfDue} from './draftAndCoachEngine'
import {careerWeekOf,maybeTriggerCampusEvent} from './campusEventsEngine'
import {hydrateTactics} from './tacticsEngine'
import {settleYearlyAwards} from './honorsEngine'
import {inductAlumni} from './clubCultureEngine'
import {assignDefaultJerseyNumbers,generateSeniorFarewellLetters,rollWeeklyForm} from './personaEngine'
import {fixture,newLeague,resolveFixture,scheduleOfficialMatch} from './tournaments'
import type {GameState,Grade,Rng,Player} from './types'

export const hasBlockingPendingMatch=(s:GameState)=>s.pendingMatch!==null
export const careerWeek=(s:GameState)=>careerWeekOf(s.year,s.week)

export const officialWeek = (week:number) => Object.values(roundWeeks).some(rounds=>rounds.includes(week))
export const practiceFee = (s:GameState,rank:number) =>
  Math.round(100*(rank-1)*(1-getCampusBonuses(s).practiceDiscount))

function checkPracticeSlot(s:GameState,year:Grade,week:number){
  if(s.completed || ![1,2,3].includes(year) || !Number.isInteger(week) || week<1 || week>52)
    throw new Error('无效学年或周次')
  if(year<s.year || (year===s.year && week<s.week))throw new Error('不能修改过去的赛程')
  if(year===s.year && week===s.week){
    if(s.pendingMatch)throw new Error('正式赛占用该周')
  }else if(officialWeek(week)){
    throw new Error('正式赛占用该周')
  }
}

export function bookPracticeForWeek(s:GameState,year:Grade,week:number,rivalId:string){
  checkPracticeSlot(s,year,week)
  if(year===s.year && week===s.week)return schedulePracticeMatch(s,rivalId)
  if(!rivals.some(r=>r.tier==='practice' && r.id===rivalId))throw new Error('无效的练习赛对手')
  const booked=s.scheduledPractices.find(b=>b.year===year && b.week===week)
  if(booked)booked.rivalId=rivalId
  else s.scheduledPractices.push({year,week,rivalId})
}

export function cancelBookedPractice(s:GameState,year:Grade,week:number){
  checkPracticeSlot(s,year,week)
  const index=s.scheduledPractices.findIndex(b=>b.year===year && b.week===week)
  if(index<0)throw new Error('该周没有可取消的预约')
  s.scheduledPractices.splice(index,1)
}

export function schedulePracticeMatch(s:GameState,rivalId:string){
 const team=rivals.find(t=>t.tier==='practice'&&t.id===rivalId)
 if(!team||s.completed||s.pendingMatch||s.playedThisWeek||s.actionPoints<1)throw new Error('本周无法预约练习赛')
 const cost=practiceFee(s,team.rank)
 if(s.funds<cost)throw new Error('约赛经费不足')
 s.funds-=cost;s.actionPoints--
 s.pendingMatch=fixture(s,'practice',1,rivalId)
}
// Explicit walkover only when injuries / suspensions prevent fielding eleven.
export function forfeitPendingMatch(s:GameState,rng:Rng=Math.random){
 if(!s.pendingMatch||s.roster.filter(available).length>=11||s.completed)throw new Error('不满足缺员弃赛条件')
 resolveFixture(s,s.pendingMatch,0,3,rng)
 s.pendingMatch=null;s.pendingRecruit=null;s.playedThisWeek=true
}
export function dismissRecruitOffer(s:GameState){s.pendingRecruit=null}
export function recruitPlayerFromOffer(s:GameState,playerId:string,replaceId?:string){
 const p=s.pendingRecruit?.candidates.find(c=>c.id===playerId)
 if(!p||s.completed||s.roster.some(t=>t.id===playerId))throw new Error('招募邀请无效')
 if(s.roster.length>=28){
 const index=s.roster.findIndex(t=>!t.isProtagonist&&t.id===replaceId)
 if(index<0)throw new Error('请选择一名非队长球员离队')
 returnLoadout(s,s.roster[index])
 if(s.expedition.partyIds?.includes(s.roster[index].id))s.expedition.partyIds=null
 s.roster[index]=p
 }else s.roster.push(p)
 p.form ??= 'normal'
 assignDefaultJerseyNumbers(s.roster)
 s.pendingRecruit=null
 autoBestLineup(s)
 hydrateTactics(s,s.matchRoles,s.chemistryPairs)
}
export function examRequirements(s:GameState){
 const bonus=passiveBonuses(s).academics+getCampusBonuses(s).academics+(s.activePerks?.includes('academic_floor')?4:0)
 const line=seasonRules(s.difficulty,s.challengeModifiers).redline
 return {bonus,line}
}
function examine(s:GameState){
 const {bonus,line}=examRequirements(s)
 for(const p of s.roster){
 if(p.academics+bonus<line){
 p.suspendedWeeks=1
 p.academics=Math.min(100,Math.max(p.academics+8,line))
 }
 }
 if(s.roster.every(p=>!p.suspendedWeeks)){
 s.missionState??={yearlyWins:0,yearlyExamPassed:false,claimedIds:[]}
 s.missionState.yearlyExamPassed=true
 }
 if([19,45].includes(s.week)&&s.roster.every(p=>!p.suspendedWeeks))s.funds+=6000
 if(s.week===45)s.reputation+=Math.floor(s.roster.filter(p=>!p.suspendedWeeks).length/2)
}
function honorSeniors(s:GameState,finalYear:boolean){
 const awards=settleYearlyAwards(s)
 // JSON omits unawarded prizes. Keep the live record identical after a reload.
 if(awards)for(const {key} of Object.values(yearlyAwardRewards))if(!awards[key])delete awards[key]
 const seniors=s.roster.filter(p=>p.grade===3&&(finalYear||!p.isProtagonist))
 inductAlumni(s,seniors,s.year)
 generateSeniorFarewellLetters(s,seniors)
}
function promote(s:GameState,rng:Rng){
 if(reachedNationalSemifinal(s))s.nationalSemifinal=true
 honorSeniors(s,false)
 s.seasonStats={}
 s.year=s.year===1?2:3
 s.week=1
 for(const p of s.roster)if(!p.isProtagonist&&p.grade===3)returnLoadout(s,p)
 s.roster=s.roster.filter(p=>p.isProtagonist||p.grade<3)
 if(s.expedition.partyIds?.some(id=>!s.roster.some(p=>p.id===id)))s.expedition.partyIds=null
 for(const p of s.roster)p.grade=p.grade===1?2:3
 const enrolledFreshmen:Player[]=[]
 const names=s.year===2?['常乐','秦明','周子扬','姚星']:['章扬','武晨','郭路','夏航']
 for(const [i,pos] of positions.entries()){
 if(s.roster.length>=28)break
 const fresh=makePlayer('fresh-'+s.year+'-'+i,names[i],pos,34+3*s.year,i+s.year*7)
 fresh.form='normal'
 s.roster.push(fresh)
 enrolledFreshmen.push(fresh)
 }
 assignDefaultJerseyNumbers(s.roster)
 if(enrolledFreshmen.length===4)createFreshmanDraft(s,enrolledFreshmen,rng)
 s.leagueState=newLeague(s.year)
 s.cupBrackets={city_cup:null,national_cup:null,world_cup:null}
 s.missionState??={yearlyWins:0,yearlyExamPassed:false,claimedIds:[]}
 s.missionState.yearlyWins=0
 s.missionState.yearlyExamPassed=false
 autoBestLineup(s)
 hydrateTactics(s,s.matchRoles,s.chemistryPairs)
}
function graduate(s:GameState){
 s.pendingFreshmanDraft=null
 s.activeCampusEvent=null
 s.pendingScoutOffer=null
 honorSeniors(s,true)
 s.endings=resolveEndings(s)
 s.unlockedEndings=[...new Set([...s.unlockedEndings,...Object.values(s.endings)])]
 if(!s.unlockedCGs.includes('graduation'))s.unlockedCGs.push('graduation')
 if(!s.badges.includes('graduate'))s.badges.push('graduate')
 s.graduationScore=Math.round((s.reputation+s.trophies.length*100+s.clearedRivalIds.length*10)*
 seasonRules(s.difficulty,s.challengeModifiers).scoreMultiplier)
 const value=(p:GameState['roster'][number])=>Object.values(p.stats).reduce((a,b)=>a+b,0)
 const legend=s.roster.reduce((best,p)=>value(p)>value(best)?p:best)
 s.legacy={funds:Math.floor(s.funds*.1),gene:{...legend.stats},unlockedCGs:s.unlockedCGs.slice(),badges:s.badges.slice(),unlockedEndings:s.unlockedEndings.slice(),
  alumniWall:(s.clubCulture?.alumniWall??[]).slice(0,8).map(a=>({...a}))}
 s.completed=true;s.actionPoints=0
}
// Start-of-week exams apply before the fixture. Suspension expires on the next transition.
function enterNextWeek(s:GameState,rng:Rng){
 const recovering=s.roster.some(p=>!available(p))
 const reinstated=new Set<string>()
 for(const p of s.roster){
 if(p.suspendedWeeks===1)reinstated.add(p.id)
 p.suspendedWeeks=Math.max(0,p.suspendedWeeks-1)
 p.injuryWeeks=Math.max(0,p.injuryWeeks-1)
 if(s.year===1&&s.week<=2){p.stats.stamina=Math.min(p.quality==='SSR'?120:100,p.stats.stamina+1);p.fatigue=Math.min(100,p.fatigue+10)}
 }
 if(s.week===52&&s.year===3){graduate(s);return}
 if(s.week===52)promote(s,rng)
 else s.week++
 expireFreshmanDraftIfDue(s)
 s.actionPoints=weeklyAP;s.playedThisWeek=false
 if(examWeeks.includes(s.week))examine(s)
 if(recovering||!validateLineup(s).valid)autoBestLineup(s)
 scheduleOfficialMatch(s,rng)
 rollWeeklyForm(s,rng,reinstated)
 maybeTriggerCampusEvent(s)
}

export interface WeeklySummary extends ReturnType<typeof applyWeeklyManagement> {
  /** Budget belongs to the outgoing week, exams and fixtures to the incoming one. */
  year: GameState['year']
  week: number
  currentYear: GameState['year']
  currentWeek: number
  netFunds: number
  examReward: number
  practiceFee: number
  practiceCancellation?: string
  trainingPointsGained: number
  avgFatigueDelta: number
  avgAcademicsDelta: number
  examTriggered: boolean
  suspendedNames: string[]
  newFreshmenCount: number
  pendingMatch: GameState['pendingMatch']
  nextMilestone?: { label: string; weeksAway: number }
}

export function nextMilestone(s: GameState) {
  for (let offset = 1; careerWeek(s) + offset <= 156; offset++) {
    const index = (s.week + offset - 1) % 52
    const events = calendar[index].events.filter(e => !calendar[index - 1]?.events.includes(e))
    if (events.length) return { label: events.join(' · '), weeksAway: offset }
  }
}

function teamAverage(s: GameState, stat: 'fatigue' | 'academics') {
  return s.roster.reduce((sum, p) => sum + p[stat], 0) / Math.max(1, s.roster.length)
}

/** Advances once, returning a detached report without writing transient data to saves. */
export function advanceWeekWithSummary(s: GameState, rng: Rng = Math.random): WeeklySummary {
  if (s.completed || hasBlockingPendingMatch(s) || s.pendingRecruit) throw new Error('已毕业或仍有待处理的比赛与招募')
  const { year, week, funds, reputation } = s
  const fatigue = teamAverage(s, 'fatigue')
  const academics = teamAverage(s, 'academics')
  const bill = applyWeeklyManagement(s)
  const afterBudget = s.funds
  enterNextWeek(s, rng)
  const examReward = s.funds - afterBudget
  const beforePractice = s.funds
  let practiceCancellation: string | undefined
  const booking = s.scheduledPractices.find(b => b.year === s.year && b.week === s.week)
  if (booking && !s.completed) {
    s.scheduledPractices = s.scheduledPractices.filter(b => b !== booking)
    const rival = rivals.find(r => r.id === booking.rivalId && r.tier === 'practice')
    if (!rival || s.pendingMatch) {
      practiceCancellation = '赛程冲突或对手不可用，已取消本周练习赛。'
    } else if (s.funds < practiceFee(s, rival.rank)) {
      practiceCancellation = '经费不足，已取消与' + rival.name + '的练习赛，未扣行动点。'
    } else {
      schedulePracticeMatch(s, rival.id)
    }
  }
  return {
    practiceFee: beforePractice - s.funds, practiceCancellation,
    ...bill, year, week, currentYear: s.year, currentWeek: s.week,
    income: bill.income + examReward, examReward, netFunds: s.funds - funds,
    trainingPointsGained: bill.points, reputationDelta: s.reputation - reputation,
    avgFatigueDelta: teamAverage(s, 'fatigue') - fatigue,
    avgAcademicsDelta: teamAverage(s, 'academics') - academics,
    examTriggered: examWeeks.includes(s.week),
    suspendedNames: s.roster.filter(p => p.suspendedWeeks > 0).map(p => p.name),
    newFreshmenCount: year === s.year ? 0 : s.roster.filter(p => p.grade === 1).length,
    pendingMatch: s.pendingMatch && { ...s.pendingMatch }, nextMilestone: nextMilestone(s),
  }
}

export function advanceWeek(s:GameState,rng:Rng=Math.random){
 advanceWeekWithSummary(s,rng)
 return s
}
