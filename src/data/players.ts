import type { FormState } from './persona'

export const statKeys = ['shooting','passing','speed','defense','stamina','gk'] as const
export type Stat=typeof statKeys[number]
export type Stats=Record<Stat,number>
export type Position='GK'|'DF'|'MF'|'FW'
export type Quality='R'|'SR'|'SSR'
export type Grade=1|2|3
export type AwakeningId='lethal_ace'|'maestro'|'speedster'|'iron_captain'|'iron_lung'|'guardian_wall'
export const priorities:Record<Position,Stat[]> = {
 GK:['gk','defense','speed'], DF:['defense','stamina','speed'], MF:['passing','stamina','defense'], FW:['shooting','speed','passing']
}
export interface Player {
 jerseyNumber?:number; form?:FormState; inheritedFrom?:string
 loadout?:string[]
 id:string; name:string; isProtagonist?:boolean; isHiddenHuaTangtang?:boolean; allPositionMastery?:boolean
 position:Position; secondaryPosition?:Position; awakening?:AwakeningId
 quality:Quality; grade:Grade; level:number; exp:number; growthPoints:number
 stats:Stats; academics:number; suspendedWeeks:number; injuryWeeks:number; fatigue:number; morale:number; traits:string[]; portraitId:string
}
export function mapStats(fn:(k:Stat,i:number)=>number):Stats{
 return Object.fromEntries(statKeys.map((k,i)=>[k,fn(k,i)])) as Stats
}
export function makePlayer(id:string,name:string,position:Position,base:number,seed:number,quality:Quality='R',grade:Grade=1):Player{
 const stats=mapStats((k,i)=>{
 const rank=priorities[position].indexOf(k)
 return Math.min(100,base+(rank<0?0:14-rank*4)+(seed*13+i*7)%9)
 })
 return {id,name,position,quality,grade,stats,level:1,exp:0,growthPoints:0,academics:65+seed%21,suspendedWeeks:0,injuryWeeks:0,fatigue:0,morale:65,traits:[],portraitId:String(1+seed%24).padStart(2,'0')}
}
