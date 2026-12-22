import {generateRivalSquad,pickRecruitCandidates} from '../data/rivals'
import {getCampusBonuses} from './campusEngine'
import {passiveBonuses} from './heroineEngine'
import {adjustSatisfaction} from './managementEngine'
import {gainExp,rollDrop} from './progressionEngine'
import {resolveFixture} from './tournaments'
import type {MatchState} from './matchEngine'
import type {GameState,Rng} from './types'

export interface MatchResult extends Partial<Pick<MatchState,'events'|'stats'|'keeperMinutes'|'savesByPlayer'>> {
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
 const exp=(won?36:15)*factor
 const funds=(won?3000:600)*factor
 const points=(won?15:4)*factor
 s.pendingRecruit=null
 if(won){
 if(!s.clearedRivalIds.includes(match.rivalId))s.clearedRivalIds.push(match.rivalId)
 if(tier!=='practice'){
 const candidates=pickRecruitCandidates(generateRivalSquad(match.rivalId,s.roster),s.roster.map(p=>p.id))
 if(candidates.length)s.pendingRecruit={tier,rivalId:match.rivalId,candidates}
 s.reputation+=Math.round(5*factor*(1+passiveBonuses(s).reputation+getCampusBonuses(s).reputation))
 if(factor>=4)for(const c of s.sponsors)adjustSatisfaction(s,c.sponsorId,1)
 }
 }
 resolveFixture(s,match,x,y,rng,result)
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
 s.pendingMatch=null
 s.playedThisWeek=true
 return {funds,points,exp,item,playerGrowth}
}
