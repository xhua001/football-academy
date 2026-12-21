import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QPortrait } from '../src/components/ui'
import { makePlayer } from '../src/data/players'
import { createMatch, substitute } from '../src/engine/matchEngine'
import { createInitialGameState, createProtagonist } from '../src/engine/protagonist'
import { schedulePracticeMatch } from '../src/engine/seasonEngine'
import { matchCanvas } from '../src/renderer/matchCanvas'
import * as sprites from '../src/renderer/playerSprite'

const member = (id: string, seed = 0) => makePlayer(id, id, 'MF', 35, seed)
let ready = true
class HeadImage {
  src = ''
  get naturalHeight() { return ready ? 8 * 160 : 0 }
  get naturalWidth() { return ready ? 7 * 160 : 0 }
}
beforeEach(() => {
  ready = true
  vi.stubGlobal('Image', HeadImage)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

// 记录实际绘制命令，避免依赖浏览器和字体栅格化。
function record(overrides: Partial<sprites.Athlete> = {}) {
  const moves: number[][] = []
  const images: number[][] = []
  const labels: string[] = []
  const scales: number[] = []
  let depth = 0
  const context = {
    save() { depth++ }, restore() { if (--depth < 0) throw Error('绘图状态下溢') },
    beginPath() {}, closePath() {}, fill() {}, stroke() {}, ellipse() {},
    scale(x: number) { scales.push(x) },
    translate(x: number, y: number) { moves.push([x,y]) },
    rotate(angle: number) { moves.push([angle]) },
    moveTo(x: number,y: number) { moves.push([x,y]) },
    lineTo(x: number,y: number) { moves.push([x,y]) },
    fillText(text: string) { labels.push(text) },
    drawImage(img: HeadImage, ...args: number[]) {
      expect(img.src).toMatch(/portraits\/heads\.png$/)
      images.push(args.slice(0,4))
    },
  }
  sprites.drawAthlete(context as unknown as CanvasRenderingContext2D, {
    player: member('前卫'), motion: 'idle', phase: 1, progress: .5, facing: 1, number: 17, ...overrides,
  })
  expect(depth).toBe(0)
  expect(moves.flat().every(Number.isFinite)).toBe(true)
  expect(labels).toEqual(['17'])
  return {moves, images, scales}
}

describe('球员形象', () => {
  it('24 张普通头像与两种主角身份按行选取独立格子', () => {
    const players = Array.from({length:24}, (_, i) => member(String(i), i))
    players.push(createProtagonist('队长','FW'), createProtagonist('华堂堂','GK'))
    players.forEach((player, i) => {
      expect(sprites.faceIndex(player)).toBe(i)
      expect(record({player}).images).toEqual([[i%7*160, Math.floor(i/7)*160,160,160]])
    })
  })

  it('名册与布阵和场上常态共用图集，换行、旧档与两种队长均对应同一格', () => {
    const players = Array.from({length:24}, (_, i) => member(String(i), i))
    players.push(createProtagonist('队长','FW'), createProtagonist('华堂堂','GK'), {...member('旧档'), portraitId:'99'})
    for (const player of players) {
      const {style} = QPortrait({p:player}).props
      expect(style.backgroundImage).toContain('assets/portraits/heads.png')
      expect(style.backgroundSize).toBe('700% 800%')
      const [x,y] = style.backgroundPosition.split(' ').map(parseFloat)
      const [left,top] = record({player}).images[0]
      expect(x * 6 * 160 / 100).toBeCloseTo(left)
      expect(y * 7 * 160 / 100).toBeCloseTo(top)
    }
  })

  it('普通球员和两种队长的头身同向，转身只翻回背号，庆祝用笑脸', () => {
    for(const player of [member('前卫'),createProtagonist('队长','MF'),createProtagonist('华堂堂','FW')]){
      for(const facing of [1,-1]){
        const idle=record({player,facing})
        expect(idle.scales).toEqual([facing,facing])
        const cheer=record({player,facing,motion:'cheer'})
        expect(cheer.images[0][1]).toBe(idle.images[0][1]+640)
        expect(cheer.scales).toEqual(idle.scales)
      }
    }
  })

  it('越界、非整数和无效旧头像都回退到第一格', () => {
    for (const portraitId of ['-1', '00', '25', '1.5', '坏数据', '']) {
      expect(sprites.faceIndex({...member('旧档'), portraitId})).toBe(0)
    }
  })

  it('校园优先保留替补主角，跳过缺失及重复首发，保留撞脸的不同队员', () => {
    const roster = Array.from({length:12}, (_, i) => member('队员'+i, i%2))
    const captain = createProtagonist('队长','FW')
    roster.push(captain)
    const ids = roster.slice(0,11).reverse().map(p => p.id)
    const team = sprites.campusTeam(roster, ['无此人',ids[0],...ids])
    expect(team.map(p => p.id)).toEqual([captain.id,...ids.slice(0,8)])
    expect(team[1].portraitId).toBe(team[3].portraitId)
    expect(sprites.campusTeam([],ids)).toEqual([])
  })

  it('图集未就绪仍绘制背号，加载完成后同一球员恢复头像', () => {
    ready = false
    expect(record().images).toHaveLength(0)
    ready = true
    expect(record({facing:-1}).images).toHaveLength(1)
    expect(record({facing:-1}).scales.slice(0,2)).toEqual([-1,-1])
  })

  it('行走、跑动、带球、传射、扑救、铲球和庆祝的动作随阶段变化，传球和射门有不同幅度', () => {
    const motions: sprites.Motion[] = ['walk','run','dribble','pass','shoot','dive','tackle','cheer']
    for (const motion of motions) {
      const timed = ['pass','shoot','dive','tackle'].includes(motion)
      const start = record(timed ? {motion, progress:0} : {motion, phase:0})
      const middle = record({motion})
      expect(middle.moves,motion).not.toEqual(start.moves)
      expect(middle.images).toEqual(start.images)
    }
    expect(record({motion:'pass'}).moves).not.toEqual(record({motion:'shoot'}).moves)
    expect(record({motion:'dribble'}).moves).not.toEqual(record({motion:'run'}).moves)
    expect(record({motion:'walk'}).moves).not.toEqual(record({motion:'run'}).moves)
  })

  it('非门将换入门将槽后用新球员扑救，换下者从 22 人画面消失', () => {
    const state = createInitialGameState('normal','实验高中','队长','FW')
    schedulePracticeMatch(state,'practice_1')
    const m = createMatch(state, () => .9)
    const outgoing = m.lineupIds[0]
    const incoming = m.benchIds.find(id => m.home.find(p => p.id===id)?.position!=='GK')!
    const draw = vi.spyOn(sprites,'drawAthlete')
    class Matrix {
      a = 1
      e = 0
      f = 0
      transformPoint(p: {x:number,y:number}) { return {...p} }
    }
    const gradient = () => ({addColorStop() {}})
    const ctx = new Proxy({
      createRadialGradient:gradient, createLinearGradient:gradient,
      getTransform:() => new Matrix(), measureText:() => ({width:50}),
    }, {get: (target, key) => Reflect.get(target,key) ?? (() => {})})
    const canvas = {clientWidth:1110, clientHeight:640, getContext:() => ctx}
    vi.stubGlobal('DOMMatrix',Matrix)
    vi.stubGlobal('document',{createElement:() => canvas})
    vi.stubGlobal('window',{addEventListener() {},removeEventListener() {}})
    vi.stubGlobal('ResizeObserver',class { observe() {} disconnect() {} })
    const pitch = matchCanvas(canvas as unknown as HTMLCanvasElement,m)
    try {
      pitch.draw(m,.1)
      expect(draw.mock.calls.some(([,a]) => a.keeper && a.player.id===outgoing)).toBe(true)
      draw.mockClear()
      substitute(m,outgoing,incoming)
      pitch.start(m,{type:'save',side:'away',playerId:m.away[9].id})
      pitch.draw(m,.42)
      const frame = draw.mock.calls.map(([,a]) => a)
      expect(frame).toHaveLength(22)
      expect(frame.some(a => a.player.id===outgoing)).toBe(false)
      expect(frame.filter(a => a.motion==='dive').map(a => [a.player.id,a.keeper])).toEqual([[incoming,true]])
      draw.mockClear()
      pitch.draw(m,.42)
      expect(draw.mock.calls.some(([,a]) => a.motion==='dive')).toBe(false)
    } finally {
      pitch.destroy()
    }
  })
})
