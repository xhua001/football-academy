export type KitPattern = 'solid' | 'stripes' | 'sash' | 'hoops'
export interface ClubKit {
  primary: string
  secondary: string
  shorts: string
  pattern: KitPattern
}
export type CrestId = 'shield' | 'wings' | 'star' | 'crown' | 'flame' | 'bolt' | 'laurel' | 'phoenix'
export interface ClubIdentity {
  homeKit: ClubKit
  awayKit: ClubKit
  crestId: CrestId
  crestColor: string
}

export const defaultClubIdentity: ClubIdentity = {
  homeKit: { primary: '#008a61', secondary: '#f6fdff', shorts: '#fcffff', pattern: 'solid' },
  awayKit: { primary: '#2563eb', secondary: '#f8fafc', shorts: '#1e293b', pattern: 'sash' },
  crestId: 'shield',
  crestColor: '#facc15',
}

export const kitPresets: { name: string; kit: ClubKit }[] = [
  { name: '青禾翡翠', kit: defaultClubIdentity.homeKit },
  { name: '烈焰绯红', kit: { primary: '#c91d3b', secondary: '#fff1de', shorts: '#671830', pattern: 'solid' } },
  { name: '湛蓝海风', kit: { primary: '#075cbe', secondary: '#8ce9ff', shorts: '#102e5d', pattern: 'hoops' } },
  { name: '皇室紫金', kit: { primary: '#5426a7', secondary: '#ffd366', shorts: '#2b1752', pattern: 'sash' } },
  { name: '曜石金甲', kit: { primary: '#182131', secondary: '#edbb52', shorts: '#101825', pattern: 'stripes' } },
  { name: '樱花白粉', kit: { primary: '#fff7fb', secondary: '#ef7ba2', shorts: '#b83565', pattern: 'sash' } },
  { name: '碧空条纹', kit: { primary: '#5cc5f1', secondary: '#ffffff', shorts: '#203554', pattern: 'stripes' } },
  { name: '日落橙光', kit: { primary: '#f97316', secondary: '#431f39', shorts: '#39243b', pattern: 'solid' } },
  { name: '森野深绿', kit: { primary: '#064635', secondary: '#8ad349', shorts: '#042f2e', pattern: 'hoops' } },
  { name: '冰川银蓝', kit: { primary: '#dce9f5', secondary: '#2458a8', shorts: '#f8fafc', pattern: 'sash' } },
]

// Closed polygons in a 100 × 100 view box, shared by SVG and Canvas.
interface Crest {
  id: CrestId
  name: string
  outline: number[]
  emblem: number[][]
}
const shield = [50,5,91,17,88,55,79,72,65,85,50,95,35,85,21,72,12,55,9,17]
const diamond = [50,5,95,43,85,66,50,95,15,66,5,43]
const round = [50,5,73,11,89,27,95,50,89,73,73,89,50,95,27,89,11,73,5,50,11,27,27,11]
export const crestCatalog: Crest[] = [
  { id: 'shield', name: '青禾', outline: shield, emblem: [
    [49,73,42,49,28,41,24,26,39,31,48,43,53,31,74,21,70,39,56,49,54,73],
    [27,49,42,55,46,68,34,62], [73,49,58,55,54,68,66,62],
  ] },
  { id: 'wings', name: '飞翼', outline: diamond, emblem: [
    [15,39,39,41,48,55,48,72,29,58,37,57,21,49,32,49],
    [85,39,61,41,52,55,52,72,71,58,63,57,79,49,68,49],
    [50,23,58,33,50,45,42,33],
  ] },
  { id: 'star', name: '启明星', outline: round, emblem: [
    [50,17,60,39,84,42,66,58,71,81,50,69,29,81,34,58,16,42,40,39],
  ] },
  { id: 'crown', name: '王冠', outline: shield, emblem: [
    [21,29,39,43,50,21,61,43,79,29,70,58,30,58], [32,63,68,63,63,71,37,71],
  ] },
  { id: 'flame', name: '烈焰', outline: round, emblem: [
    [42,80,29,72,23,56,27,39,35,49,46,34,47,15,63,32,65,47,74,38,78,55,71,71,56,81,60,65,51,49,41,65],
  ] },
  { id: 'bolt', name: '闪电', outline: shield, emblem: [
    [51,19,73,19,54,43,74,43,34,81,45,54,27,54],
  ] },
  { id: 'laurel', name: '月桂', outline: round, emblem: [
    [51,77,34,74,23,63,34,65,20,52,20,42,30,50,26,35,34,24,36,44,32,53,39,63],
    [49,77,66,74,77,63,66,65,80,52,80,42,70,50,74,35,66,24,64,44,68,53,61,63],
    [50,28,55,39,66,40,58,48,60,59,50,53,40,59,42,48,34,40,45,39],
  ] },
  { id: 'phoenix', name: '飞凰', outline: shield, emblem: [
    [50,82,43,62,28,57,37,55,21,42,19,25,43,45,47,36,41,28,55,24,65,31,56,33,57,45,81,25,79,42,63,55,72,57,57,62],
  ] },
]

const record = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {}
const color = (v: unknown, fallback: string) =>
  typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback

function hydrateKit(value: unknown, fallback: ClubKit): ClubKit {
  const { primary, secondary, shorts, pattern } = record(value)
  return {
    primary: color(primary, fallback.primary),
    secondary: color(secondary, fallback.secondary),
    shorts: color(shorts, fallback.shorts),
    pattern: pattern === 'solid' || pattern === 'stripes' || pattern === 'sash' || pattern === 'hoops'
      ? pattern : fallback.pattern,
  }
}

export function hydrateClubIdentity(value?: unknown): ClubIdentity {
  const raw = record(value)
  return {
    homeKit: hydrateKit(raw.homeKit, defaultClubIdentity.homeKit),
    awayKit: hydrateKit(raw.awayKit, defaultClubIdentity.awayKit),
    crestId: crestCatalog.find(c => c.id === raw.crestId)?.id ?? defaultClubIdentity.crestId,
    crestColor: color(raw.crestColor, defaultClubIdentity.crestColor),
  }
}

function linear(channel: number) {
  const value = channel / 255
  return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4
}

export function kitInk(hex: string) {
  const rgb = parseInt(hex.slice(1), 16)
  const luminance = .2126 * linear(rgb >> 16) + .7152 * linear(rgb >> 8 & 255) + .0722 * linear(rgb & 255)
  return luminance > .20 ? '#081d31' : '#ffffff'
}

// Draw the same layers in the same order, including a keyline for pale crests.
export function crestLayers(id: CrestId, primary: string, accent: string) {
  const { outline, emblem } = crestCatalog.find(c => c.id === id) ?? crestCatalog[0]
  return [
    { points: outline, fill: primary, stroke: '#0b243a', width: 9 },
    { points: outline, fill: primary, stroke: accent, width: 5 },
    ...emblem.map(points => ({ points, fill: accent, stroke: kitInk(accent), width: 1.5 })),
  ]
}

interface CrestContext {
  fillStyle: unknown
  strokeStyle: unknown
  lineWidth: number
  lineJoin: 'round' | 'bevel' | 'miter'
  save(): void
  restore(): void
  transform(a: number, b: number, c: number, d: number, x: number, y: number): void
  beginPath(): void
  moveTo(x: number, y: number): void
  lineTo(x: number, y: number): void
  fill(): void
  stroke(): void
}

export function drawCrestCanvas(ctx: CrestContext, crestId: CrestId, primary: string, accent: string,
  cx: number, cy: number, radius: number) {
  ctx.save()
  ctx.transform(radius / 50, 0, 0, radius / 50, cx - radius, cy - radius)
  ctx.lineJoin = 'round'
  for (const { points, fill, stroke, width } of crestLayers(crestId, primary, accent)) {
    ctx.beginPath()
    ctx.moveTo(points[0], points[1])
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
    ctx.lineTo(points[0], points[1])
    ctx.fillStyle = fill
    ctx.fill()
    ctx.lineWidth = width
    ctx.strokeStyle = stroke
    ctx.stroke()
  }
  ctx.restore()
}
