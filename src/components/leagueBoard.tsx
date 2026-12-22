import {useState} from 'react'
import {Award, Hand, Trophy} from 'lucide-react'
import {roundWeeks} from '../data/calendar'
import {ballScore, leagueLeaders, type LeaguePlayer} from '../engine/league'
import type {GameState} from '../engine/types'
import {gradeNames, rivalName, Tabs} from './ui'
import './league.css'

const school=(g:GameState,id:string)=>id==='home'?g.schoolName:rivalName(id)

export function LeagueAwards({game:g,year=g.year}:{game:GameState;year?:number}){
  const season=g.leagueBook?.[year]
  if(!season)return null
  const rank=season.standings.findIndex(t=>t.id==='home')+1
  const final=season.round===5
  const {ball,boot,glove}=leagueLeaders(season)
  const awards=[
    {label:'金球奖',icon:Trophy,p:ball,value:ball&&ballScore(ball)+' 分'},
    {label:'金靴奖',icon:Award,p:boot,value:boot&&boot.goals+' 球'},
    {label:'金手套奖',icon:Hand,p:glove,value:glove&&glove.cleanSheets+' 零封 · '+glove.saves+' 扑救'},
  ]
  return <section className="league-awards">
    <strong>{gradeNames[year]} · 联赛{final?'':'暂列'}第 {rank} 名　{final?'赛季颁奖':'三奖领跑者'}</strong>
    {season.firstRound>1&&<small>{season.firstRound>season.round?
      '旧档仅保留积分榜，暂无个人数据。':'旧档个人数据从第 '+season.firstRound+' 轮起统计。'}</small>}
    {season.players.length>0&&<div>{awards.map(({label,icon:Icon,p,value})=>
      <div key={label} className={p?.team==='home'?'ours':''}>
        <b><Icon size={16}/>{label}</b>
        <strong>{p?p.name:final?'空缺':'暂无'}</strong>
        {p&&<><small>{school(g,p.team)}</small><span>{value}</span></>}
      </div>)}</div>}
  </section>
}

const rankings={teams:'联赛排名',goals:'进球排名',keepers:'门将表现'}
export function LeagueBoard({game:g}:{game:GameState}){
  const [year,setYear]=useState<number>(g.year)
  const [tab,setTab]=useState<keyof typeof rankings>('teams')
  const season=g.leagueBook?.[year]
  const table=year===g.year?g.leagueState.standings:season!.standings
  const rows:LeaguePlayer[]=!season?[]:tab==='goals'?leagueLeaders(season).scorers:
    leagueLeaders(season).keepers
  const columns=tab==='teams'?['排名','学校','已赛','进球','失球','净胜','积分']:
    tab==='goals'?['排名','球员','学校','出场','分钟','进球']:['排名','球员','学校','分钟','扑救','零封']
  return <section className="league-board">
    <div className="row wrap">
      {[1,2,3].filter(y=>y===g.year||g.leagueBook?.[y]).map(y=>
        <button key={y} aria-pressed={year===y} onClick={()=>setYear(y)}>{gradeNames[y]}{y===g.year?' · 本季':''}</button>)}
      <small>六校单循环 · 已赛 {season?.round??0} / 5 轮 · 前两名晋级城市赛</small>
    </div>
    {season?<LeagueAwards game={g} year={year}/>:<p>首轮赛后更新三奖领跑者，第五轮结束时颁发金球奖、金靴奖和金手套奖。</p>}
    <Tabs tabs={rankings} value={tab} change={setTab}/>
    <div className="league-table">
      <table aria-label={rankings[tab]}>
        <thead><tr>{columns.map(t=><th key={t}>{t}</th>)}</tr></thead>
        {tab==='teams'?<tbody>{table.map((s,i)=><tr className={s.id==='home'?'mine':''} key={s.id}>
          <td>{season?i+1:'—'}</td><td>{school(g,s.id)}</td><td>{s.played}</td><td>{s.goalsFor}</td>
          <td>{s.goalsAgainst}</td><td>{s.goalsFor-s.goalsAgainst}</td><td>{s.points}</td>
        </tr>)}</tbody>:<tbody>{rows.map((p,i)=><tr key={p.team+'-'+p.id} className={p.team==='home'?'mine':''}>
          <td>{i+1}</td><td>{p.name}</td><td>{school(g,p.team)}</td>
          {tab==='goals'?<><td>{p.appearances}</td><td>{p.minutes}</td><td>{p.goals}</td></>:
            <><td>{p.keeperMinutes}</td><td>{p.saves}</td><td>{p.cleanSheets}</td></>}
        </tr>)}
          {!rows.length&&<tr><td colSpan={columns.length}>{tab==='goals'?'暂无进球记录':'暂无守门记录'}</td></tr>}
        </tbody>}
      </table>
    </div>
    <details><summary>排名与三奖评选规则</summary>
      <p>联赛依次比较积分、净胜球和进球数。金球奖按总分评选，每进一球 4 分，每次扑救 1 分，守完全场且零封 2 分，出场并获胜 1 分。</p>
      <p>金靴奖按进球数，同分时用时少者优先。金手套奖依次比较全场零封次数、扑救次数和守门分钟。仍相同则按联赛名次和球员编号排序。</p>
      <p>仅统计学校联赛。转学前后的个人成绩合并，球队进球归当场代表的学校。其他学校之间的进球归属与扑救由模拟产生。弃赛只计球队比分。</p>
    </details>
    {year===g.year&&<div className="row wrap">{g.leagueState.fixtures.map((round,i)=>
      <span key={i} className="badge">第 {roundWeeks.school_league[i]} 周 · {rivalName(round[0][1])}</span>)}</div>}
  </section>
}
