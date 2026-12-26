import {useState} from 'react'
import {Backpack,Hammer,Sparkles,WandSparkles} from 'lucide-react'
import {autoEquipPlayer,equip,gearSlots,items,loadoutResonance,skillLimit,unequip,type ItemDefinition as Item} from '../engine/loadout'
import type {Player} from '../engine/types'
import {labels,playerName,type PlayProps} from './ui'
import type {WorkshopTab} from './WorkshopModal'

type LoadoutProps=Pick<PlayProps,'game'|'commit'> & {
  p:Player
  kind:Item['kind']
  worn:Item[]
  openWorkshop?:(tab?:WorkshopTab)=>void
}

const effect=(item:Item)=>labels[item.stat]+' +'+item.bonus

function ItemName({item}:{item:Item}){
  return <strong><em data-rarity={item.quality}>{item.quality}</em>{item.name}</strong>
}

export function Loadout({p,kind,worn,game,commit,openWorkshop}:LoadoutProps){
  const [target,setTarget]=useState('')
  const gear=kind==='gear'
  const slots=gear?gearSlots:Array.from({length:skillLimit(p.quality)},(_,i)=>'技能 '+(i+1))
  const full=!gear&&worn.length===slots.length
  const stock=items.filter(item=>item.kind===kind&&game.inventory[item.id]>0)
  const res=loadoutResonance(p)
  const wornGearSlots=new Set((p.loadout??[]).map(id=>items.find(it=>it.id===id)).filter(it=>it?.kind==='gear').map(it=>it!.slot))
  const missingSlots=gearSlots.filter(slot=>!wornGearSlots.has(slot))
  const nextHint=gear
    ? (!res.gearSet
      ? `三件套共鸣：再装备「${missingSlots.join('、')}」即可激活全属性 +1～+4`
      : res.gearSet.tier==='SSR'
        ? '已达成最高阶冠军三件套：全属性 +4，比赛体力消耗 -8%'
        : `当前已激活「${res.gearSet.name}」，3 件全部换为更高品质可升阶`)
    : '同属性装配 2 / 3 种不同品质技能，可额外触发「专精 II (+2)」/「大成 III (+5)」共鸣。'
  function takeOff(item:Item){
    if(commit(s=>unequip(s,p.id,item.id),item.name+' 已放回球队背包'))setTarget('')
  }
  function putOn(item:Item){
    if(commit(s=>equip(s,p.id,item.id,full?target:undefined),playerName(p)+' 已装备'+item.name))setTarget('')
  }
  return <>
    <div className="row wrap loadout-actions">
      <button className="soft" disabled={game.completed} onClick={()=>{
        if(commit(s=>{autoEquipPlayer(s,p.id)},playerName(p)+' 已完成单人一键配装'))setTarget('')
      }}><WandSparkles/>为{playerName(p)}一键配装</button>
      {openWorkshop&&<button className="gold" onClick={()=>openWorkshop('craft')}><Hammer/>装备工坊与图鉴</button>}
    </div>
    <div className="resonance-box">
      <div className="row wrap">
        <span className="resonance-title"><Sparkles/> 共鸣状态</span>
        {res.gearSet&&<span className="resonance-pill" data-rarity={res.gearSet.tier}>
          {res.gearSet.name} · 全属性 +{res.gearSet.allStatBonus}{res.gearSet.staminaSaveRate?' · 体力消耗 -8%':''}
        </span>}
        {res.skillMasteries.map(m=><span className="resonance-pill" key={m.stat} data-rarity={m.tier===3?'SSR':'SR'}>
          {m.name} (+{m.bonus})
        </span>)}
        {res.activeCount===0&&<small>尚未激活共鸣</small>}
      </div>
      <small>{nextHint}</small>
    </div>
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
