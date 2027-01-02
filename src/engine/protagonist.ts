import {weeklyAP} from '../data/calendar'
import {hydrateClubIdentity,type ClubIdentity} from '../data/clubIdentity'
import {hydrateRetentionOptions,openingFunds} from './achievementEngine'
import {equippedPlayer,starterInventory} from './loadout'
import {defaultCoach} from '../data/coaches'
import {difficulties} from '../data/difficulties'
import {formations} from '../data/formations'
import {makePlayer,mapStats,priorities} from '../data/players'
import {traitStats} from '../data/traits'
import {createHeroines} from './heroineEngine'
import {isJerseyNumber,jerseyPreferences} from '../data/persona'
import {autoAssignMatchRoles} from './tacticsEngine'
import {newLeague} from './tournaments'
import type {Difficulty,FormationId,GameState,Player,Position,Stats,Legacy} from './types'

const hiddenName='华堂堂'

export function createProtagonist(name:string,position:Position):Player{
 const player=makePlayer('captain',name.trim()||'队长',position,40,0)
 const hidden=player.name===hiddenName
 player.isProtagonist=true
 player.isHiddenHuaTangtang=hidden
 player.allPositionMastery=hidden
 if(hidden){
 player.quality='SSR'
 player.stats={shooting:88,passing:86,speed:84,defense:82,stamina:85,gk:78}
 player.academics=90
 player.traits=['goal_machine','true_leader']
 }
 return player
}
export function effectiveStats(p:Player,position:Position):Stats{
 const fit=p.allPositionMastery||p.position===position||p.secondaryPosition===position?1:position==='GK'||p.position==='GK'?.55:.8
 const fatigue=1-Math.max(0,p.fatigue-50)*.006
 const stats=equippedPlayer(p).stats
 return mapStats(k=>Math.round(stats[k]*fit*fatigue*(p.traits.some(t=>traitStats[t]===k)?1.05:1)))
}
export function available(p:Player){return p.suspendedWeeks===0&&p.injuryWeeks===0}
export function validateLineup(s:GameState){
 const errors:string[]=[],warnings:string[]=[]
 const slots=formations[s.formation]?.slots
 if(!slots||s.lineupIds.length!==11||s.benchIds.length>7)errors.push('请安排11名首发及至多7名替补')
 const ids=[...s.lineupIds,...s.benchIds]
 if(new Set(ids).size!==ids.length)errors.push('重复出场')
 ids.forEach((id,i)=>{
 const p=s.roster.find(p=>p.id===id)
 if(!p||!available(p))errors.push(id+' 暂不可出场')
 else if(slots?.[i]&&!p.allPositionMastery&&p.position!==slots[i].position&&p.secondaryPosition!==slots[i].position)warnings.push(p.name+' 位置错配')
 })
 return {valid:!errors.length,errors,warnings}
}
export const positions:readonly Position[]=['GK','DF','MF','FW']
function rating(p:Player,pos:Position){
 const stats=effectiveStats(p,pos)
 return priorities[pos].reduce((sum,key,i)=>sum+stats[key]*(3-i),0)
}
// Dynamic programming over the four position counts prevents assigning a
// versatile star to a slot where a specialist would have been just as good.
export function bestLineupIds(pool:Player[],formation:FormationId){
 const slots=formations[formation].slots
 const limits=positions.map(pos=>slots.filter(slot=>slot.position===pos).length)
 type Plan={counts:number[],score:number,picks:[Position,string][]}
 const plans=new Map<string,Plan>([['0000',{counts:[0,0,0,0],score:0,picks:[]}]])
 for(const player of pool){
 const scores=positions.map(pos=>rating(player,pos))
 const previous=Array.from(plans.values())
 for(const plan of previous)positions.forEach((pos,i)=>{
 if(plan.counts[i]>=limits[i])return
 const counts=plan.counts.slice()
 counts[i]++
 const key=counts.join('')
 const score=plan.score+scores[i]
 if(score>(plans.get(key)?.score??-1))plans.set(key,{counts,score,picks:[...plan.picks,[pos,player.id]]})
 })
 }
 const best=plans.get(limits.join(''))??Array.from(plans.values()).sort((a,b)=>b.picks.length-a.picks.length||b.score-a.score)[0]
 return positions.flatMap(pos=>best.picks.filter(([role])=>role===pos).map(([,id])=>id))
}
export function publicPlayerName(p:Pick<Player,'name'|'isHiddenHuaTangtang'>){
 return p.isHiddenHuaTangtang||p.name.trim()===hiddenName?'队长':p.name
}

// Keep number allocation alongside roster initialization so it does not depend on progression.
export function assignDefaultJerseyNumbers(roster: Player[]) {
  const used = new Set<number>()
  const unnumbered: Player[] = []
  // Reserve existing numbers first, even when a signing replaces an early slot.
  for (const p of roster) {
    if (isJerseyNumber(p.jerseyNumber) && !used.has(p.jerseyNumber)) used.add(p.jerseyNumber)
    else if (p.isProtagonist) unnumbered.unshift(p)
    else unnumbered.push(p)
  }
  let next = 1
  for (const p of unnumbered) {
    const preferred = p.isProtagonist && !used.has(10) ? 10 : jerseyPreferences[p.position].find(n => !used.has(n))
    while (used.has(next)) next++
    if (next > 99) throw new Error('没有可用背号')
    p.jerseyNumber = preferred ?? next
    used.add(p.jerseyNumber)
  }
}

export function autoBestLineup(s:GameState){
 // Opening squad, freshmen, scout signings and post-match recruits all enter here.
 // A full-roster signing can already have replaced one of the four draft places.
 if(s.pendingFreshmanDraft?.defaultEnrolledIds.some(id=>!s.roster.some(p=>p.id===id)))s.pendingFreshmanDraft=null
 assignDefaultJerseyNumbers(s.roster)
 for(const p of s.roster)p.form??='normal'
 const pool=s.roster.filter(available)
 s.lineupIds=bestLineupIds(pool,s.formation)
 s.benchIds=pool.filter(p=>!s.lineupIds.includes(p.id)).sort((a,b)=>rating(b,b.position)-rating(a,a.position)).slice(0,7).map(p=>p.id)
 return {lineupIds:s.lineupIds,benchIds:s.benchIds}
}
export function createInitialGameState(difficulty:Difficulty,schoolName:string,protagonistName:string,protagonistPos:Position,
 legacy?:Legacy,options?:{perks?:string[];challenges?:string[];clubIdentity?:ClubIdentity}):GameState{
 const config=difficulties[difficulty]
 const captain=createProtagonist(protagonistName,protagonistPos)
 if(legacy)captain.stats=mapStats(k=>Math.min(100,captain.stats[k]+Math.floor(legacy.gene[k]*.08)))
 const names='陆晓风 王森 许嘉佑 郑策 周浩 林远 孙志豪 葛明 李明宇 付超 梁天 张鹏 方旭'.split(' ')
 const roles=formations['4-4-2'].slots.map(s=>s.position)
 roles.splice(roles.indexOf(protagonistPos),1)
 roles.push('GK','MF','FW')
 const roster=[captain,...roles.slice(0,config.rosterSize-1).map((pos,i)=>{
 const normal=difficulty==='normal'
 const quality=normal&&i===5?'SR':'R'
 const base=normal?(i===5?46:35):difficulty==='hell'?25:i>=8?19:30
 const p=makePlayer('team-'+i,names[i],pos,base,i+1,quality,i<2?3:i<5?2:1)
 if(difficulty==='hell'){p.stats.stamina-=8;p.academics-=12}
 return p
 })]
 const state:GameState={
 clubIdentity:hydrateClubIdentity(options?.clubIdentity),
 scheduledPractices:[],inventory:starterInventory(),discoveredItems:Object.keys(starterInventory()),claimedItemMilestones:[],chemistryPairs:{},
 activeCampusEvent:null,eventTracker:{lastEventWeek:0,recentIds:[],resolvedCount:0},missionState:{yearlyWins:0,yearlyExamPassed:false,claimedIds:[]},
 pendingScoutOffer:null,
 campTracker:{completedWindows:[]},rivalIntel:{},rivalRecords:{},seasonStats:{},awardHistory:[],
 clubCulture:{fans:0,heat:0,lastActivityWeek:0,lastAlumniWeek:0,alumniWall:(legacy?.alumniWall??[]).slice(0,12).map(a=>({...a}))},
 youthAlbum:[],lineupPresets:[null,null,null],miniCupCompleted:[],
 expedition:{cleared:0,runs:0},
 hiredCoachIds:[defaultCoach.id],activeCoachId:defaultCoach.id,
 version:'1.0',schoolName:schoolName.trim()||'青禾中学',difficulty,year:1,week:1,actionPoints:weeklyAP,trainingPoints:30,funds:config.funds+(legacy?.funds??0),reputation:0,
 activeView:'galgame',selectedHeroineId:'lin_qingxia',formation:'4-4-2',lineupIds:[],benchIds:[],roster,
 facilities:config.facilities.map((facilityId,i)=>({facilityId,id:'initial-'+i,x:2+i*3,y:3,level:1})),
 sponsors:[],consumables:{},heroines:createHeroines(),leagueState:newLeague(1),cupBrackets:{city_cup:null,national_cup:null,world_cup:null},
 pendingMatch:null,pendingRecruit:null,clearedRivalIds:[],unlockedEndings:legacy?.unlockedEndings.slice()??[],unlockedCGs:legacy?.unlockedCGs.slice()??[],trophies:[],leaguePodium:false,graduationChoice:null,
 completed:false,playedThisWeek:false,badges:legacy?.badges.slice()??[],graduationScore:0,legacy:null,endings:null}
 hydrateRetentionOptions(state,options?.perks,options?.challenges,false)
 const perks=state.activePerks!
 state.funds=openingFunds(state.funds,perks,state.challengeModifiers)
 if(perks.includes('extra_tp'))state.trainingPoints+=60
 if(perks.includes('academic_floor'))for(const p of roster)p.academics=Math.min(100,p.academics+8)
 if(perks.includes('fan_kickstart')){
 state.clubCulture!.fans+=200
 state.clubCulture!.heat+=20
 }
 autoBestLineup(state)
 if(perks.includes('starter_sr_gk')){
 const slot=formations[state.formation].slots.findIndex(s=>s.position==='GK')
 const keeper=roster.find(p=>p.id===state.lineupIds[slot])!
 if(keeper.quality==='R')keeper.quality='SR'
 const cap=keeper.quality==='SSR'?120:100
 keeper.stats.gk=Math.min(cap,keeper.stats.gk+6)
 keeper.stats.defense=Math.min(cap,keeper.stats.defense+6)
 }
 state.matchRoles=autoAssignMatchRoles(state.roster,state.lineupIds)
 return state
}
