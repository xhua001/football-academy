import {items} from '../data/loadout'
import type {GameState,Player,Quality,Rng} from './types'
export {items,gearSlots,type ItemDefinition} from '../data/loadout'

const definitions = new Map(items.map(item=>[item.id,item]))
export const skillLimit = (q:Quality)=>({R:3,SR:5,SSR:10})[q]
export const starterInventory = ():Record<string,number>=>({'boots-R':1,'shot-R':1,'pass-R':1})

export function pickLoot(quality:Quality,rng:Rng){
  const pool = items.filter(item=>item.quality===quality)
  return pool[Math.min(pool.length-1,Math.floor(rng()*pool.length))]
}

export function grantLoot(s:GameState,quality:Quality,rng:Rng){
  const item = pickLoot(quality,rng)
  addToBag(s,item.id)
  return item
}

function addToBag(s:GameState,id:string){
  s.inventory[id]=(s.inventory[id]??0)+1
}

function member(s:GameState,id:string){
  const p=s.roster.find(p=>p.id===id)
  if(!p||s.completed)throw new Error('队员不在队中或已毕业')
  return p
}

export function equip(s:GameState,playerId:string,itemId:string,replaceId?:string){
  const p=member(s,playerId)
  const item=definitions.get(itemId)
  const held=p.loadout??[]
  if(!item||!(s.inventory[itemId]>0))throw new Error('背包中没有该物品')
  if(held.includes(itemId))throw new Error('已装配，不可重复')
  const skills=held.filter(id=>definitions.get(id)?.kind==='skill')
  if(item.kind==='gear'){
    const previous=held.find(id=>definitions.get(id)?.slot===item.slot)
    if(replaceId!==undefined&&replaceId!==previous)throw new Error('原装备已变更')
    replaceId=previous
  }else if(replaceId!==undefined){
    if(!skills.includes(replaceId))throw new Error('请选择已装备的技能')
  }else if(skills.length>=skillLimit(p.quality)){
    throw new Error('技能栏已满，请先选择要替换的技能')
  }
  // Validate everything before transferring ownership between player and bag.
  if(replaceId!==undefined)addToBag(s,replaceId)
  p.loadout=replaceId===undefined?[...held,itemId]:held.map(id=>id===replaceId?itemId:id)
  if(--s.inventory[itemId]===0)delete s.inventory[itemId]
}

export function unequip(s:GameState,playerId:string,itemId:string){
  const p=member(s,playerId)
  if(!p.loadout?.includes(itemId))throw new Error('该物品未装配')
  addToBag(s,itemId)
  p.loadout=p.loadout.filter(id=>id!==itemId)
  if(!p.loadout.length)delete p.loadout
}

export function returnLoadout(s:GameState,p:Player){
  for(const id of p.loadout??[])addToBag(s,id)
  delete p.loadout
}

/** Derive bonuses without writing into training stats or the next generation's genes. */
export function equippedPlayer(p:Player):Player{
  if(!p.loadout?.length)return p
  const stats={...p.stats}
  for(const id of p.loadout){
    const item=definitions.get(id)
    if(item)stats[item.stat]+=item.bonus
  }
  return {...p,stats}
}

// A loaded item already belongs to the player. Do not deduct it from stock again.
export function hydrateLoadouts(s:GameState,inventory:unknown){
  if(inventory && typeof inventory==='object' && !Array.isArray(inventory)){
    s.inventory={}
    for(const [id,n] of Object.entries(inventory)){
      if(definitions.has(id)&&Number.isSafeInteger(n)&&n>0)s.inventory[id]=n
    }
  }
  for(const p of s.roster){
    const slots=new Set<string>()
    let skills=0
    const held:string[]=[]
    for(const id of new Set(p.loadout)){
      const item=definitions.get(id)
      if(!item)continue
      if(item.slot?slots.has(item.slot):skills>=skillLimit(p.quality)){
        addToBag(s,id)
        continue
      }
      if(item.slot)slots.add(item.slot)
      else skills++
      held.push(id)
    }
    if(held.length)p.loadout=held
    else delete p.loadout
  }
}
