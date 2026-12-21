import {useRef,useState} from 'react'
import {calendar,roundWeeks} from '../data/calendar'
import {rivals} from '../data/rivals'
import {bookPracticeForWeek,cancelBookedPractice,officialWeek,practiceFee} from '../engine/seasonEngine'
import {homeId} from '../engine/tournaments'
import type {CupTier,GameState,Grade} from '../engine/types'
import {cash,gradeNames,Modal,rivalName,Tabs,tiers,type PlayProps} from './ui'

const tabs={...tiers,practice:'日历式约赛'}
const opponents=rivals.filter(r=>r.tier==='practice')
const months=Array.from({length:12},(_,i)=>{
  const month=(8+i)%12+1
  const slots=calendar.filter(w=>w.month===month)
  const events=[...new Set(slots.flatMap(w=>w.events))]
  return {month,slots,events}
})
const qualification={city_cup:'学校联赛前两名晋级',national_cup:'城市赛冠亚军晋级',world_cup:'高二全国赛四强或高三全国赛冠军获邀'}

function Bracket({game:g,tier}:{game:GameState;tier:CupTier}){
  const tree=g.cupBrackets[tier]
  const weeks=roundWeeks[tier]
  return <>
    <p>{qualification[tier]} · 单败淘汰　{!tree?'尚未取得参赛资格':''}</p>
    <div className="bracket">
      {[...weeks,0].map((week,i)=>{
        const size=2**(weeks.length-i)
        const round=tree?.rounds[i]
        return <section key={i}>
          <h3>{week?'第 '+week+' 周 · '+(size===2?'决赛':size+' 强'):'冠军'}</h3>
          <div>{Array.from({length:Math.max(1,size/2)},(_,j)=><article key={j}>
            {Array.from({length:Math.min(2,size)},(_,k)=>{
              const id=round?.[j*2+k]
              const won=id&&(tree?.rounds[i+1]?.includes(id)||tree?.champion===id)
              return <span className={id===homeId?'mine':''} key={k}>{won&&'✓ '}{id===homeId?g.schoolName:id?rivalName(id):'待定'}</span>
            })}
          </article>)}</div>
        </section>
      })}
    </div>
  </>
}

function PracticeCalendar({game:g,commit,lineup}:Omit<PlayProps,'close'> & {lineup:()=>void}){
  const [year,setYear]=useState<Grade>(g.year)
  const [week,setWeek]=useState(g.week)
  const [rank,setRank]=useState(0)
  const [showCleared,setShowCleared]=useState(false)
  const [choice,setChoice]=useState('')
  const editor=useRef<HTMLElement>(null)
  const month=calendar[week-1].month
  const cleared=new Set(g.clearedRivalIds)
  const filtered=opponents.filter(r=>(!rank||r.rank===rank)&&(showCleared||!cleared.has(r.id)))
  const booking=(w:number)=>g.scheduledPractices.find(b=>b.year===year&&b.week===w)
  const now=(w:number)=>year===g.year&&w===g.week
  const past=(w:number)=>year<g.year||(year===g.year&&w<g.week)
  const booked=booking(week)
  const selected=filtered.find(r=>r.id===(choice||booked?.rivalId))
  const fee=selected?practiceFee(g,selected.rank):0
  function status(w:number){
    if(past(w))return '已过'
    if(officialWeek(w))return '正式赛占用'
    if(now(w))return g.playedThisWeek?'本周已完赛':g.pendingMatch?'本周待赛':'本周'
    return booking(w)?'已约':'可约'
  }
  function selectWeek(w:number){
    setWeek(w)
    setChoice('')
    const b=booking(w)
    if(b){
      setRank(0)
      if(cleared.has(b.rivalId))setShowCleared(true)
    }
  }
  function confirm(){
    if(!selected)return
    const next=commit(s=>bookPracticeForWeek(s,year,week,selected.id),
      gradeNames[year]+' · 第 '+week+' 周约战 '+selected.name)
    if(next&&now(week))lineup()
  }
  const locked=past(week)||officialWeek(week)||(now(week)&&(g.pendingMatch||g.playedThisWeek))
  return <div className="stack">
    <div className="row wrap year-picker">
      {([1,2,3] as const).map(y=><button key={y} aria-pressed={year===y} onClick={()=>{
        setYear(y);setWeek(y===g.year?g.week:1);setChoice('')
      }}>{gradeNames[y]}{y===g.year?' · 当前':''}</button>)}
      <span className="badge gold">练习赛制霸 {opponents.filter(r=>cleared.has(r.id)).length} / {opponents.length} 校</span>
      <small>胜后赚训练点、奖金和道具，不挖人</small>
    </div>
    <div className="academic-grid">{months.map(m=>{
      const old=m.slots.every(w=>past(w.week))
      const current=m.slots.some(w=>now(w.week))
      const tournament=m.slots.some(w=>officialWeek(w.week))
      return <button key={m.month} className={'month-tile'+(old?' elapsed':'')} aria-pressed={m.month===month}
        onClick={()=>{
          selectWeek(current?g.week:(m.slots.find(w=>booking(w.week))??m.slots.find(w=>!officialWeek(w.week))??m.slots[0]).week)
          requestAnimationFrame(()=>editor.current?.scrollIntoView({block:'nearest'}))
        }}>
        <span><b>{m.month} 月</b>{current?'本月':old?'已过':tournament?'有大赛':'可约'}</span>
        {m.events.map(e=><small key={e} className={/联赛|城市赛|全国赛|世界赛/.test(e)?'cup-event':''}>{e}</small>)}
        {m.slots.map(({week:w})=>{
          const id=booking(w)?.rivalId??(now(w)&&g.pendingMatch?.tier==='practice'?g.pendingMatch.rivalId:null)
          return id&&<small key={w} className="practice-tag">{w} 周 · {rivalName(id)}</small>
        })}
      </button>
    })}</div>
    <section ref={editor} className="card practice-editor">
      <h3>{gradeNames[year]} · {month} 月约赛 {booked&&' / 已约 '+rivalName(booked.rivalId)}</h3>
      <div className="row wrap">{months.find(m=>m.month===month)!.slots.map(({week:w})=>
        <button key={w} aria-pressed={w===week} onClick={()=>selectWeek(w)}>第 {w} 周 · {status(w)}</button>)}</div>
      <small>{calendar[week-1].events.join(' · ')||'日常训练'}　{locked?status(week)+'，请选择空闲周次':'每周一场，比赛周扣 1 AP 和当周约赛费，经费不足自动取消。'}</small>
      {!locked&&<>
        <div className="row wrap">{[0,1,2,3,4,5,6].map(t=><button key={t} aria-pressed={rank===t}
          onClick={()=>{setRank(t);setChoice('')}}>{t?'T'+t:'全梯队'}</button>)}
          <label className="row"><input type="checkbox" checked={showCleared} onChange={e=>setShowCleared(e.target.checked)}/>显示已制霸</label>
        </div>
        <div className="rival-picker">{filtered.map(r=><button key={r.id} aria-pressed={selected===r}
          onClick={()=>setChoice(r.id)}>{r.name}<small>T{r.rank} · 战力 {r.power}{cleared.has(r.id)&&' · 已制霸'}</small></button>)}
          {!filtered.length&&<small>没有符合条件的学校，试试显示已制霸。</small>}
        </div>
        <div className="row wrap">
          <b>{selected?selected.name+' · 预计 '+cash(fee):'请选择对手'}</b>
          <button className="primary" disabled={!selected||selected.id===booked?.rivalId||(now(week)&&(!g.actionPoints||fee>g.funds))}
            onClick={confirm}>{now(week)?'预约并前往布阵':booked?'更新预约':'确认预约'}</button>
          {booked&&<button className="danger" onClick={()=>{if(commit(s=>cancelBookedPractice(s,year,week),'已取消预约'))setChoice('')}}>取消预约</button>}
          {now(week)&&(!g.actionPoints||fee>g.funds)&&<small className="red">本周行动点或经费不足</small>}
        </div>
      </>}
    </section>
  </div>
}

export function ScheduleModal({game:g,commit,close,lineup}:PlayProps & {lineup:()=>void}){
  const [tab,setTab]=useState<keyof typeof tabs>('practice')
  const m=g.pendingMatch
  return <Modal title="赛程中心" close={close} tools={<small>第 {g.week} 周 · {g.actionPoints} AP</small>}>
    {m&&<button className="gold" onClick={lineup}>{tiers[m.tier]} · 对阵 {rivalName(m.rivalId)} · 前往布阵</button>}
    <Tabs tabs={tabs} value={tab} change={setTab}/>
    {tab==='practice'?<PracticeCalendar game={g} commit={commit} lineup={lineup}/>:tab==='school_league'?<>
      <p>六校单循环 · 前两名晋级城市赛</p>
      <table><thead><tr>{['排名','学校','已赛','进球','失球','净胜','积分'].map(t=><th key={t}>{t}</th>)}</tr></thead>
        <tbody>{g.leagueState.standings.map((s,i)=><tr className={s.id===homeId?'mine':''} key={s.id}>
          <td>{i+1}</td><td>{s.id===homeId?g.schoolName:rivalName(s.id)}</td><td>{s.played}</td><td>{s.goalsFor}</td><td>{s.goalsAgainst}</td><td>{s.goalsFor-s.goalsAgainst}</td><td>{s.points}</td>
        </tr>)}</tbody>
      </table>
      <div className="row wrap">{g.leagueState.fixtures.map((round,i)=><span key={i} className="badge">第 {roundWeeks.school_league[i]} 周 · {rivalName(round[0][1])}</span>)}</div>
    </>:<Bracket tier={tab} game={g}/>}
  </Modal>
}
