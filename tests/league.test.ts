import {describe,expect,it} from 'vitest'
import {generateRivalSquad} from '../src/data/rivals'
import {leagueLeaders} from '../src/engine/league'
import {createMatch,resolveKeyMoment,settleMatchResult,substitute,tickMatch} from '../src/engine/matchEngine'
import {createInitialGameState} from '../src/engine/protagonist'
import {migrateGameState,serializeGameState} from '../src/engine/saveManager'
import {advanceWeek,dismissRecruitOffer,forfeitPendingMatch,recruitPlayerFromOffer,schedulePracticeMatch} from '../src/engine/seasonEngine'
import {scheduleOfficialMatch} from '../src/engine/tournaments'
import type {GameState} from '../src/engine/types'

const roll=()=>.55
function start(){
  const s=createInitialGameState('normal','青禾中学','小林','FW')
  s.week=6
  scheduleOfficialMatch(s,roll)
  return s
}
function win(s:GameState){
  const m=createMatch(s,roll)
  m.finished=true
  m.homeGoals=2
  m.lineupIds.forEach(id=>{m.minutes[id]=90})
  m.keeperMinutes[m.lineupIds[0]]=90
  m.savesByPlayer[m.lineupIds[0]]=4
  m.events.push({minute:10,type:'goal',side:'home',playerId:'captain',text:''},
    {minute:80,type:'goal_machine',side:'home',playerId:'captain',text:''})
  settleMatchResult(s,m,roll)
  dismissRecruitOffer(s)
}

describe('校际联赛年度榜单与颁奖',()=>{
  it('金靴同球比较用时，金手套先看零封再看扑救，金球计入胜场',()=>{
    const s=start()
    win(s)
    const season=s.leagueBook![1]!
    const [keeper,other]=leagueLeaders(season).keepers
    const row={...keeper,goals:2,wins:1,minutes:90,cleanSheets:1,saves:0}
    const rival={...other,goals:2,wins:0,minutes:80,cleanSheets:0,saves:2}
    season.players=[row,rival]
    const result=leagueLeaders(season)
    expect(result.boot.id).toBe(rival.id)
    expect(result.glove.id).toBe(row.id)
    expect(result.ball.id).toBe(row.id)
    rival.cleanSheets=1
    expect(leagueLeaders(season).glove.id).toBe(rival.id)
    row.goals=rival.goals=0
    expect(leagueLeaders(season).boot).toBeUndefined()
  })

  it('五轮累计所有学校进球，三奖与晋级共存，跨年只读回顾',()=>{
    const s=start()
    for(let round=1;round<=5;round++){
      expect(s.pendingMatch?.round).toBe(round)
      win(s)
      if(round!==5){advanceWeek(s,roll);advanceWeek(s,roll)}
    }
    const season=s.leagueBook![1]!
    for(const team of season.standings){
      expect(season.players.filter(p=>p.team===team.id).reduce((sum,p)=>sum+p.goals,0)).toBe(team.goalsFor)
    }
    expect(s.leagueState.rank).toBe(1)
    expect(s.cupBrackets.city_cup).toBeTruthy()
    const {boot,ball,glove}=leagueLeaders(season)
    expect(boot).toMatchObject({id:'captain',goals:10,appearances:5})
    expect(ball.id).toBe('captain')
    expect(glove).toMatchObject({team:'home',cleanSheets:5,saves:20,keeperMinutes:450})
    s.week=52
    advanceWeek(s,roll)
    const loaded=migrateGameState(serializeGameState(s))
    expect(loaded.leagueBook![1]).toEqual(season)
    expect(loaded.leagueBook![2]).toBeUndefined()
    expect(loaded.leagueState.standings.every(row=>row.played===0)).toBe(true)
  })

  it('真实模拟按门将位置区分换人，拒绝重复结算，练习赛不污染榜单',()=>{
    const s=start()
    const m=createMatch(s,roll)
    const [out,next]=[m.lineupIds[0],m.benchIds[0]]
    while(!m.finished){
      if(m.minute===30)substitute(m,out,next)
      tickMatch(m,roll)
      if(m.keyMoment)resolveKeyMoment(m,0,roll)
    }
    settleMatchResult(s,m,roll)
    const snapshot=JSON.stringify(s.leagueBook)
    const {keepers}=leagueLeaders(s.leagueBook![1]!)
    expect(keepers.find(p=>p.id===out)).toMatchObject({keeperMinutes:30,cleanSheets:0})
    expect(keepers.find(p=>p.id===next)).toMatchObject({keeperMinutes:60,cleanSheets:0})
    expect(()=>settleMatchResult(s,m,roll)).toThrow()
    dismissRecruitOffer(s)
    advanceWeek(s,roll)
    schedulePracticeMatch(s,'practice_1')
    win(s)
    expect(JSON.stringify(s.leagueBook)).toBe(snapshot)
  })

  it('再次相遇时原校派同位置替补，被招募球员不重复出场',()=>{
    const s=start()
    const rival=s.pendingMatch!.rivalId
    const striker=generateRivalSquad(rival)[9]
    s.roster.push(striker)
    const away=createMatch(s,roll).away
    expect(away.some(p=>p.id===striker.id)).toBe(false)
    expect(away[9].position).toBe(striker.position)
    settleMatchResult(s,{matchId:s.pendingMatch!.id,homeGoals:1,awayGoals:2,
      minutes:{[striker.id]:81},events:[
        {type:'goal',side:'home',minute:9,playerId:striker.id,text:''},
        {type:'goal',side:'away',minute:18,playerId:away[9].id,text:''},
        {type:'goal',side:'away',minute:53,playerId:away[9].id,text:''},
      ]},roll)
    const rows=leagueLeaders(s.leagueBook![1]!).scorers.filter(p=>p.id===striker.id||p.id===away[9].id)
    expect(rows).toMatchObject([{team:rival,goals:2},{team:'home',goals:1}])
  })

  it('转学后原校的模拟比赛保留首轮记录，不再给转学生追加出场或进球',()=>{
    const s=start()
    const rival=s.pendingMatch!.rivalId
    const id=rival+'-9'
    settleMatchResult(s,{matchId:s.pendingMatch!.id,homeGoals:2,awayGoals:1,
      events:[{type:'goal',side:'away',minute:28,playerId:id,text:''}]},roll)
    recruitPlayerFromOffer(s,id)
    for(let round=2;round<=5;round++){
      advanceWeek(s,roll)
      advanceWeek(s,roll)
      if(!s.lineupIds.includes(id)){
        s.benchIds=s.benchIds.filter(p=>p!==id)
        s.lineupIds[9]=id
      }
      win(s)
    }
    const players=s.leagueBook![1]!.players
    const listed=leagueLeaders(s.leagueBook![1]!).scorers.filter(p=>p.id===id)
    expect(listed).toMatchObject([{team:'home',appearances:5,minutes:450,goals:1}])
    expect(players.find(p=>p.team===rival&&p.id===id)).toMatchObject({appearances:1,minutes:90,goals:1})
    expect(players.filter(p=>p.team===rival).reduce((n,p)=>n+p.minutes,0)).toBe(5*11*90)
  })

  it('缺员弃赛只给球队计比分，不替未出场的球员生成荣誉',()=>{
    const s=start()
    const rival=s.pendingMatch!.rivalId
    s.roster.forEach(p=>{p.injuryWeeks=1})
    forfeitPendingMatch(s,roll)
    const season=s.leagueBook![1]!
    expect(season.standings.find(t=>t.id===rival)?.goalsFor).toBe(3)
    expect(season.players.some(p=>p.team===rival||p.team==='home')).toBe(false)
    expect(season.players.length).toBe(44)
  })

  it('旧档与损坏的个人统计保留积分，从下一轮记录个人表现',()=>{
    const s=start()
    win(s)
    for(const leagueBook of [undefined,{1:{players:[{}]}}]){
      const loaded=migrateGameState({...s,leagueBook})
      expect(loaded.leagueState).toEqual(s.leagueState)
      expect(loaded.leagueBook![1]).toMatchObject({round:1,firstRound:2,players:[]})
      advanceWeek(loaded,roll)
      advanceWeek(loaded,roll)
      win(loaded)
      const season=loaded.leagueBook![1]!
      expect(season.players.find(p=>p.id==='captain')?.goals).toBe(2)
      expect(season.standings.find(t=>t.id==='home')?.goalsFor).toBe(4)
    }
  })
})
