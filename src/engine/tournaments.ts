import {roundWeeks} from '../data/calendar'
import {rivals} from '../data/rivals'
import {recordLeagueRound, type LeagueScore} from './league'
import type {MatchResult} from './settlement'
import type {CupTier,GameState,SchoolLeagueState,Standing,Rng,ScheduledMatch} from './types'

export const homeId='home'
export function newLeague(year:number):SchoolLeagueState{
 const pool=rivals.filter(t=>t.tier==='school_league')
 const teams=[homeId,...Array.from({length:5},(_,i)=>pool[((year-1)*5+i)%pool.length].id)]
 const standings=teams.map(id=>({id,points:0,goalsFor:0,goalsAgainst:0,played:0}))
 // Circle method: keep the player's school fixed and rotate the other five.
 const fixtures=Array.from({length:5},()=>{
 const round=Array.from({length:3},(_,i):[string,string]=>[teams[i],teams[5-i]])
 teams.splice(1,0,teams.pop()!)
 return round
 })
 return {standings,fixtures,rank:null}
}
function compare(a:Standing,b:Standing){
 return b.points-a.points || (b.goalsFor-b.goalsAgainst)-(a.goalsFor-a.goalsAgainst) || b.goalsFor-a.goalsFor || a.id.localeCompare(b.id)
}
function openCup(state:GameState,tier:CupTier){
 const size=tier==='national_cup'?16:8
 // Complete the draw with invited schools from the previous tier. Keep the
 // player's half seeded with distinct opponents from the current tier.
 const previous={city_cup:'school_league',national_cup:'city_cup',world_cup:'national_cup'} as const
 const teams=[homeId]
 for(const level of [tier,previous[tier]]){
 const pool=rivals.filter(t=>t.tier===level)
 const offset=(state.year-1)*roundWeeks[tier].length
 for(let i=0;i<pool.length&&teams.length<size;i++)teams.push(pool[(offset+i)%pool.length].id)
 }
 state.cupBrackets[tier]={rounds:[teams],champion:null}
}
function resolveLeague(s:GameState,round:number,home:number,away:number,rng:Rng,result?:MatchResult){
 const league=s.leagueState
 const scores:LeagueScore[]=[]
 function credit(id:string,scored:number,conceded:number){
 const row=league.standings.find(t=>t.id===id)!
 row.played++;row.goalsFor+=scored;row.goalsAgainst+=conceded
 row.points+=scored>conceded?3:scored===conceded?1:0
 }
 for(const [a,b] of league.fixtures[round-1]){
 const x=a===homeId?home:Math.floor(rng()*4)
 const y=a===homeId?away:Math.floor(rng()*4)
 credit(a,x,y);credit(b,y,x)
 scores.push({a,b,x,y})
 }
 league.standings.sort(compare)
 recordLeagueRound(s,round,scores,result)
 if(round!==5)return
 const rank=league.standings.findIndex(t=>t.id===homeId)+1
 league.rank=rank
 if(rank<=3)s.leaguePodium=true
 if(rank===1)award(s,'school_league')
 if(rank<=2)openCup(s,'city_cup')
}
function award(s:GameState,tier:ScheduledMatch['tier']){
 s.trophies.push(tier)
 if(!s.badges.includes(tier))s.badges.push(tier)
 if(!s.unlockedCGs.includes('champion'))s.unlockedCGs.push('champion')
}
function playCupRound(s:GameState,tier:CupTier,round:number,rng:Rng,won?:boolean){
 const tree=s.cupBrackets[tier]!
 const teams=tree.rounds[round-1]
 const winners:string[]=[]
 for(let i=0;i<teams.length;i+=2){
 const a=teams[i],b=teams[i+1]
 const first=a===homeId?won:rng()<.5
 winners.push(first?a:b)
 }
 tree.rounds.push(winners)
 if(winners.length===1){
 tree.champion=winners[0]
 if(winners[0]===homeId)award(s,tier)
 }
 if(!winners.includes(homeId))return
 if(tier==='city_cup'&&winners.length===2)openCup(s,'national_cup')
 if(tier==='national_cup'&&((s.year===2&&winners.length===4)||(s.year===3&&winners.length===1)))openCup(s,'world_cup')
}
export function resolveFixture(s:GameState,match:ScheduledMatch,x:number,y:number,rng:Rng,result?:MatchResult){
 if(match.tier==='school_league')resolveLeague(s,match.round,x,y,rng,result)
 else if(match.tier!=='practice')playCupRound(s,match.tier,match.round,rng,x>y)
}
export function fixture(s:GameState,tier:ScheduledMatch['tier'],round:number,rivalId:string):ScheduledMatch{
 return {id:[s.year,s.week,tier,round,rivalId].join('-'),tier,year:s.year,week:s.week,round,rivalId}
}
export function scheduleOfficialMatch(s:GameState,rng:Rng){
 for(const tier of Object.keys(roundWeeks) as (keyof typeof roundWeeks)[]){
 const round=roundWeeks[tier].indexOf(s.week)+1
 if(!round)continue
 if(tier==='school_league'){
 s.pendingMatch=fixture(s,tier,round,s.leagueState.fixtures[round-1][0][1])
 }else{
 const teams=s.cupBrackets[tier]?.rounds[round-1]
 if(!teams)continue
 if(teams[0]===homeId)s.pendingMatch=fixture(s,tier,round,teams[1])
 else playCupRound(s,tier,round,rng)
 }
 }
}
