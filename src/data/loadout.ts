import type {Quality,Stat} from './players'

export const gearSlots = ['战靴','护具','腕带']
export interface ItemDefinition {
  id:string
  name:string
  quality:Quality
  kind:'gear'|'skill'
  stat:Stat
  bonus:number
  slot?:string
}

// Stable save IDs are independent of the translated names and display order.
const gear: [string,string,Stat,string][] = [
  ['boots','疾风战靴','speed','战靴'],
  ['pads','坚盾护腿','defense','护具'],
  ['band','耐力腕带','stamina','腕带'],
]
const skills: [string,Stat,string,string,string][] = [
  ['shot','shooting','推射','弧线兜射','凌空倒钩'],
  ['pass','passing','短传配合','直塞穿透','全场调度'],
  ['dash','speed','启动加速','变向突破','瞬步过人'],
  ['press','defense','贴身盯防','预判拦截','禁区封锁'],
  ['pace','stamina','呼吸节奏','长途奔袭','永动中场'],
  ['save','gk','稳健接球','飞身扑救','极限封门'],
]
export const items:ItemDefinition[] = []
for(const [i,quality] of (['R','SR','SSR'] as const).entries()){
  const bonus = [2,4,7][i]
  for(const [key,name,stat,slot] of gear){
    items.push({id:key+'-'+quality,kind:'gear',stat,slot,quality,bonus,name:['校队','精英','冠军'][i]+name})
  }
  for(const [key,stat,...names] of skills){
    items.push({id:key+'-'+quality,kind:'skill',stat,quality,bonus,name:names[i]})
  }
}
