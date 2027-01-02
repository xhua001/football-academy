import { useState } from 'react'
import {
  crestCatalog, crestLayers, defaultClubIdentity, hydrateClubIdentity, kitInk, kitPresets,
  type ClubIdentity, type ClubKit, type CrestId, type KitPattern,
} from '../data/clubIdentity'
import type { PlayProps } from './ui'

const patterns: [KitPattern, string][] = [
  ['solid', '纯色'], ['stripes', '竖条纹'], ['sash', '斜绶带'], ['hoops', '横环纹'],
]
const accents = [
  ['冠军金', '#facc15'], ['雪白', '#ffffff'], ['深海蓝', '#102e52'],
  ['天空蓝', '#63ceff'], ['薄荷绿', '#65f5c6'], ['珊瑚红', '#ff626f'],
]

export function ClubCrestSvg({ crestId, primary, accent, size = 40 }: {
  crestId: CrestId; primary: string; accent: string; size?: number
}) {
  return <svg className="club-crest" width={size} height={size} viewBox="0 0 100 100"
    aria-hidden="true" strokeLinejoin="round">
    {crestLayers(crestId, primary, accent).map(({ points, fill, stroke, width }, i) =>
      <polygon key={i} points={points.join(' ')} fill={fill} stroke={stroke} strokeWidth={width}/>)}
  </svg>
}

function KitSwatch({ kit }: { kit: ClubKit }) {
  const { primary, secondary, pattern } = kit
  const angle = pattern === 'stripes' ? 90 : 0
  const background = pattern === 'solid' ? primary : pattern === 'sash'
    ? `linear-gradient(45deg, ${primary} 39%, ${secondary} 39% 61%, ${primary} 61%)`
    : `repeating-linear-gradient(${angle}deg, ${primary} 0 6px, ${secondary} 6px 10px)`
  return <i className="kit-swatch" aria-hidden="true" style={{ background, borderBottomColor: kit.shorts,
    borderTopColor: secondary }}/>
}

function KitPreview({ kit, identity, number }: { kit: ClubKit; identity: ClubIdentity; number: number }) {
  const { primary, secondary, shorts, pattern } = kit
  const ink = kitInk(primary)
  return <svg className="kit-preview" role="img" aria-label={`球衣预览，背号 ${number}`} viewBox="0 0 200 222">
    <g strokeLinejoin="round" stroke="#071f34" strokeWidth="3">
      <path fill={shorts} d="M50 136H150L161 201L108 208L100 170L92 208L39 201Z"/>
      <path stroke={primary} strokeWidth="6" d="M57 142L48 200M143 142L152 200"/>
      <path fill={primary} d="M74 13Q100 25 126 13L168 29L195 77L161 94L150 73V146Q100 155 50 146V73L39 94L5 77L32 29Z"/>
    </g>
    <g fill={secondary}>
      {pattern === 'stripes' && <path d="M61 22H75V146H61ZM93 27H107V148H93ZM125 22H139V146H125Z"/>}
      {pattern === 'hoops' && <path d="M52 49H148V63H52ZM52 82H148V96H52ZM52 115H148V129H52Z"/>}
      {pattern === 'sash' && <path d="M40 28L62 20L148 116V145Z"/>}
      <path d="M12 66L46 83L40 92L7 76ZM188 66L154 83L160 92L193 76Z"/>
      <path d="M71 15Q100 24 129 15Q124 37 100 44Q76 37 71 15"/>
    </g>
    <path fill="#102e45" d="M80 16Q100 23 120 16Q116 30 100 36Q84 30 80 16"/>
    <path fill="#05192e30" d="M35 32L50 73V146L65 148L57 59ZM165 32L150 73V146L135 148L143 59Z"/>
    <g transform="translate(116 44)">
      <ClubCrestSvg crestId={identity.crestId} primary={identity.homeKit.primary} accent={identity.crestColor} size={25}/>
    </g>
    <text x="100" y="119" textAnchor="middle" fill={ink} stroke={ink === '#ffffff' ? '#081d31' : '#ffffff'}
      strokeWidth="6" strokeLinejoin="round" paintOrder="stroke" fontFamily="Arial, sans-serif" fontSize="56" fontWeight="900">
      {number}
    </text>
  </svg>
}

export function ClubIdentityPicker({ identity, change }: { identity: ClubIdentity; change: (next: ClubIdentity) => void }) {
  return <div className="identity-picker">
    <label>
      <ClubCrestSvg crestId={identity.crestId} primary={identity.homeKit.primary} accent={identity.crestColor}/>
      <span>校队队徽</span>
      <select value={identity.crestId} onChange={e => change({ ...identity, crestId: e.target.value as CrestId })}>
        {crestCatalog.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </label>
    <label>
      <KitSwatch kit={identity.homeKit}/>
      <span>主场球衣</span>
      <select value={identity.homeKit.primary} onChange={e => {
        const preset = kitPresets.find(p => p.kit.primary === e.target.value)
        if (preset) change({ ...identity, homeKit: { ...preset.kit } })
      }}>
        {kitPresets.map(({ name, kit }) => <option key={name} value={kit.primary}>{name}</option>)}
      </select>
    </label>
  </div>
}

export function ClubIdentityPanel({ game, commit }: Pick<PlayProps, 'game' | 'commit'>) {
  const [side, setSide] = useState<'homeKit' | 'awayKit'>('homeKit')
  const identity = game.clubIdentity ?? defaultClubIdentity
  const kit = identity[side]
  const { crestId, crestColor, homeKit } = identity
  const captain = game.roster.find(p => p.id === game.matchRoles?.captainId) ?? game.roster.find(p => p.isProtagonist)
  const number = captain?.jerseyNumber ?? 10
  const sameColors = (k: ClubKit) => k.primary === kit.primary.toLowerCase() &&
    k.secondary === kit.secondary.toLowerCase() && k.shorts === kit.shorts.toLowerCase()
  const preset = kitPresets.find(p => sameColors(p.kit))
  const kitName = preset?.name ?? (sameColors(defaultClubIdentity.awayKit) ? '晴空白蓝' : '自定义')
  const apply = (patch: Partial<ClubIdentity>) => {
    commit(s => { s.clubIdentity = hydrateClubIdentity({ ...s.clubIdentity, ...patch }) })
  }
  const wear = (next: ClubKit) => apply({ [side]: next })
  return <section className="identity-panel" aria-label="校队形象定制">
    <div className="identity-preview">
      <div className="identity-school">
        <ClubCrestSvg crestId={crestId} primary={homeKit.primary} accent={crestColor} size={54}/>
        <strong>{game.schoolName}</strong>
      </div>
      <KitPreview kit={kit} identity={identity} number={number}/>
      <div aria-live="polite">
        <strong>{side === 'homeKit' ? '主场' : '客场'} · {kitName}</strong>
        <small>{patterns.find(([id]) => id === kit.pattern)?.[1]}　／　队长 #{number}</small>
      </div>
    </div>
    <div className="identity-controls">
      <div className="identity-toolbar">
        <div role="group" aria-label="编辑球衣">
          <button aria-pressed={side === 'homeKit'} onClick={() => setSide('homeKit')}>主场</button>
          <button aria-pressed={side === 'awayKit'} onClick={() => setSide('awayKit')}>客场</button>
        </div>
        <small>免费 · 选择即生效</small>
      </div>
      <div className="identity-heading">
        <h3>球衣配色</h3>
        <button className="soft" onClick={() => wear(defaultClubIdentity[side])}>恢复{side === 'homeKit' ? '主场' : '客场'}默认</button>
      </div>
      <div className="identity-grid kits">
        {kitPresets.map(p => <button key={p.name} aria-pressed={p === preset} onClick={() => wear(p.kit)}>
          <KitSwatch kit={p.kit}/>{p.name}
        </button>)}
      </div>
      <div className="identity-grid patterns" role="group" aria-label="球衣花纹">
        {patterns.map(([id, name]) => <button key={id} aria-pressed={id === kit.pattern}
          onClick={() => wear({ ...kit, pattern: id })}>
          <KitSwatch kit={{ ...kit, pattern: id }}/>{name}
        </button>)}
      </div>
      <div className="identity-heading"><h3>校队队徽</h3><small>主客场共用</small></div>
      <div className="identity-grid crests">
        {crestCatalog.map(c => <button key={c.id} aria-pressed={crestId === c.id} onClick={() => apply({ crestId: c.id })}>
          <ClubCrestSvg crestId={c.id} primary={homeKit.primary} accent={crestColor}/>{c.name}
        </button>)}
      </div>
      <div className="identity-accents" role="group" aria-label="队徽饰色">
        <b>饰色</b>
        {accents.map(([label, color]) => <button key={color} aria-label={label} title={label}
          aria-pressed={crestColor.toLowerCase() === color} onClick={() => apply({ crestColor: color })}>
          <i style={{ background: color, color: kitInk(color) }}>{crestColor.toLowerCase() === color && '✓'}</i>
        </button>)}
      </div>
      <small>比赛和布阵使用主场球衣，队徽底色随主场配色变化。</small>
    </div>
  </section>
}
