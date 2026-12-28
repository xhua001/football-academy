import {useState} from 'react'
import {Maximize2} from 'lucide-react'
import {assetManifest,assetSources,cgSources} from '../data/assetManifest'
import type {GameState} from '../engine/types'
import {ArtImage} from '../renderer/ArtImage'
import {cash,tiers} from './ui'
import {LeagueAwards} from './leagueBoard'
import {CgPreview} from './GalleryModal'

type Props={game:GameState;next:()=>void;gallery:()=>void;save:()=>void;title:()=>void}
export function GraduationModal({game:g,next,gallery,save,title}:Props){
  const [preview,setPreview]=useState(false)
  const photo=cgSources('graduation',assetManifest.backgrounds.sunset)
  return <section className="graduation">
    <ArtImage className="backdrop" sources={photo}/>
    <button className="graduation-photo" onClick={()=>setPreview(true)} aria-label="放大毕业合影">
      <ArtImage sources={photo} alt="樱花树下的足球部毕业合影"/>
      <span>毕业合影 <Maximize2/></span>
    </button>
    <article className="glass stack">
      <ArtImage className="trophy" sources={assetSources(assetManifest.ui.trophy)}/>
      <small>{g.schoolName} · 第 156 周 · 毕业典礼</small>
      <h2>三年绿茵，毕业快乐！</h2>
      <strong>竞技结局　{g.endings?.competitive}</strong>
      <strong>情感结局　{g.endings?.emotional}</strong>
      <p>总评 {g.graduationScore} · 击败 {g.clearedRivalIds.length} 支球队<br/>{g.trophies.map(t=>tiers[t]).join(' · ')}</p>
      {g.legacy&&<button className="gold big" onClick={next}>继承 {cash(g.legacy.funds)} 与传奇基因 · 新周目</button>}
      <div className="row wrap"><button onClick={gallery}>回忆相册</button><button onClick={save}>保存毕业档</button><button onClick={title}>返回标题</button></div>
      {[1,2,3].map(year=><LeagueAwards key={year} game={g} year={year}/>)}
    </article>
    {preview&&<CgPreview id="graduation" close={()=>setPreview(false)}/>}
  </section>
}
