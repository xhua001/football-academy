import pkg from '../../package.json'
import { defaultClubIdentity, drawCrestCanvas, kitInk } from '../data/clubIdentity'
import { publicPlayerName } from '../engine/protagonist'
import { difficulties } from '../data/difficulties'
import { dreamLineup, squadOvr } from '../engine/squadShareEngine'
import type { GameState, MatchTier, PlayerSeasonStat } from '../engine/types'

export type PosterMode = 'lineup' | 'graduation'
const titles = { lineup: '梦幻 11 人阵型卡', graduation: '三年绿茵 · 毕业荣耀战报' }
const trophyNames: Record<MatchTier, string> = {
  school_league: '学校联赛', city_cup: '城市赛', national_cup: '全国赛', world_cup: '世界赛', practice: '练习赛',
}
const rings = { R: '#99e4ff', SR: '#dab4ff', SSR: '#ffda72' }
const ink = '#092f40'
const gold = '#ffe099'
const mint = '#adffe6'

function honors(state: GameState) {
  const entries = Object.values(state.seasonStats ?? {}).filter(p => p.appearances > 0)
  const score = (p: PlayerSeasonStat) => p.goals * 3 + p.assists * 2 + p.saves * 1.2 + p.ratingSum / p.appearances * 2
  const scorer = entries.filter(p => p.goals > 0).sort((a, b) => b.goals - a.goals || b.ratingSum - a.ratingSum)[0]
  const mvp = entries.sort((a, b) => score(b) - score(a))[0]
  const history = [...(state.awardHistory ?? [])].sort((a, b) => b.year - a.year)
  const boot = history.find(a => a.goldenBoot)?.goldenBoot
  const cups = [...new Set(state.trophies)].map(t => {
    const count = state.trophies.filter(c => c === t).length
    return trophyNames[t] + (count > 1 ? ' ×' + count : '')
  })
  return {
    cups: cups.join('   /   ') || '首座奖杯，等我们去赢',
    scorer: scorer ? publicPlayerName(scorer) + ' · ' + scorer.goals + ' 球' : boot ? publicPlayerName(boot) + ' · ' + boot.value : '待揭晓',
    mvp: publicPlayerName(mvp ?? history.find(a => a.mvp)?.mvp ?? { name: '待揭晓' }),
  }
}

export function renderSquadPosterCanvas(state: GameState, mode: PosterMode): HTMLCanvasElement {
  const lineup = dreamLineup(state)
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1520
  const context = canvas.getContext('2d')
  if (!context) throw new Error('当前环境无法绘制海报')
  const ctx = context
  const graduation = mode === 'graduation'
  const accent = graduation ? gold : mint
  const text = (str: string, x: number, y: number, size: number, color = 'white',
    align: CanvasTextAlign = 'left', maxWidth = 960) => {
    ctx.fillStyle = color
    ctx.font = 'bold ' + size + 'px "Microsoft YaHei UI","PingFang SC","Noto Sans SC",sans-serif'
    ctx.textAlign = align
    ctx.textBaseline = 'middle'
    ctx.fillText(str, x, y, maxWidth)
  }
  function panel(x: number, y: number, w: number, h: number, r: number, color: string) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.arcTo(x + w, y, x + w, y + h, r)
    ctx.arcTo(x + w, y + h, x, y + h, r)
    ctx.arcTo(x, y + h, x, y, r)
    ctx.arcTo(x, y, x + w, y, r)
    ctx.fill()
  }
  const gradient = ctx.createLinearGradient(0, 0, 1080, 1520)
  gradient.addColorStop(0, graduation ? '#342f54' : '#0d4462')
  gradient.addColorStop(.35, '#087464')
  gradient.addColorStop(1, '#062335')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.save()
  ctx.transform(1, 0, -.55, 1, 0, 0)
  for (let x = 735; x < 1250; x += 64) {
    ctx.fillStyle = '#ffffff0a'
    ctx.fillRect(x, 0, 32, 260)
  }
  ctx.restore()

  const { homeKit, crestId, crestColor } = state.clubIdentity ?? defaultClubIdentity
  drawCrestCanvas(ctx, crestId, homeKit.primary, crestColor, 86, 61, 38)
  text(state.schoolName, 138, 62, 32, accent, 'left', 530)
  panel(690, 40, 99, 42, 21, accent)
  text('v' + pkg.version, 740, 62, 25, ink, 'center', 88)
  text(titles[mode], 50, 139, 57, 'white', 'left', 728)
  const week = ['', '高一', '高二', '高三'][state.year] + ' · 第 ' + state.week + ' 周'
  const difficulty = { normal: '普通', hard: '困难', hell: '炼狱' }[state.difficulty]
  text(week + '     /     ' + difficulty + ' · ' + difficulties[state.difficulty].name + '     /     ' + state.formation,
    56, 207, 26, '#d9f9f4', 'left', 750)
  panel(826, 39, 200, 180, 26, '#062734a8')
  text('球队 OVR', 926, 80, 26, accent, 'center')
  text(String(squadOvr(lineup)), 926, 154, 78, 'white', 'center')

  panel(36, 250, 1008, 838, 30, '#38b78272')
  ctx.fillStyle = '#ffffff0d'
  for (let y = 269; y < 1069; y += 160) ctx.fillRect(56, y, 968, 80)
  ctx.strokeStyle = '#e2fff78a'
  ctx.lineWidth = 3
  ctx.strokeRect(56, 269, 968, 800)
  ctx.beginPath()
  ctx.moveTo(56, 669)
  ctx.lineTo(1024, 669)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(540, 669, 112, 0, Math.PI * 2)
  ctx.stroke()
  for (const end of [269, 1069]) {
    const sign = end === 269 ? 1 : -1
    ctx.strokeRect(300, end, 480, sign * 150)
    ctx.strokeRect(425, end, 230, sign * 56)
  }

  // Widen the slot span so even the five-player lines have room for each card.
  for (const { slot, player, ovr } of lineup) {
    const x = 540 + (slot.x - .5) * 1170
    const y = 240 + slot.y * 816
    const color = rings[player.quality]
    panel(x - 88, y - 54, 176, 126, 20, '#00283244')
    panel(x - 88, y - 61, 176, 126, 20, '#082e3ff5')
    ctx.beginPath()
    ctx.arc(x - 41, y - 16, 30, 0, Math.PI * 2)
    ctx.lineWidth = 5
    ctx.strokeStyle = color
    ctx.stroke()
    text(String(ovr), x - 41, y - 15, 28, 'white', 'center', 50)
    panel(x - 1, y - 49, 78, 32, 9, homeKit.secondary)
    panel(x + 1, y - 47, 74, 28, 7, homeKit.primary)
    text('#' + (player.jerseyNumber ?? state.roster.indexOf(player) + 1), x + 38, y - 32, 23, kitInk(homeKit.primary), 'center')
    text(slot.position, x + 13, y + 2, 18, 'white', 'center', 32)
    text(player.quality, x + 56, y + 2, 18, color, 'center', 40)
    text(publicPlayerName(player), x, y + 39, 27, 'white', 'center', 152)
  }

  const honor = honors(state)
  panel(36, 1112, 1008, 323, 30, '#f5fffa')
  text('荣誉墙   /   ' + state.trophies.length + ' 座奖杯', 78, 1168, 35, ink)
  text('社团粉丝   ' + (state.clubCulture?.fans ?? 0).toLocaleString('zh-CN'), 997, 1168, 29, '#087464', 'right', 420)
  text(honor.cups, 78, 1226, 29, '#386271', 'left', 925)
  text('金靴   ' + honor.scorer, 78, 1290, 30, ink, 'left', 443)
  text('MVP   ' + honor.mvp, 557, 1290, 30, ink, 'left', 440)
  panel(60, 1335, 960, 79, 18, ink)
  if (graduation) {
    text('毕业评分  ' + (state.completed ? state.graduationScore : '待定'), 83, 1376, 29, gold, 'left', 248)
    text('竞技  ' + (state.endings?.competitive ?? '待毕业'), 354, 1376, 26, 'white', 'left', 310)
    text('情感  ' + (state.endings?.emotional ?? '待毕业'), 682, 1376, 26, 'white', 'left', 315)
  } else {
    text('首发阵容', 88, 1376, 27, mint)
    const counts = (['SSR', 'SR', 'R'] as const).map(q => q + ' × ' + lineup.filter(p => p.player.quality === q).length)
    text(counts.join('     /     '), 990, 1376, 29, 'white', 'right')
  }
  text('绿茵青春物语', 540, 1477, 28, accent, 'center')
  return canvas
}

export function posterFileName(state: GameState, mode: PosterMode): string {
  return state.schoolName.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_') + '-' + titles[mode] + '.png'
}

const pngPrefix = 'data:image/png;base64,'
function pngDataUrl(canvas: HTMLCanvasElement): string {
  const url = canvas.toDataURL('image/png')
  if (!url.startsWith(pngPrefix) || url.length === pngPrefix.length) throw new Error('无法生成 PNG 文件')
  return url
}

export function renderPosterDataUrl(state: GameState, mode: PosterMode): string {
  return pngDataUrl(renderSquadPosterCanvas(state, mode))
}

async function pngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  if (typeof canvas.toBlob === 'function') {
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
    if (blob?.size) return blob
  }
  const binary = atob(pngDataUrl(canvas).slice(pngPrefix.length))
  return new Blob([Uint8Array.from(binary, c => c.charCodeAt(0))], { type: 'image/png' })
}

function download(fileName: string, url: string) {
  const link = document.createElement('a')
  link.download = fileName
  link.href = url
  document.body.appendChild(link)
  try { link.click() } finally { link.remove() }
}

export function downloadPosterPng(state: GameState, mode: PosterMode): string {
  const fileName = posterFileName(state, mode)
  download(fileName, renderPosterDataUrl(state, mode))
  return fileName
}

interface PosterBridge {
  isNativePlatform?: () => boolean
  Plugins?: {
    PosterSaver?: {
      savePng?: (options: { base64: string; fileName: string }) => Promise<{ saved: boolean; path?: string }>
    }
  }
}

export async function savePosterPng(state: GameState, mode: PosterMode): Promise<{
  method: 'native' | 'share' | 'download' | 'longpress'; fileName: string; path?: string
}> {
  const fileName = posterFileName(state, mode)
  const canvas = renderSquadPosterCanvas(state, mode)
  const { Capacitor } = globalThis as { Capacitor?: PosterBridge }
  const native = Capacitor?.isNativePlatform?.()
  if (native) {
    try {
      const saver = Capacitor?.Plugins?.PosterSaver
      if (saver?.savePng) {
        const base64 = pngDataUrl(canvas).slice(pngPrefix.length)
        const result = await saver.savePng({ base64, fileName })
        if (result.saved) return { method: 'native', fileName, path: result.path }
      }
    } catch { /* Older Android versions and storage errors use the web fallback. */ }
  }
  const nav = globalThis.navigator
  let blob: Blob | undefined
  if (typeof nav?.share === 'function' && typeof nav.canShare === 'function' && typeof File !== 'undefined') {
    blob = await pngBlob(canvas)
    const files = [new File([blob], fileName, { type: 'image/png' })]
    if (nav.canShare({ files })) {
      await nav.share({ files, title: fileName })
      return { method: 'share', fileName }
    }
  }
  if (native || /\bwv\b/i.test(nav?.userAgent ?? '')) {
    return { method: 'longpress', fileName }
  }
  if (typeof URL.createObjectURL === 'function' && typeof URL.revokeObjectURL === 'function') {
    const url = URL.createObjectURL(blob ?? await pngBlob(canvas))
    try { download(fileName, url) } finally {
      // Give the browser a chance to take ownership of the download first.
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    }
  } else {
    download(fileName, pngDataUrl(canvas))
  }
  return { method: 'download', fileName }
}
