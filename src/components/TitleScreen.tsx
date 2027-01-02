import {useState} from 'react'
import {ChevronRight, Images, FolderOpen, Music, Play, RotateCcw, Square, Trophy} from 'lucide-react'
import {assetManifest, assetSources, characterSources} from '../data/assetManifest'
import {difficulties} from '../data/difficulties'
import {defaultClubIdentity} from '../data/clubIdentity'
import {facilityDefinition} from '../engine/campusEngine'
import {openingFunds,perkCost,seasonRules} from '../engine/achievementEngine'
import {createInitialGameState} from '../engine/protagonist'
import type {Difficulty, GameState, Legacy, Position} from '../engine/types'
import {ArtImage, Backdrop} from '../renderer/ArtImage'
import {RetentionOptions} from './RetentionOptions'
import {ClubIdentityPicker} from './ClubIdentityPanel'
import {cash, difficultyNames, Modal, Sound, type SoundProps} from './ui'

type Props = SoundProps & {
  legacy?: Legacy; inherit: boolean; start: (g:GameState)=>void; load:()=>void; gallery:()=>void
  theme: boolean; setTheme: (on:boolean)=>void
  achievements:()=>void; points:number
}

export function TitleScreen(props: Props) {
  const [mode,setMode] = useState<'new'|'plus'|null>(props.inherit ? 'plus' : null)
  const [difficulty,setDifficulty] = useState<Difficulty>('normal')
  const [school,setSchool] = useState('青禾中学')
  const [captain,setCaptain] = useState('')
  const [position,setPosition] = useState<Position>('MF')
  const [clubIdentity,setClubIdentity] = useState(defaultClubIdentity)
  const [options,setOptions] = useState<{perks:string[];challenges:string[]}>({perks:[],challenges:[]})
  const canStart = !!school.trim() && !!captain.trim() && perkCost(options.perks) <= props.points
  const legacy = mode === 'plus' ? props.legacy : undefined
  function preview(id:Difficulty) {
    const rules = seasonRules(id,options.challenges)
    return {
      funds: openingFunds(difficulties[id].funds+(legacy?.funds??0),options.perks,options.challenges),
      redline: rules.redline,
      opponent: Number(rules.officialOpponentMultiplier.toFixed(2)),
      score: Number(rules.scoreMultiplier.toFixed(5)),
    }
  }
  const selected = preview(difficulty)
  return <section className="title-screen">
    <Backdrop scene="campus"/>
    <div className="sun"/>
    <ArtImage className="title-girl" sources={characterSources('lin_qingxia','happy')}/>
    <div className="petals" aria-hidden>{Array.from({length:16},(_,i)=><i key={i} style={{left:i*7+'%',animationDelay:-i*1.39+'s',animationDuration:8+i%5+'s'}}/>)}</div>
    <div className="sound-corner">
      <button className="theme-song" aria-pressed={props.theme} onClick={()=>props.setTheme(!props.theme)}>
        {props.theme?<Square fill="currentColor"/>:<Music/>}
        {props.theme?'停止':'播放'}主题曲《向绿茵奔跑》
      </button>
      <Sound {...props}/>
    </div>
    <div className="title-menu">
      <h1><ArtImage alt="绿茵青春物语" sources={assetSources(assetManifest.ui.logo)}/></h1>
      <nav onClick={e=>{if((e.target as Element).closest('button'))props.setTheme(false)}}>
        <button className="primary" onClick={()=>setMode('new')}><Play fill="currentColor"/>开始新游戏<ChevronRight/></button>
        <button onClick={props.load}><FolderOpen/>读取存档<ChevronRight/></button>
        <button onClick={props.gallery}><Images/>回忆相册<ChevronRight/></button>
        <button onClick={props.achievements}><Trophy/>成就殿堂<ChevronRight/></button>
        {props.legacy && <button className="gold" onClick={()=>setMode('plus')}><RotateCcw/>继承新周目<ChevronRight/></button>}
      </nav>
    </div>
    {mode && <Modal title={legacy?'继承新周目':'足球部入部申请'} close={()=>setMode(null)}>
      <form className="stack" onSubmit={e=>{
        e.preventDefault()
        if(canStart) props.start(createInitialGameState(difficulty,school,captain,position,legacy,{...options,clubIdentity}))
      }}>
        {legacy && <div className="notice gold">继承经费 {cash(legacy.funds)}、传奇球员的部分能力、徽章和回忆</div>}
        <div className="cards three">
          {(['normal','hard','hell'] as const).map((id,i)=>{
            const d=difficulties[id]
            const values=preview(id)
            return <button type="button" key={id} className="card mode" aria-pressed={difficulty===id} onClick={()=>setDifficulty(id)}>
              <small>0{i+1}　{difficultyNames[id]}</small><h3>{d.name}</h3>
              <strong>{cash(values.funds)} · {d.rosterSize} 人</strong>
              <span>{d.facilities.map(k=>facilityDefinition(k).name).join('、')||'空地起步，需自建球场'}</span>
              <small>{options.perks.includes('starter_sr_gk')?'首发门将至少 SR':['含 1 名 SR','全 R，替补较弱','全 R，体能和学业偏低'][i]}</small>
              <span>及格 {values.redline} 分　正式赛对手 ×{values.opponent}　毕业评分 ×{values.score}</span>
            </button>
          })}
        </div>
        <div className="fields">
          <label>学校名称<input value={school} maxLength={12} required onChange={e=>setSchool(e.target.value)}/></label>
          <label>队长姓名<input value={captain} maxLength={8} placeholder="输入队长姓名" autoComplete="off" required onChange={e=>setCaptain(e.target.value)}/></label>
          <label>场上位置<select value={position} onChange={e=>setPosition(e.target.value as Position)}>
            <option value="FW">FW 前锋</option><option value="MF">MF 中场</option><option value="DF">DF 后卫</option><option value="GK">GK 门将</option>
          </select></label>
        </div>
        <ClubIdentityPicker identity={clubIdentity} change={setClubIdentity}/>
        <RetentionOptions {...options} points={props.points} change={setOptions}/>
        <div className="notice" aria-live="polite">
          {difficultyNames[difficulty]} · 开局经费 {cash(selected.funds)} · 及格 {selected.redline} 分 · 正式赛对手 ×{selected.opponent} · 毕业评分 ×{selected.score}
          {!!(options.perks.length||options.challenges.length)&&<small>开局后可在顶部成就殿堂查看实际费用与考试要求。</small>}
        </div>
        <button className="primary big" disabled={!canStart}>开启高中生涯<ChevronRight/></button>
      </form>
    </Modal>}
  </section>
}
