import {generateRivalSquad,pickRecruitCandidates} from '../data/rivals'
import {getCampusBonuses} from './campusEngine'
import {passiveBonuses} from './heroineEngine'
import {adjustSatisfaction} from './managementEngine'
import {addCoachExp} from './draftAndCoachEngine'
import {gainExp,rollDrop} from './progressionEngine'
import {recordMatchChemistry} from './tacticsEngine'
import {recordMatchHonorsData} from './honorsEngine'
import {recordMatchFanGain} from './clubCultureEngine'
import {recordAlbumMemory} from './cheerAndAlbumEngine'
import {rivals} from '../data/rivals'
import {resolveFixture} from './tournaments'
import type {MatchState} from './matchEngine'
import type {GameState,Rng} from './types'

export interface MatchResult extends Partial<Pick<MatchState,'events'|'stats'|'keeperMinutes'|'savesByPlayer'|'chemistryExpMultiplier'|'coachId'>> {
 matchId:string;homeGoals:number;awayGoals:number;finished?:boolean
 minutes?:Record<string,number>;fatigue?:Record<string,number>
}
export interface MatchPlayerGrowth {
 playerId:string;expBefore:number;expAfter:number;levelBefore:number;levelAfter:number
 growthPointsGained:number;fatigueAfter:number
}
export function settleMatchResult(s:GameState,result:MatchResult,rng:Rng=Math.random){
 const match=s.pendingMatch
 if(s.completed||!match||match.id!==result.matchId||result.finished===false)throw new Error('比赛未结束或已结算')
 const {homeGoals:x,awayGoals:y}=result
 const tier=match.tier
 if(![x,y].every(n=>Number.isSafeInteger(n)&&n>=0)||(x===y&&tier!=='practice'&&tier!=='school_league'))throw new Error('无效比分，淘汰赛需决出胜负')
 const won=x>y
 const factor={practice:1,school_league:2,city_cup:4,national_cup:6,world_cup:9}[tier]
 const item=won?rollDrop(tier,rng):null
 const exp=Math.round((won?36:15)*factor*(result.chemistryExpMultiplier??1))
 const funds=(won?3000:600)*factor
 const points=(won?15:4)*factor
 s.pendingRecruit=null
 if(won){
 s.missionState??={yearlyWins:0,yearlyExamPassed:false,claimedIds:[]}
 s.missionState.yearlyWins++
 if(!s.clearedRivalIds.includes(match.rivalId))s.clearedRivalIds.push(match.rivalId)
 if(tier!=='practice'){
 const candidates=pickRecruitCandidates(generateRivalSquad(match.rivalId,s.roster),s.roster.map(p=>p.id))
 if(candidates.length)s.pendingRecruit={tier,rivalId:match.rivalId,candidates}
 s.reputation+=Math.round(5*factor*(1+passiveBonuses(s).reputation+getCampusBonuses(s).reputation))
 if(factor>=4)for(const c of s.sponsors)adjustSatisfaction(s,c.sponsorId,1)
 }
 }
 const trophyCountBefore=s.trophies.length
 resolveFixture(s,match,x,y,rng,result)
 if(s.trophies.length>trophyCountBefore){
  const tierName={practice:'练习赛',school_league:'高中学校联赛',city_cup:'城市赛',national_cup:'全国赛',world_cup:'世界赛'}[tier]
  recordAlbumMemory(s,{id:`trophy-${tier}-Y${s.year}`,year:s.year,week:s.week,title:`${tierName}夺冠`,
    detail:`第 ${s.year} 学年击败 ${rivals.find(r=>r.id===match.rivalId)?.name??match.rivalId}（${x} ∶ ${y}）捧起冠军奖杯！`,category:'trophy'})
 } else if(won&&x-y>=4){
  recordAlbumMemory(s,{id:`bigwin-Y${s.year}-W${s.week}-${match.rivalId}`,year:s.year,week:s.week,title:'绿茵经典大胜',
    detail:`以 ${x} ∶ ${y} 大胜 ${rivals.find(r=>r.id===match.rivalId)?.name??match.rivalId}，引爆全场欢呼！`,category:'match'})
 }
 s.funds+=funds;s.trainingPoints+=points
 if(item)s.consumables[item]=(s.consumables[item]??0)+1
 const playerGrowth:MatchPlayerGrowth[]=[]
 for(const p of s.roster){
 const played=result.minutes?(result.minutes[p.id]??0)>0:s.lineupIds.includes(p.id)
 if(!played||p.suspendedWeeks||p.injuryWeeks)continue
 const {exp:expBefore,level:levelBefore,growthPoints}=p
 gainExp(p,exp)
 p.fatigue=Math.min(100,p.fatigue+Math.round(result.fatigue?.[p.id]??18))
 playerGrowth.push({playerId:p.id,expBefore,expAfter:p.exp,levelBefore,levelAfter:p.level,
   growthPointsGained:p.growthPoints-growthPoints,fatigueAfter:p.fatigue})
 }
 recordMatchChemistry(s,playerGrowth.map(g=>g.playerId))
 recordMatchHonorsData(s,match.rivalId,x,y,result,playerGrowth.map(g=>g.playerId))
 const fanGain=recordMatchFanGain(s,tier,x,y)
 s.pendingMatch=null
 s.playedThisWeek=true
 const coachId=result.coachId&&s.hiredCoachIds.includes(result.coachId)?result.coachId:s.activeCoachId
 const coachGrowth=addCoachExp(s,tier==='practice'?(won?40:25):(won?85:50),coachId)
 return {funds,points,exp,item,playerGrowth,fanGain,coachGrowth}
}
