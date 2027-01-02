import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {Crosshair,Minus,Plus,Hammer,Move,ArrowUp,Trash2,ClipboardList,Sparkles} from 'lucide-react'
import {demolishFacility,detectActiveCombos,facilityDefinition,moveFacility,occupiedCells,purchaseFacility,upgradeFacility} from '../engine/campusEngine'
import {findCampusEvent} from '../engine/campusEventsEngine'
import {combos,type Combo} from '../data/combos'
import {facilityBaseUpkeep,facilityWeeklyUpkeep,weeklyBudget} from '../engine/managementEngine'
import {evaluateMissions} from '../engine/missionEngine'
import {HealthCapsules,type HealthProps} from './GalgameHubView'
import {passiveBonuses} from '../engine/heroineEngine'
import type {Point} from '../engine/campusPathfinding'
import {createCampus,placement,type Preview} from '../renderer/isoCampusCanvas'
import {CampusBuildModal,describeBonus} from './CampusBuildModal'
import {cash,playerName,percent,type PlayProps} from './ui'

export function CampusView({game:g,commit,inspect,openEvent,openMissions}:Omit<PlayProps,'close'> & HealthProps & {
  openEvent?:()=>void; openMissions?:()=>void
}){
  const canvas=useRef<HTMLCanvasElement>(null)
  const renderer=useRef<ReturnType<typeof createCampus>>()
  const [overview,setOverview]=useState(false)
  const [walker,setWalker]=useState<string>()
  const [banner,setBanner]=useState<Combo[]>([])
  const player=g.roster.find(p=>p.id===walker)
  const {bill,campus,weeksLeft}=weeklyBudget(g)
  const net=bill.income-bill.upkeep-bill.coachSalary
  const activeEvent=g.activeCampusEvent?findCampusEvent(g.activeCampusEvent.eventId):undefined
  const claimableMissions=evaluateMissions(g).claimableCount
  useEffect(()=>{
    if(!banner.length)return
    const timer=window.setTimeout(()=>setBanner([]),2500)
    return ()=>window.clearTimeout(timer)
  },[banner])
  useEffect(()=>{
    if(!walker)return
    const timer=window.setTimeout(()=>setWalker(undefined),3000)
    return ()=>window.clearTimeout(timer)
  },[walker,g.week])
  const [build,setBuild]=useState(false)
  const [zoom,setZoom]=useState(1)
  const [selected,setSelected]=useState<string>()
  const [preview,setPreview]=useState<Preview>()
  const suggested=useRef<Preview>()
  const [locked,setLocked]=useState(false)
  const [remove,setRemove]=useState(false)
  const f=g.facilities.find(p=>p.id===selected)
  const active=detectActiveCombos(g.facilities)
  const info=preview&&placement(g.facilities,preview)
  const definition=preview?facilityDefinition(preview.facilityId):f&&facilityDefinition(f.facilityId)
  const price=(base:number)=>Math.round(base*(1-passiveBonuses(g).discount))
  const handler=useRef<(p:Point,click:boolean)=>void>(()=>{})
  useLayoutEffect(()=>{
    const view=createCampus(canvas.current!,(p,click)=>handler.current(p,click),setZoom,id=>{
      setWalker(id);setSelected(undefined);setOverview(false)
    })
    renderer.current=view
    return ()=>view.destroy()
  },[])
  useLayoutEffect(()=>{
    handler.current=(p,click)=>{
      if(preview){
        if(click||!locked){setPreview({...preview,...p});setLocked(click)}
      }else if(click){
        setWalker(undefined);setOverview(false)
        setRemove(false)
        setSelected(g.facilities.find(t=>occupiedCells(t).some(c=>c.x===p.x&&c.y===p.y))?.id)
      }
    }
    renderer.current?.update({placed:g.facilities,selected,preview,roster:g.roster,lineup:g.lineupIds})
  },[g.facilities,g.roster,g.lineupIds,preview,selected,locked])
  function purchase(facilityId:string){
    const after=commit(s=>purchaseFacility(s,facilityId),facilityDefinition(facilityId).name+'已自动摆放')
    if(!after)return
    const plot=after.facilities.at(-1)!
    const result=placement(g.facilities,plot)
    setBuild(false);setOverview(false);setWalker(undefined);setRemove(false)
    setSelected(plot.id)
    renderer.current?.focusFacility(plot)
    renderer.current?.celebrate(plot,result.links)
    setBanner(result.combos)
  }
  function beginMove(p:Preview){
    setOverview(false);setWalker(undefined)
    suggested.current=p
    setBuild(false);setRemove(false);setPreview(p);setLocked(false)
    renderer.current?.reset()
  }
  function confirm(){
    if(!preview?.moving)return
    const {x,y,moving}=preview
    const after=commit(s=>moveFacility(s,moving,x,y),'已搬迁')
    if(after){
      const plot=after.facilities.find(p=>p.id===moving)!
      setSelected(plot.id);setPreview(undefined)
      renderer.current?.celebrate(plot,info?.links)
      setBanner(info?.combos??[])
    }
  }
  return <section className="campus">
    <div className="row map-head">
      <button className="soft overview-toggle" aria-expanded={overview} onClick={()=>{setWalker(undefined);setOverview(!overview)}}>校园总览 {overview?'−':'+'}</button>
      {activeEvent&&openEvent&&<button className="event-alert compact" onClick={openEvent}><Sparkles/>突发事件</button>}
      {openMissions&&<button className={claimableMissions?'gold':'soft'} onClick={openMissions}><ClipboardList/>委托{claimableMissions>0?` (${claimableMissions})`:''}</button>}
      <div className="combo-list">{active.length?active.map(c=><span className="badge gold" key={c.id}>{c.name}</span>):'12 × 12　点击设施进行管理'}</div>
      <button aria-label="缩小" onClick={()=>renderer.current?.zoomBy(.85)}><Minus/></button>{percent(zoom)}
      <button aria-label="放大" onClick={()=>renderer.current?.zoomBy(1.18)}><Plus/></button>
      <button aria-label="自动居中" onClick={()=>renderer.current?.reset()}><Crosshair/></button>
    </div>
    {overview&&<aside className="glass campus-drawer">
      <h3>本周预计净收支　{cash(net)}</h3>
      <small>收入 {cash(bill.income)} · 维护 {cash(bill.upkeep)} · 薪资 {cash(bill.coachSalary)}</small>
      <small>{weeksLeft?'距月结 '+weeksLeft+' 周':'本周末月结'} · 已激活相性 {active.length} / {combos.length}</small>
      <p>训练点 +{campus.trainingPoints} · 恢复 +{campus.recovery} · 每周学业 +{campus.study}</p>
      <small>{describeBonus({...campus,trainingPoints:0,recovery:0,study:0})}</small>
      <HealthCapsules game={g} inspect={inspect}/>
    </aside>}
    {player&&<button className="glass walker-note" onClick={()=>inspect(player.id)}>
      #{g.roster.indexOf(player)+1} {playerName(player)} · {player.position}
      <small>疲劳 {player.fatigue} · 学业 {player.academics} · 查看名册</small>
    </button>}
    {banner.length>0&&<button className="combo-banner" onClick={()=>setBanner([])}>
      {banner.map(c=><span key={c.id}>相性达成 · {c.name}<small>{describeBonus(c.bonus)}</small></span>)}
    </button>}
    <canvas ref={canvas} aria-label="校园地图，拖动平移，滚轮或双指缩放"
      onPointerLeave={e=>{
        if(e.pointerType==='mouse'&&preview&&!locked)setPreview(suggested.current)
      }}/>
    <div className="map-tools glass row">
      {preview&&info&&definition?<>
        <div><b>{definition.name} · 搬迁</b>
          <small>{!info.valid?'地块冲突或越界':info.combos.map(c=>c.name).join(' / ')||'点选地块调整位置'}</small></div>
        {suggested.current&&preview!==suggested.current&&<button onClick={()=>{setPreview(suggested.current);setLocked(true)}}>原位置</button>}
        <button onClick={()=>setPreview(undefined)}>取消</button>
        <button className="primary" disabled={!info.valid} onClick={confirm}>确认搬迁</button>
      </>:<>
        <button className="primary" onClick={()=>setBuild(true)}><Hammer/>建造</button>
        {f&&definition&&<>
          <div className="facility-detail"><b>{definition.name} Lv.{f.level} · 维护 {cash(facilityBaseUpkeep(g,definition.upkeep,f.level))}/周
            {g.week===25&&' · 本周检修 '+cash(facilityWeeklyUpkeep(g,definition.upkeep,f.level))}</b>
            <small>{describeBonus(definition.bonus,f.level)}
              {definition.cost>0&&f.level<3&&' → Lv.'+(f.level+1)+' '+describeBonus(definition.bonus,f.level+1)}</small>
            {combos.filter(c=>c.requires.some(id=>id===f.facilityId)).map(c=>
              <small key={c.id} className={active.includes(c)?'active-link':'potential-link'}>
                {c.name} · {active.includes(c)?'已激活 '+describeBonus(c.bonus):
                  '需连通 '+c.requires.filter(id=>id!==f.facilityId).map(id=>facilityDefinition(id).name).join('、')}
              </small>)}
          </div>
          {remove?<><button onClick={()=>setRemove(false)}>取消</button>
            <button className="danger" onClick={()=>{if(commit(s=>demolishFacility(s,f.id),'已拆除'))setSelected(undefined)}}>确认拆除 · 返还 {cash(Math.floor(definition.cost*.25))}</button>
          </>:<>
            <button onClick={()=>beginMove({x:f.x,y:f.y,moving:f.id,facilityId:f.facilityId})}><Move/>搬迁</button>
            {!!definition.cost&&<button disabled={f.level===3||price(definition.cost*f.level*.75)>g.funds} onClick={()=>{
              if(commit(s=>upgradeFacility(s,f.id),'升级成功'))renderer.current?.celebrate(f)
            }}><ArrowUp/>{f.level===3?'满级':'升级 '+cash(price(definition.cost*f.level*.75))}</button>}
            <button onClick={()=>setRemove(true)}><Trash2/>拆除</button>
          </>}
        </>}
      </>}
    </div>
    {build&&<CampusBuildModal game={g} close={()=>setBuild(false)} purchase={purchase}/>}
  </section>
}
