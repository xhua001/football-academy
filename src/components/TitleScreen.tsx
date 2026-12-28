import {useState} from 'react'
import {ChevronRight, Images, FolderOpen, Music, Play, RotateCcw, Square} from 'lucide-react'
import {assetManifest, assetSources, characterSources} from '../data/assetManifest'
import {difficulties} from '../data/difficulties'
import {facilityDefinition} from '../engine/campusEngine'
import {createInitialGameState} from '../engine/protagonist'
import type {Difficulty, GameState, Legacy, Position} from '../engine/types'
import {ArtImage, Backdrop} from '../renderer/ArtImage'
import {cash, difficultyNames, Modal, Sound, type SoundProps} from './ui'

type Props = SoundProps & {
  legacy?: Legacy; inherit: boolean; start: (g:GameState)=>void; load:()=>void; gallery:()=>void
  theme: boolean; setTheme: (on:boolean)=>void
}

export function TitleScreen(props: Props) {
  const [mode,setMode] = useState<'new'|'plus'|null>(props.inherit ? 'plus' : null)
  const [difficulty,setDifficulty] = useState<Difficulty>('normal')
  const [school,setSchool] = useState('青禾中学')
  const [captain,setCaptain] = useState('')
  const [position,setPosition] = useState<Position>('MF')
  const legacy = mode === 'plus' ? props.legacy : undefined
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
        {props.legacy && <button className="gold" onClick={()=>setMode('plus')}><RotateCcw/>继承新周目<ChevronRight/></button>}
      </nav>
    </div>
    {mode && <Modal title={legacy?'继承新周目':'足球部入部申请'} close={()=>setMode(null)}>
      <form className="stack" onSubmit={e=>{
        e.preventDefault()
        if(school.trim() && captain.trim()) props.start(createInitialGameState(difficulty,school,captain,position,legacy))
      }}>
        {legacy && <div className="notice gold">继承经费 {cash(legacy.funds)}、传奇球员的部分能力、徽章和回忆</div>}
        <div className="cards three">
          {(['normal','hard','hell'] as const).map((id,i)=>{
            const d=difficulties[id]
            return <button type="button" key={id} className="card mode" aria-pressed={difficulty===id} onClick={()=>setDifficulty(id)}>
              <small>0{i+1}　{difficultyNames[id]}</small><h3>{d.name}</h3>
              <strong>{cash(d.funds)} · {d.rosterSize} 人</strong>
              <span>{d.facilities.map(k=>facilityDefinition(k).name).join('、')||'空地起步，需自建球场'}</span>
              <small>{['含 1 名 SR','全 R，替补较弱','全 R，体能和学业偏低'][i]}</small>
              <span>及格 {d.redline} 分　对手 ×{d.opponentMultiplier}　毕业评分 ×{d.scoreMultiplier}</span>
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
        <button className="primary big" disabled={!school.trim()||!captain.trim()}>开启高中生涯<ChevronRight/></button>
      </form>
    </Modal>}
  </section>
}
