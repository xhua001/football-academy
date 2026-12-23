import {describe,expect,it} from 'vitest'
import {makePlayer} from '../src/data/players'
import {generateRivalSquad,rivals} from '../src/data/rivals'
import {equip,equippedPlayer,grantLoot,items,skillLimit,unequip} from '../src/engine/loadout'
import {createMatch,effectiveLineup} from '../src/engine/matchEngine'
import {createInitialGameState,effectiveStats} from '../src/engine/protagonist'
import {migrateGameState,serializeGameState} from '../src/engine/saveManager'
import {advanceWeek,recruitPlayerFromOffer,schedulePracticeMatch} from '../src/engine/seasonEngine'
import {useConsumable} from '../src/engine/progressionEngine'

const fresh=()=>createInitialGameState('normal','明德中学','江山','FW')
const reload=(s:ReturnType<typeof fresh>)=>migrateGameState(serializeGameState(s))
const skills=items.filter(t=>t.kind==='skill').map(t=>t.id)

describe('球员装配和球队库存',()=>{
  it.each([['R',3],['SR',5],['SSR',10]] as const)('%s 的 %i 个技能位和三个装备位各自独立',(q,limit)=>{
    const s=fresh(),p=s.roster[0]
    p.quality=q
    p.traits=['finisher','playmaker']
    expect(skillLimit(q)).toBe(limit)
    s.inventory=Object.fromEntries(items.map(t=>[t.id,2]))
    for(const id of ['boots-R','pads-SR','band-SSR',...skills.slice(0,limit)])equip(s,p.id,id)
    expect(p.loadout).toHaveLength(3+limit)
    const before=structuredClone(s)
    expect(()=>equip(s,p.id,skills[0])).toThrow()
    expect(()=>equip(s,p.id,skills[limit])).toThrow()
    expect(()=>equip(s,p.id,skills[limit],'boots-R')).toThrow()
    expect(()=>equip(s,p.id,'boots-SSR','pads-SR')).toThrow()
    expect(s).toEqual(before)
    equip(s,p.id,skills[limit],skills[0])
    equip(s,p.id,'boots-SSR')
    expect(s.inventory[skills[0]]).toBe(2)
    expect(s.inventory['boots-R']).toBe(2)
    expect(p.loadout).toHaveLength(3+limit)
    expect(reload(s)).toEqual(s)
  })

  it('加成进入首发与开赛快照，卸下后基础值不变，重读空背包不发新物品',()=>{
    const s=fresh(),p=s.roster[0]
    const base=structuredClone(p.stats)
    schedulePracticeMatch(s,rivals.find(r=>r.tier==='practice')!.id)
    const before=createMatch(s)
    for(const id of Object.keys(s.inventory))equip(s,p.id,id)
    expect(reload(s).inventory).toEqual({})
    expect(effectiveStats(p,p.position).speed).toBe(base.speed+2)
    const after=createMatch(s)
    const speed=(m:typeof after)=>effectiveLineup(m).find(t=>t.id===p.id)!.stats.speed
    expect(speed(after)).toBeGreaterThan(speed(before))
    for(const id of [...p.loadout!])unequip(s,p.id,id)
    expect(()=>unequip(s,p.id,'shot-R')).toThrow()
    expect(speed(after)).toBeGreaterThan(speed(before))
    expect(speed(createMatch(s))).toBe(speed(before))
    expect(p.stats).toEqual(base)
    expect(s.inventory).toEqual(fresh().inventory)
  })

  it('升品立即扩容，旧特技保持独立，探险掉落可入库和装配',()=>{
    const s=fresh(),p=s.roster[0]
    s.consumables.feast_sr=1
    useConsumable(s,'feast_sr',p.id)
    expect(skillLimit(p.quality)).toBe(5)
    for(const q of ['R','SR','SSR'] as const){
      for(const roll of [0,.999]){
        const item=grantLoot(s,q,()=>roll)
        expect(item.quality).toBe(q)
        equip(s,p.id,item.id)
      }
    }
    expect(equippedPlayer(p).stats.gk).toBe(p.stats.gk+13)
    expect(equippedPlayer(p).stats.speed).toBe(p.stats.speed+7)
    expect(p.traits).toEqual([])
  })

  it('学年交替与满员替换退还离队者物品，失败替换不退还',()=>{
    const s=fresh()
    const senior=s.roster.find(p=>p.grade===3)!
    const chooseParty=(id:string)=>[id,...s.roster.filter(p=>p.id!==id).slice(0,4).map(p=>p.id)]
    s.expedition={cleared:7,runs:10,partyIds:chooseParty(senior.id)}
    equip(s,senior.id,'shot-R')
    equip(s,'captain','boots-R')
    s.week=52
    advanceWeek(s)
    expect(reload(s).expedition).toEqual({cleared:7,runs:10,partyIds:null})
    expect(s.inventory['shot-R']).toBe(1)
    expect(s.inventory['boots-R']).toBeUndefined()
    while(s.roster.length<28)s.roster.push(makePlayer('reserve'+s.roster.length,'替补','GK',35,1))
    const outgoing=s.roster[1]
    s.expedition.partyIds=chooseParty(outgoing.id)
    equip(s,outgoing.id,'shot-R')
    const rivalId='school_league_1'
    const candidates=generateRivalSquad(rivalId).slice(0,3)
    s.pendingRecruit={tier:'school_league',rivalId,candidates}
    expect(()=>recruitPlayerFromOffer(s,candidates[0].id,'captain')).toThrow()
    expect(s.expedition.partyIds).toContain(outgoing.id)
    expect(s.inventory['shot-R']).toBeUndefined()
    recruitPlayerFromOffer(s,candidates[0].id,outgoing.id)
    expect(s.expedition.partyIds).toBeNull()
    expect(s.inventory['shot-R']).toBe(1)
    expect(s.roster[0].loadout).toEqual(['boots-R'])
    expect(reload(s)).toEqual(s)
  })

  it('兼容没有新字段的存档，异常库存和槽位只修复一次',()=>{
    const raw={roster:fresh().roster,week:4,actionPoints:1}
    const old=migrateGameState(raw)
    expect(old.inventory).toEqual(fresh().inventory)
    expect(old.expedition).toEqual({cleared:0,runs:0})
    raw.roster[0].loadout=['boots-R','boots-R','boots-SR','unknown',...skills.slice(0,4)]
    const fixed=migrateGameState({...raw,inventory:{'band-R':-1,missing:1},expedition:{cleared:999,runs:-9}})
    expect(fixed.roster[0].loadout).toEqual(['boots-R',...skills.slice(0,3)])
    expect(fixed.inventory).toEqual({'boots-SR':1,[skills[3]]:1})
    expect(fixed.expedition).toEqual({cleared:12,runs:12})
    expect(reload(fixed)).toEqual(fixed)
    expect(raw.roster[0].loadout).toHaveLength(8)
  })
})
