import {useLayoutEffect, useRef, type ReactNode} from 'react'
import {X, Volume2, VolumeX} from 'lucide-react'
import {assetManifest, assetSources, characterSources} from '../data/assetManifest'
import {priorities} from '../data/players'
import {traits} from '../data/traits'
import {rivals} from '../data/rivals'
import type {consumables} from '../data/consumables'
import {effectiveStats} from '../engine/protagonist'
import type {GameState, Player, Position} from '../engine/types'
import {faceIndex, headAtlas} from '../renderer/playerSprite'
import {ArtImage} from '../renderer/ArtImage'
import './loadout.css'

export type Commit = (action: (draft: GameState) => void, message?: string) => GameState | undefined
export type PlayProps = {game: GameState; commit: Commit; close: () => void}
export type SoundProps = {muted: boolean; toggle: () => void}
export const difficultyNames = {normal:'普通', hard:'困难', hell:'炼狱'}
export const gradeNames = ['', '高一', '高二', '高三']
export const labels = {shooting:'射门', passing:'传控', speed:'速度', defense:'防守', stamina:'体能', gk:'守门', fatigue:'疲劳', morale:'士气', academics:'学业'}
export const tiers = {practice:'练习赛', school_league:'学校联赛', city_cup:'城市赛', national_cup:'全国赛', world_cup:'世界赛'}
export const cash = (n: number) => '¥' + n.toLocaleString('zh-CN')
export const percent = (n: number) => Math.round(n*100) + '%'
export const rivalName = (id: string) => rivals.find(r => r.id === id)?.name ?? '待定'
export const playerName = (p: Player) => p.name
export const captainName = (g: GameState) => g.roster.find(p => p.isProtagonist)?.name || '队长'
export const formatCaptainText = (text: string, name: string) =>
  name && name !== '队长' ? text.replace(/(?<!新)队长/g, name) : text
export const traitName = (id: string) => traits.find(t => t.id === id)?.name ?? '未知特技'

export function itemEffect({effect}: typeof consumables[number]) {
  switch(effect.kind) {
    case 'feast': return effect.from + ' → ' + effect.to
    case 'stat': return labels[effect.stat] + ' +2'
    case 'trait': return '习得 ' + traitName(effect.trait)
    case 'status': return labels[effect.stat] + (effect.amount > 0 ? ' +' : ' ') + effect.amount
  }
}

export function rating(p: Player, pos: Position = p.position) {
  const stats = effectiveStats(p, pos)
  return Math.round(priorities[pos].reduce((n,k,i) => n + stats[k]*(3-i), 0)/6)
}

export function QPortrait({p}: {p: Player}) {
  const index = faceIndex(p)
  const {src, columns, rows} = headAtlas
  // CSS percentages are relative to the extra width and height beyond the visible cell.
  const x = (index % columns) * 100 / (columns - 1)
  const y = Math.floor(index / columns) * 100 / (rows - 1)
  return <i className="portrait" data-rarity={p.quality} style={{
    backgroundImage: 'url("' + src + '")',
    backgroundSize: columns*100 + '% ' + rows*100 + '%',
    backgroundPosition: x + '% ' + y + '%',
    backgroundRepeat: 'no-repeat',
  }}><em>{p.quality}</em></i>
}

export function Portrait({p}: {p: Player}) {
  const hero = p.isHiddenHuaTangtang ? 'awakened' : 'protagonist'
  return <ArtImage className="portrait" sources={p.isProtagonist
    ? ['./assets/portraits/'+hero+'.png', ...characterSources(hero)]
    : assetSources(assetManifest.portraits[p.portraitId],assetManifest.portraits['01'])}/>
}

export function Quality({p}: {p: Player}) {
  return <ArtImage className="quality" alt={p.quality} sources={assetSources(assetManifest.ui[p.quality])}/>
}

export function Sound({muted,toggle}: SoundProps) {
  return <button className="icon" aria-label={muted ? '开启声音' : '静音'} onClick={toggle}>{muted ? <VolumeX/> : <Volume2/>}</button>
}

// A story can replace a sheet or open a nested CG. Isolate each layer until it closes.
export function useOverlay<T extends HTMLElement>() {
  const panel = useRef<T>(null)
  useLayoutEffect(() => {
    const last = document.activeElement as HTMLElement | null
    const hidden:HTMLElement[]=[]
    let layer:HTMLElement|null=panel.current
    while(layer&&layer.parentElement&&layer.parentElement!==document.body){
      for(const node of Array.from(layer.parentElement.children)){
        if(node!==layer&&node instanceof HTMLElement&&!node.inert&&node.getAttribute('role')!=='status'){
          node.inert=true
          hidden.push(node)
        }
      }
      layer=layer.parentElement
    }
    panel.current?.focus({preventScroll:true})
    return () => {
      hidden.forEach(node=>{node.inert=false})
      if(last?.isConnected)last.focus({preventScroll:true})
    }
  }, [])
  return panel
}

export function Modal({title, close, children, className = '', tools}: {
  title: string; close?: () => void; children: ReactNode; className?: string; tools?: ReactNode
}) {
  const panel=useOverlay<HTMLElement>()
  return <div className="shade" onMouseDown={e => {if (e.target === e.currentTarget) close?.()}}>
    <section className={'modal '+className} ref={panel} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
      onKeyDown={e => {
        if (e.key === 'Escape') {e.stopPropagation(); close?.()}
        if (e.key !== 'Tab') return
        const nodes = e.currentTarget.querySelectorAll<HTMLElement>('button:enabled,input:enabled,select:enabled,textarea:enabled,summary,[tabindex="0"]')
        const first = nodes[0], last = nodes[nodes.length-1]
        if (!first) return
        if (e.shiftKey && (e.target === first || e.target === panel.current)) {e.preventDefault(); last.focus()}
        else if (!e.shiftKey && e.target === last) {e.preventDefault(); first.focus()}
      }}>
      <header className="modal-head"><h2>{title}</h2>{tools}
        {close && <button className="icon" aria-label="关闭" onClick={close}><X/></button>}
      </header>
      <div className="modal-body">{children}</div>
    </section>
  </div>
}

export function Tabs<T extends string>({tabs, value, change}: {tabs: Record<T,string>; value:T; change:(key:T)=>void}) {
  return <nav className="tabs">{(Object.keys(tabs) as T[]).map(k =>
    <button key={k} aria-pressed={value === k} onClick={() => change(k)}>{tabs[k]}</button>)}</nav>
}
