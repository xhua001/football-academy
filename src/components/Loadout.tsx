import {useState} from 'react'
import {Backpack} from 'lucide-react'
import {equip,gearSlots,items,skillLimit,unequip,type ItemDefinition as Item} from '../engine/loadout'
import type {Player} from '../engine/types'
import {labels,type PlayProps} from './ui'

type LoadoutProps=Pick<PlayProps,'game'|'commit'> & {
  p:Player
  kind:Item['kind']
  worn:Item[]
}

const effect=(item:Item)=>labels[item.stat]+' +'+item.bonus

function ItemName({item}:{item:Item}){
  return <strong><em data-rarity={item.quality}>{item.quality}</em>{item.name}</strong>
}

export function Loadout({p,kind,worn,game,commit}:LoadoutProps){
  const [target,setTarget]=useState('')
  const gear=kind==='gear'
  const slots=gear?gearSlots:Array.from({length:skillLimit(p.quality)},(_,i)=>'技能 '+(i+1))
  const full=!gear&&worn.length===slots.length
  const stock=items.filter(item=>item.kind===kind&&game.inventory[item.id]>0)
  function takeOff(item:Item){
    if(commit(s=>unequip(s,p.id,item.id),item.name+' 已放回球队背包'))setTarget('')
  }
  function putOn(item:Item){
    if(commit(s=>equip(s,p.id,item.id,full?target:undefined),p.name+' 已装备'+item.name))setTarget('')
  }
  return <>
    <small>{gear?'每个部位可穿戴一件，换下的装备自动放回背包。':
      '被动技能在比赛和探险中生效，不占特技位。R 可装 3 个，SR 可装 5 个，SSR 可装 10 个。'}</small>
    <div className="loadout-grid">
      {slots.map((slot,i)=>{
        const item=gear?worn.find(t=>t.slot===slot):worn[i]
        return item?<div key={slot} className="loadout-slot" data-rarity={item.quality}>
          <div><ItemName item={item}/><small>{slot} · {effect(item)}</small></div>
          <button onClick={()=>takeOff(item)} aria-label={'卸下'+item.name}>卸下</button>
        </div>:<div key={slot} className="loadout-empty">{slot} · 空</div>
      })}
    </div>
    <h3 className="row"><Backpack/>球队背包 · {gear?'装备':'技能'}</h3>
    <small>{!stock.length&&'暂无可用物品。'}可从「部室经营 → 社团活动 → 户外探险」获取。</small>
    {full&&stock.length>0&&<label className="row wrap">技能栏已满
      <select value={target} onChange={e=>setTarget(e.target.value)} aria-label="选择要替换的技能">
        <option value="">选择要替换的技能</option>
        {worn.map(item=><option key={item.id} value={item.id}>{item.quality} {item.name} · {effect(item)}</option>)}
      </select>
    </label>}
    <div className="loadout-grid">
      {stock.map(item=>{
        const used=worn.some(t=>t.id===item.id)
        const old=gear?worn.find(t=>t.slot===item.slot):worn.find(t=>t.id===target)
        const action=used?'已装备':full||old?'替换':'装备'
        return <button key={item.id} className="loadout-option" data-rarity={item.quality}
          disabled={used||(full&&!target)} onClick={()=>putOn(item)}>
          <div><ItemName item={item}/><small>{item.slot??'技能'} · {effect(item)} · 剩余 {game.inventory[item.id]}</small>
            {!used&&old&&<small>换下 {old.name} · {effect(old)}</small>}
          </div>
          <b>{action}</b>
        </button>
      })}
    </div>
  </>
}
