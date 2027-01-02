import {lazy,Suspense,useEffect,useRef,useState} from 'react'
import {Briefcase,CalendarDays,ChevronsRight,Coins,Dumbbell,Heart,Images,Map,MessagesSquare,Save,Shirt,Flag,Star,Trophy,Users,Zap} from 'lucide-react'
import type {AchievementDefinition} from './data/achievements'
import {loadAchievementMeta,syncAchievements,totalAchievementPoints} from './engine/achievementEngine'
import {calendar,weeklyAP} from './data/calendar'
import {heroines} from './data/heroines'
import {playSfx,startBgm,stopBgm,toggleMute,unlockAudio} from './engine/audioEngine'
import {interactWithHeroine,selectHeroineEvent} from './engine/heroineEngine'
import {createMatch,settleMatchResult,type MatchState} from './engine/matchEngine'
import {listSaveSlots,loadNgPlusMeta} from './engine/saveManager'
import {advanceWeekWithSummary,hasBlockingPendingMatch,type WeeklySummary} from './engine/seasonEngine'
import type {GameState,HeroineId,Legacy} from './engine/types'
import {TitleScreen} from './components/TitleScreen'
import {GalgameHubView,HealthCapsules} from './components/GalgameHubView'
import type {Story} from './components/VisualNovelModal'
import type {WorkshopTab} from './components/WorkshopModal'
import type {ManagementTab} from './components/ManagementModal'
import type {Live} from './components/MatchBridge'
import {autosave,readAuto,readLegacy,saveProgress} from './components/saveStorage'
import {cash,difficultyNames,gradeNames,Modal,playerName,rivalName,Sound,type Commit} from './components/ui'

const AchievementsModal = lazy(() => import('./components/AchievementsModal').then(m => ({ default: m.AchievementsModal })))
const CampusEventModal = lazy(() => import('./components/CampusEventModal').then(m => ({ default: m.CampusEventModal })))
const CampusView = lazy(() => import('./components/CampusView').then(m => ({ default: m.CampusView })))
const DreamMatchModal = lazy(() => import('./components/DreamMatchModal').then(m => ({ default: m.DreamMatchModal })))
const FreeKickMinigameModal = lazy(() => import('./components/FreeKickMinigameModal').then(m => ({ default: m.FreeKickMinigameModal })))
const FreshmanDraftModal = lazy(() => import('./components/FreshmanDraftModal').then(m => ({ default: m.FreshmanDraftModal })))
const GalleryModal = lazy(() => import('./components/GalleryModal').then(m => ({ default: m.GalleryModal })))
const GraduationModal = lazy(() => import('./components/GraduationModal').then(m => ({ default: m.GraduationModal })))
const HeroinesModal = lazy(() => import('./components/HeroinesModal').then(m => ({ default: m.HeroinesModal })))
const ManagementModal = lazy(() => import('./components/ManagementModal').then(m => ({ default: m.ManagementModal })))
const MatchBridge = lazy(() => import('./components/MatchBridge').then(m => ({ default: m.MatchBridge })))
const MissionBoardModal = lazy(() => import('./components/MissionBoardModal').then(m => ({ default: m.MissionBoardModal })))
const PitchLineupBoard = lazy(() => import('./components/PitchLineupBoard').then(m => ({ default: m.PitchLineupBoard })))
const PostMatchRecruitModal = lazy(() => import('./components/PostMatchRecruitModal').then(m => ({ default: m.PostMatchRecruitModal })))
const RosterModal = lazy(() => import('./components/RosterModal').then(m => ({ default: m.RosterModal })))
const SaveLoadModal = lazy(() => import('./components/SaveLoadModal').then(m => ({ default: m.SaveLoadModal })))
const ScheduleModal = lazy(() => import('./components/ScheduleModal').then(m => ({ default: m.ScheduleModal })))
const TrainingModal = lazy(() => import('./components/TrainingModal').then(m => ({ default: m.TrainingModal })))
const VisualNovelModal = lazy(() => import('./components/VisualNovelModal').then(m => ({ default: m.VisualNovelModal })))
const WorkshopModal = lazy(() => import('./components/WorkshopModal').then(m => ({ default: m.WorkshopModal })))

const loading = <div className="toast" role="status">加载中…</div>

type Panel='save'|'gallery'|'achievements'|'lineup'|'roster'|'workshop'|'event'|'missions'|'train'|'minigame'|'manage'|'schedule'|'dream'|'bonds'|'report'|'gift'|'restart'|'draft'
const dock=[
  ['train','训练中心',Dumbbell],['manage','部室经营',Briefcase],['schedule','赛程',CalendarDays],['lineup','布阵',Users],
  ['roster','球员',Shirt],['bonds','羁绊',Heart]
] as const

function delta(n:number,money=false){
  const value=Number(n.toFixed(1))
  return (value<0?'−':'+')+(money?cash(Math.abs(value)):Math.abs(value))
}

function WeekReceipt({report:r,expand,dismiss}:{report:WeeklySummary;expand:()=>void;dismiss:()=>void}){
  const [compact,setCompact]=useState(false)
  useEffect(()=>{
    const timer=window.setTimeout(()=>setCompact(true),4200)
    return ()=>window.clearTimeout(timer)
  },[])
  return <aside className="glass week-receipt" aria-live="polite">
    <button onClick={expand}>上周结算 · {compact?'查看账单':'展开明细'}</button>
    <button aria-label="关闭上周结算" onClick={dismiss}>×</button>
    {!compact&&<div>资金 <b className={r.netFunds<0?'red':''}>{delta(r.netFunds,true)}</b> · 训练点 +{r.trainingPointsGained} · 疲劳 {delta(r.avgFatigueDelta)}
      {r.pendingMatch&&<small>本周待赛 · {rivalName(r.pendingMatch.rivalId)}</small>}
    </div>}
  </aside>
}

function WeeklyReport({game:g,report:r,close,inspect,jump}:{
  game:GameState;report:WeeklySummary;close:()=>void;inspect:(id?:string)=>void;jump:(panel:Panel)=>void
}){
  const suspended=g.roster.filter(p=>p.suspendedWeeks)
  const rows=[
    ['基础补贴',r.baseSubsidy],['设施周收入',r.facilityIncome],['月度补贴',r.monthlySubsidy],
    ['粉丝周边分红',r.fanIncome],
    ['赞助到账',r.sponsorIncome],['考试奖励',r.examReward],['设施维护实付',r.upkeepShortfall-r.upkeep],
    ['主教练月薪实付',r.salaryShortfall-r.coachSalary],['本周约赛费',-r.practiceFee]
  ] as const
  return <Modal title="周报与校园账单" close={close} tools={<small>{gradeNames[r.year]} · 第 {r.week} 周结算{r.monthEnd&&' / 月结'}</small>}>
    <div className="cards weekly-report">
      <article className="card"><h3>收支账单</h3>
        {rows.map(([label,value])=><div className="bill-row" key={label}>{label}<b className={value<0?'red':''}>{delta(value,true)}</b></div>)}
        <div className="bill-row notice">资金净变化 <b className={r.netFunds<0?'red':''}>{delta(r.netFunds,true)}</b></div>
        {r.salaryShortfall>0&&<small className="red">月薪缺口 {cash(r.salaryShortfall)} · 应付 {cash(r.coachSalary)}</small>}
        {r.upkeepShortfall>0&&<small className="red">维护费缺口 {cash(r.upkeepShortfall)}</small>}
      </article>
      <article className="card"><h3>球队状态</h3>
        <b>训练点 +{r.trainingPointsGained} · 人气 {delta(r.reputationDelta)}</b>
        <span>平均疲劳 {delta(r.avgFatigueDelta)} · 平均学业 {delta(r.avgAcademicsDelta)}</span>
        {!g.completed&&<HealthCapsules game={g} inspect={inspect}/>}
        {r.examTriggered&&(suspended.length?<b className="red">补课并禁赛一周 · {suspended.map(playerName).join('、')}</b>:<b>全队通过考试</b>)}
        {!g.completed&&<button className="soft" onClick={()=>jump('manage')}>前往部室经营</button>}
      </article>
      <article className="card"><h3>本周大事与预警</h3>
        <b>{gradeNames[r.currentYear]} · 第 {r.currentWeek} 周</b>
        <span>{calendar[r.currentWeek-1].events.join(' · ')||'日常训练'}</span>
        {r.year!==r.currentYear&&<span>新生入队 {r.newFreshmenCount} 人 · 现有 {g.roster.length} 人</span>}
        {g.pendingFreshmanDraft&&<button className="primary" onClick={()=>jump('draft')}>前往春季选秀会</button>}
        {r.practiceCancellation&&<b className="red">{r.practiceCancellation}</b>}
        {r.nextMilestone&&<small>{r.nextMilestone.weeksAway} 周后 · {r.nextMilestone.label}</small>}
        {!g.completed&&<div className="row wrap">
          {g.year===3&&g.week===51&&<button onClick={()=>jump('bonds')}>赠送纪念球</button>}
          {g.pendingMatch?<button className="gold" onClick={()=>jump('lineup')}>对阵 {rivalName(g.pendingMatch.rivalId)} · 去布阵</button>:
            <button onClick={()=>jump('schedule')}>查看赛程</button>}
        </div>}
      </article>
    </div>
    <div className="row"><button className="primary" onClick={close}>{g.completed?'参加毕业典礼':'开始本周'}</button></div>
  </Modal>
}

export default function App(){
  const [game,setGame]=useState<GameState>()
  const [panel,setPanel]=useState<Panel>()
  const [achievementMeta,setAchievementMeta]=useState(()=>loadAchievementMeta())
  const [graduationAwards,setGraduationAwards]=useState<AchievementDefinition[]>([])
  const [trainingPlayer,setTrainingPlayer]=useState<string>()
  const [story,setStory]=useState<Story>()
  const [live,setLive]=useState<Live>()
  const [legacy,setLegacy]=useState<Legacy|undefined>(readLegacy)
  const [inherit,setInherit]=useState(false)
  const [muted,setMuted]=useState(false)
  const [report,setReport]=useState<WeeklySummary>()
  const [focusPlayer,setFocusPlayer]=useState<string>()
  const [workshopTab,setWorkshopTab]=useState<WorkshopTab>('craft')
  const [manageTab,setManageTab]=useState<ManagementTab>('ledger')
  function inspect(id?:string){
    setFocusPlayer(id)
    setPanel('roster')
  }
  function openWorkshop(tab:WorkshopTab='craft'){
    setTrainingPlayer(undefined)
    setWorkshopTab(tab)
    setPanel('workshop')
  }
  function openManagement(tab:ManagementTab){
    setTrainingPlayer(undefined)
    setManageTab(tab)
    setPanel('manage')
  }
  const openScouting=()=>openManagement('scout')
  const [toast,setToast]=useState('')
  const [session,setSession]=useState(0)
  const [pendingNew,setPendingNew]=useState<GameState>()
  const toastTimer=useRef<number>()
  const [audioStarted,setAudioStarted]=useState(false)
  const [theme,setTheme]=useState(false)
  const scene=!game?'title':live?'match':game.completed?'graduation':'hub'
  const sceneMusic=live?'match':story||scene!=='hub'?'galgame':game!.activeView
  const track=theme&&scene==='title'&&!story?'theme':sceneMusic
  const sound={muted,toggle:()=>setMuted(toggleMute())}
  const close=()=>setPanel(undefined)
  const lineup=()=>setPanel('lineup')
  const save=()=>setPanel('save')
  const gallery=()=>setPanel('gallery')
  const achievements=()=>setPanel('achievements')
  const openDreamMatch=()=>setPanel('dream')
  useEffect(()=>{
    if(!audioStarted)return
    void startBgm(track,failed=>{
      setTheme(false)
      if(failed)notify('主题曲播放失败，已切回背景音乐。')
    })
    return stopBgm
  },[audioStarted,track])
  useEffect(()=>()=>window.clearTimeout(toastTimer.current),[])

  function notify(message:string){
    setToast(message)
    window.clearTimeout(toastTimer.current)
    toastTimer.current=window.setTimeout(()=>setToast(''),3200)
  }

  function persist(next:GameState,fromSave:boolean,message?:string){
    const notices=message?[message]:[]
    if(!fromSave){
      try{autosave(next);saveProgress(next)}
      catch{notices.push('本地存储失败，请检查空间或存储权限。')}
    }
    // Match settlement and graduation both pass through commit. Loading a slot
    // can unlock historical awards but must never count as a new ceremony.
    const justGraduated=!fromSave&&game?.completed===false&&next.completed
    try{
      const {meta,newlyUnlocked}=syncAchievements(next,undefined,justGraduated)
      setAchievementMeta(meta)
      if(next.completed)setGraduationAwards(newlyUnlocked)
      if(newlyUnlocked.length){
        const names=newlyUnlocked.slice(0,2).map(a=>a.title).join('、')
        notices.push('成就解锁 · '+names+(newlyUnlocked.length>2?' 等 '+newlyUnlocked.length+' 项':''))
      }
    }catch{notices.push('成就同步失败，请检查本地存储权限或空间。')}
    if(notices.length)notify(notices.join('　'))
  }

  // Never run a mutating engine action in a React updater or a rendering effect.
  const commit:Commit=(action,message)=>{
    if(!game)return
    const draft=structuredClone(game)
    try{action(draft)}
    catch(e){notify(e instanceof Error?e.message:'操作失败');return}
    setGame(draft)
    persist(draft,false,message)
    return draft
  }
  function begin(g:GameState,fromSave=false){
    setTheme(false)
    close();setLive(undefined);setStory(undefined);setPendingNew(undefined);setReport(undefined);setFocusPlayer(undefined);setTrainingPlayer(undefined)
    setSession(n=>n+1);setGame(g);setToast('')
    setGraduationAwards([])
    persist(g,fromSave)
  }
  function title(plus=false){
    const earned=game?.legacy??legacy
    const meta=loadNgPlusMeta()
    setLegacy(earned&&{...earned,
      unlockedCGs:[...new Set([...earned.unlockedCGs,...meta.unlockedCGs])],
      unlockedEndings:[...new Set([...earned.unlockedEndings,...meta.unlockedEndings])]})
    setInherit(plus)
    close();setStory(undefined);setGame(undefined);setLive(undefined)
  }
  function invite(id:HeroineId){
    if(!game?.actionPoints){notify('本周行动点已用完');return}
    const event=selectHeroineEvent(game,id)
    if(event)setStory({event,replay:false})
    else if(commit(s=>interactWithHeroine(s,id),heroines[id].name+' · 已完成日常邀约'))playSfx('bond')
  }
  function nextWeek(confirmed=false){
    if(!game||game.pendingRecruit)return
    if(hasBlockingPendingMatch(game)){
      lineup();notify('本周还有比赛，请先完成赛前布阵。');return
    }
    if(!confirmed&&game.year===3&&game.week===51){setPanel('gift');return}
    let summary:WeeklySummary|undefined
    const next=commit(s=>{summary=advanceWeekWithSummary(s)})
    if(!next||!summary)return
    const bill:WeeklySummary=summary
    setReport(bill)
    if(next.completed)playSfx('cheer')
    const node=calendar[next.week-1].events.some(e=>!calendar[next.week-2]?.events.includes(e))
    if(bill.monthEnd||bill.examTriggered||bill.year!==next.year||node||bill.practiceCancellation||bill.upkeepShortfall){
      setPanel('report')
    }else close()
  }
  function kickoff(){
    if(!game?.pendingMatch)return
    try{
      const enableHalftime=game.pendingMatch.tier!=='practice'
      const enableInteractiveShootout=game.pendingMatch.tier!=='practice'&&game.pendingMatch.tier!=='school_league'
      const match=createMatch(game,Math.random,{enableHalftimePause:enableHalftime,enableInteractiveShootout})
      setLive({match,opponent:rivalName(game.pendingMatch.rivalId),reputationBefore:game.reputation})
      close()
    }catch{notify('请先检查首发和替补是否可出场。')}
  }
  function updateMatch(match:MatchState){
    if(!live||live.rewards)return
    if(!match.finished){setLive({...live,match});return}
    const result:Live={...live,match}
    if(commit(s=>{result.rewards=settleMatchResult(s,match)}))setLive(result)
  }

  const hub=game&&scene==='hub'
  const campus=game?.activeView==='campus'
  const play=game&&{game,commit,close}
  // Bubble so a first click on the theme selects it before we request any BGM.
  return <main onClickCapture={e=>{
    if((e.target as Element).closest('button'))playSfx('click')
  }} onClick={()=>{
    if(!audioStarted&&unlockAudio())setAudioStarted(true)
  }}>
    {!game&&<TitleScreen {...sound} theme={theme} setTheme={on=>{
      if(on&&!unlockAudio()){notify('当前环境无法播放音乐。');return}
      if(on&&muted)notify('当前已静音，可点击右上角开启声音。')
      setTheme(on)
    }} inherit={inherit} legacy={legacy} gallery={gallery} load={save}
      achievements={achievements} points={totalAchievementPoints(achievementMeta.unlockedIds)}
      start={g=>{
        if(readAuto()){setPendingNew(g);setPanel('restart')}
        else begin(g)
      }}/>}
    {game&&hub&&<div className="hub" key={session}>
      <header className="hud glass">
        <div className="school"><b>{game.schoolName}</b><small>{difficultyNames[game.difficulty]} · {gradeNames[game.year]} 第 {game.week} 周</small></div>
        <span><Coins/>{cash(game.funds)}</span>
        <span><Dumbbell/>{game.trainingPoints}<small>训练点</small></span>
        <span><Star/>{game.reputation}<small>人气</small></span>
        <span><Zap/>{game.actionPoints}/{weeklyAP} AP</span>
        <Sound {...sound}/><button className="icon" onClick={gallery} aria-label="回忆相册"><Images/></button>
        <button className="icon" onClick={achievements} aria-label="成就殿堂" title="成就殿堂"><Trophy/></button>
        <button className="icon" onClick={save} aria-label="存档与读取"><Save/></button>
      </header>
      {campus?<Suspense fallback={loading}>
        <CampusView game={game} commit={commit} inspect={inspect}
          openEvent={()=>setPanel('event')} openMissions={()=>setPanel('missions')}/>
      </Suspense>
        :<GalgameHubView game={game} commit={commit} inspect={inspect}
        train={()=>setPanel('train')}
        invite={()=>invite(game.selectedHeroineId)} lineup={lineup} schedule={()=>setPanel('schedule')}
        openOpportunity={target=>{
          if(target.kind==='draft')setPanel('draft')
          else if(target.kind==='manage')openManagement(target.tab)
          else openWorkshop(target.tab)
        }}
        openEvent={()=>setPanel('event')} openMissions={()=>setPanel('missions')}/>}
      {report&&!panel&&!story&&!game.pendingRecruit&&<WeekReceipt key={report.year+'-'+report.week} report={report}
        expand={()=>setPanel('report')} dismiss={()=>setReport(undefined)}/>}
      <nav className="dock glass">
        <button className="switch" onClick={()=>commit(s=>{s.activeView=campus?'galgame':'campus'})}>
          {campus?<MessagesSquare/>:<Map/>}{campus?'看板':'校园建设'}
        </button>
        {dock.map(([id,label,Icon])=><button key={id} onClick={()=>{if(id==='manage')setManageTab('ledger');id==='roster'?inspect():setPanel(id)}}><Icon/>{label}</button>)}
        <button className={game.pendingMatch?'gold':'primary'} onClick={()=>nextWeek()}>
          {game.pendingMatch?<Flag/>:<ChevronsRight/>}{game.pendingMatch?'待赛 · 布阵':game.year===3&&game.week===52?'毕业典礼':'推进下一周'}
        </button>
      </nav>
    </div>}
    <Suspense fallback={loading}>
      {game&&live&&<MatchBridge game={game} commit={commit}
        live={live} sound={sound} update={updateMatch} leave={()=>setLive(undefined)}/>}
      {game&&scene==='graduation'&&<GraduationModal game={game} next={()=>title(true)} save={save} gallery={gallery} title={()=>title()}
        openAchievements={achievements} openDreamMatch={openDreamMatch} newlyUnlocked={graduationAwards} unlockedCount={achievementMeta.unlockedIds.length}/>}
    </Suspense>
    <Suspense fallback={loading}>
      {panel==='achievements'&&<AchievementsModal meta={achievementMeta} game={game} close={close}/>}
      {panel==='save'&&<SaveLoadModal game={game} close={close} title={()=>title()} load={g=>begin(g,true)}/>}
      {panel==='gallery'&&<GalleryModal close={close} memories={game?.youthAlbum??[]} unlocked={[...loadNgPlusMeta().unlockedCGs,...(game?.unlockedCGs??[]),
        ...[readAuto(),...listSaveSlots()].flatMap(s=>s?.unlockedCGs??[])]}/>}
      {panel==='restart'&&pendingNew&&<Modal title="开始新生涯" close={close}>
        <p>新生涯会替换现有自动存档，四个手动存档保持不变。</p>
        <div className="row"><button onClick={close}>取消</button><button className="primary" onClick={()=>begin(pendingNew)}>确认开始</button></div>
      </Modal>}
      {play&&game&&hub&&(game.pendingRecruit?<PostMatchRecruitModal {...play}/>:story?
        <VisualNovelModal {...play} {...story} close={()=>setStory(undefined)}/>:<>
        {panel==='lineup'&&<PitchLineupBoard {...play} kickoff={kickoff} openWorkshop={openWorkshop}/>}
        {panel==='draft'&&game.pendingFreshmanDraft&&<FreshmanDraftModal {...play}/>}
        {panel==='roster'&&<RosterModal {...play} initialPlayerId={focusPlayer} openWorkshop={openWorkshop} openScouting={openScouting}/>}
        {panel==='workshop'&&<WorkshopModal {...play} initialTab={workshopTab}/>}
        {panel==='event'&&<CampusEventModal {...play} openWorkshop={()=>openWorkshop('craft')}/>}
        {panel==='missions'&&<MissionBoardModal {...play} openWorkshop={()=>openWorkshop('craft')}/>}
        {panel==='train'&&<TrainingModal {...play} openRoster={setTrainingPlayer} openMinigame={()=>setPanel('minigame')}/>}
        {panel==='minigame'&&<FreeKickMinigameModal {...play} close={()=>setPanel('train')}/>}
        {panel==='train'&&trainingPlayer&&<RosterModal {...play} initialPlayerId={trainingPlayer} openWorkshop={openWorkshop} openScouting={openScouting} close={()=>setTrainingPlayer(undefined)}/>}
        {panel==='manage'&&<ManagementModal {...play} initialTab={manageTab} openRoster={()=>inspect()} openWorkshop={()=>openWorkshop('craft')} openMissions={()=>setPanel('missions')}/>}
        {(panel==='schedule'||panel==='dream')&&<ScheduleModal {...play} lineup={lineup} openDreamMatch={openDreamMatch}/>}
        {panel==='bonds'&&<HeroinesModal {...play} story={setStory} invite={invite}/>}
        {panel==='gift'&&<Modal title="毕业纪念球" close={close}>
          <p>{game.graduationChoice?'已送给'+heroines[game.graduationChoice].name:'还没有送出纪念球。'}本周结束后无法更改。</p>
          <div className="row"><button onClick={()=>setPanel('bonds')}>查看羁绊</button><button className="primary" onClick={()=>nextWeek(true)}>进入毕业周</button></div>
        </Modal>}
      </>)}
      {panel==='dream'&&game&&<DreamMatchModal game={game} initialTab={game.completed?'poster':'match'}
        close={()=>setPanel(game.completed?undefined:'schedule')}/>}
    </Suspense>
    {panel==='report'&&game&&report&&<WeeklyReport game={game} report={report} inspect={inspect}
      jump={p=>p==='manage'?openManagement('ledger'):setPanel(p)}
      close={()=>{setReport(undefined);close()}}/>}
    {toast&&<div className="toast" role="status">{toast}</div>}
  </main>
}
