import {useMemo,useState} from 'react'
import {Sparkles} from 'lucide-react'
import {combos} from '../data/combos'
import type {Bonuses} from '../data/facilities'
import {assetManifest,assetSources} from '../data/assetManifest'
import {detectActiveCombos,facilityDefinition,getFacilityComboOpportunities} from '../engine/campusEngine'
import {passiveBonuses} from '../engine/heroineEngine'
import {facilityBaseUpkeep,facilityWeeklyUpkeep} from '../engine/managementEngine'
import {ArtImage} from '../renderer/ArtImage'
import {cash,percent,Modal,Tabs,labels,type PlayProps} from './ui'

const tabs={all:'全部',football:'足球训练',fitness:'体能康复',life:'校园生活',support:'学业后勤',book:'相性图鉴'}
const bonusLabels={...labels,academics:'考试',tactics:'战术',injuryReduction:'伤病减免',practiceDiscount:'约赛折扣',
  reputation:'人气加成',study:'每周学业',recovery:'恢复',popularity:'每周人气',income:'周收入',monthlyBonus:'月补贴',trainingPoints:'训练点',satisfaction:'满意度'}
export function describeBonus(bonus:Partial<Bonuses>,level=1){
  return (Object.keys(bonus) as (keyof Bonuses)[]).filter(k=>bonus[k]).map(k=>{
    const n=bonus[k]!*level
    return bonusLabels[k]+' +'+(['shooting','passing','speed','defense','stamina','gk','tactics','injuryReduction','practiceDiscount','reputation','monthlyBonus'].includes(k)?percent(n):n)
  }).join(' · ')
}

export function CampusBuildModal({game:g,close,purchase}:Omit<PlayProps,'commit'>&{purchase:(facilityId:string)=>void}){
  const [tab,setTab]=useState<keyof typeof tabs>('all')
  const list=useMemo(()=>getFacilityComboOpportunities(g.facilities),[g.facilities])
  const active=detectActiveCombos(g.facilities)
  const discount=passiveBonuses(g).discount
  return <Modal title="校园建设" close={close} tools={<small>{cash(g.funds)} · 优惠 {percent(discount)}</small>}>
    <Tabs tabs={tabs} value={tab} change={setTab}/>
    {tab==='book'?<>
      <p>三栋设施沿边相连即可激活，同一相性只计一次。已激活 {active.length} / {combos.length}</p>
      <div className="cards">{combos.map(c=><article key={c.id} className={'card '+(active.includes(c)?'highlight':'')}>
        <h3>{c.name}{active.includes(c)&&' · 已激活'}</h3>
        {c.requires.map(id=>facilityDefinition(id).name).join(' + ')}
        <small>{describeBonus(c.bonus)}</small>
      </article>)}</div>
    </>:<div className="cards">{list.filter(e=>tab==='all'||e.facility.category===tab).map(({facility:f,best})=>{
      const cost=Math.round(f.cost*(1-discount))
      const matches=best?.combos??[]
      const reason=!best?'连续空地不足':cost>g.funds?'经费不足':g.completed?'已毕业':''
      return <button key={f.id} className={'card build '+(matches.length?'highlight':'')} disabled={!!reason}
        onClick={()=>purchase(f.id)}>
        <div className="row"><ArtImage sources={assetSources(assetManifest.facilities[f.id])}/>
          <div><h3>{f.name}</h3><small>{f.width} × {f.height}　维护 {cash(facilityBaseUpkeep(g,f.upkeep,1))}/周
            {g.week===25&&' · 本周检修 '+cash(facilityWeeklyUpkeep(g,f.upkeep,1))}</small></div>
        </div>
        {!!matches.length&&<b className="badge gold"><Sparkles/>{matches.map(c=>c.name).join(' / ')}</b>}
        <span>{describeBonus(f.bonus)}</span>
        <b>{cash(cost)} · {reason||'购买并自动摆放'}</b>
      </button>
    })}</div>}
  </Modal>
}
