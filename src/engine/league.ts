import {generateRivalSquad, rivals} from '../data/rivals'
import type {MatchResult} from './settlement'
import type {GameState, Player, Standing} from './types'

export interface LeaguePlayer {
  id:string
  team:string
  name:string
  appearances:number
  minutes:number
  goals:number
  saves:number
  keeperMinutes:number
  cleanSheets:number
  wins:number
}

export interface LeagueSeason {
  firstRound:number
  round:number
  standings:Standing[]
  players:LeaguePlayer[]
}
export type LeagueBook = Partial<Record<number,LeagueSeason>>
export interface LeagueScore {a:string;b:string;x:number;y:number}

// A transfer keeps the old player's ID. Records belong to the team at kick-off,
// even if a player is recruited, released or graduates before the awards.
function appearance(season:LeagueSeason, team:string, p:Player, minutes:number, won:boolean){
  let row=season.players.find(r=>r.team===team && r.id===p.id)
  if(!row){
    row={team,id:p.id,name:p.name,appearances:0,minutes:0,goals:0,saves:0,keeperMinutes:0,cleanSheets:0,wins:0}
    season.players.push(row)
  }
  row.appearances++
  row.minutes+=minutes
  if(won)row.wins++
  return row
}

function recordMatch(s:GameState,season:LeagueSeason,opponent:string,result:MatchResult){
  const {homeGoals,awayGoals}=result
  function goals(side:'home'|'away',id:string){
    return result.events?.filter(e=>e.side===side && e.playerId===id &&
      (e.type==='goal'||e.type==='goal_machine')).length??0
  }
  for(const p of s.roster){
    const minutes=result.minutes ? result.minutes[p.id] : s.lineupIds.includes(p.id)?90:0
    if(!minutes)continue
    const row=appearance(season,'home',p,minutes,homeGoals>awayGoals)
    row.goals+=goals('home',p.id)
    row.saves+=result.savesByPlayer?.[p.id]??0
    const kept=result.keeperMinutes ? result.keeperMinutes[p.id]??0 : p.id===s.lineupIds[0]?minutes:0
    row.keeperMinutes+=kept
    if(kept===90 && !awayGoals)row.cleanSheets++
  }
  for(const [i,p] of generateRivalSquad(opponent,s.roster).slice(0,11).entries()){
    const row=appearance(season,opponent,p,90,awayGoals>homeGoals)
    row.goals+=goals('away',p.id)
    if(i===0){
      row.saves+=result.stats?.awaySaves??0
      row.keeperMinutes+=90
      if(!homeGoals)row.cleanSheets++
    }
  }
}

// The other schools only have final scores. Simulate their saves and finishers
// deterministically, without drawing from the match, cup or item RNG stream.
function simulateSchool(season:LeagueSeason,team:string,scored:number,conceded:number,s:GameState){
  const squad=generateRivalSquad(team,s.roster).slice(0,11)
  const rows=squad.map(p=>appearance(season,team,p,90,scored>conceded))
  const seed=s.year*19+season.round*13+rivals.findIndex(r=>r.id===team)*7+scored+conceded*3
  rows[0].keeperMinutes+=90
  rows[0].saves+=seed%4
  if(!conceded)rows[0].cleanSheets++
  const shots=[9,10,8,9,10,7,9,5,10,6,9,10,3]
  for(let i=0;i<scored;i++)rows[shots[(seed+i*5)%shots.length]].goals++
}

export function recordLeagueRound(s:GameState,round:number,scores:LeagueScore[],result?:MatchResult){
  s.leagueBook??={}
  const season:LeagueSeason=s.leagueBook[s.year]??={firstRound:round,round,standings:[],players:[]}
  season.round=round
  season.standings=s.leagueState.standings.map(row=>({...row}))
  for(const {a,b,x,y} of scores){
    if(a==='home'){
      // A walkover counts for the table only. No appearances, goals or saves.
      if(result)recordMatch(s,season,b,result)
    }else{
      simulateSchool(season,a,x,y,s)
      simulateSchool(season,b,y,x,s)
    }
  }
}

export const ballScore=(p:LeaguePlayer)=>4*p.goals+p.saves+2*p.cleanSheets+p.wins
export function leagueLeaders(season:LeagueSeason){
  // Team totals remain historical, while personal awards follow the player.
  const totals=new Map<string,LeaguePlayer>()
  for(const row of season.players){
    const player=totals.get(row.id)
    if(!player){
      totals.set(row.id,{...row})
      continue
    }
    player.team=row.team
    for(const key of ['appearances','minutes','goals','saves','keeperMinutes','cleanSheets','wins'] as const){
      player[key]+=row[key]
    }
  }
  const players=Array.from(totals.values())
  const byTeam=(a:LeaguePlayer,b:LeaguePlayer)=>
    season.standings.findIndex(r=>r.id===a.team)-season.standings.findIndex(r=>r.id===b.team)||
    (a.id===b.id?0:a.id<b.id?-1:1)
  const scorers=players.filter(p=>p.goals>0)
    .sort((a,b)=>b.goals-a.goals||a.minutes-b.minutes||byTeam(a,b))
  const keepers=players.filter(p=>p.keeperMinutes>0)
    .sort((a,b)=>b.cleanSheets-a.cleanSheets||b.saves-a.saves||b.keeperMinutes-a.keeperMinutes||byTeam(a,b))
  const ball=players.sort((a,b)=>ballScore(b)-ballScore(a)||byTeam(a,b))[0]
  return {scorers,keepers,ball,boot:scorers[0],glove:keepers[0]}
}

function count(value:unknown):value is number{
  return typeof value==='number' && Number.isSafeInteger(value) && value>=0
}
function validSeason(value:unknown):value is LeagueSeason{
  if(!value||typeof value!=='object')return false
  const {standings,players,firstRound,round}=value as LeagueSeason
  if(!count(round)||round<1||round>5||!count(firstRound)||firstRound<1||firstRound>round+1)return false
  if(!Array.isArray(standings)||standings.length!==6||!standings.every(t=>t&&
    (t.id==='home'||rivals.some(r=>r.id===t.id))&&[t.played,t.points,t.goalsFor,t.goalsAgainst].every(count)))return false
  const teams=new Set(standings.map(t=>t.id))
  return teams.size===6 && teams.has('home') && Array.isArray(players) && players.every(p=>
    p&&teams.has(p.team)&&typeof p.name==='string'&&typeof p.id==='string'&&
    [p.appearances,p.minutes,p.goals,p.keeperMinutes,p.saves,p.cleanSheets,p.wins].every(count))
}

/** A legacy table cannot tell us who scored. Keep it and begin on the next round. */
export function hydrateLeagueBook(raw:unknown,s:GameState):LeagueBook|undefined{
  const book:LeagueBook={}
  const round=s.leagueState.rank?5:Math.min(5,Math.max(0,Math.trunc(s.leagueState.standings.find(t=>t.id==='home')?.played??0)))
  for(let year=1;year<=s.year;year++){
    const saved=(raw as LeagueBook|null)?.[year]
    if(!validSeason(saved)||saved.round!==(year===s.year?round:5))continue
    if(year===s.year&&!saved.standings.every(t=>s.leagueState.standings.some(r=>r.id===t.id)))continue
    book[year]={round:saved.round,firstRound:saved.firstRound,
      standings:saved.standings.map(t=>({...t})),players:saved.players.map(p=>({...p}))}
  }
  if(round&&!book[s.year])book[s.year]={round,firstRound:round+1,
    standings:s.leagueState.standings.map(t=>({...t})),players:[]}
  return Object.keys(book).length?book:undefined
}
