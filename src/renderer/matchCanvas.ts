import { drawAthlete, matchColors } from './playerSprite'
import type { ClubKit } from '../data/clubIdentity'
import { publicPlayerName } from '../engine/protagonist'
import { formations } from '../data/formations'
import type { FieldPlay, MatchState } from '../engine/matchEngine'

type Point = {x: number; y: number}
type Context = CanvasRenderingContext2D
type Scene = NonNullable<MatchState['keyMoment']>['kind']
export type PitchPlay = Omit<FieldPlay, 'type'> & {
  scene?: Scene
  type: FieldPlay['type'] | 'goal' | 'save' | 'miss'
}
const tau = Math.PI * 2
const clamp = (v: number, low = 0, high = 1) => Math.max(low, Math.min(high, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const center = {x: 500, y: 280}

function oval(c: Context, x: number, y: number, w: number, h: number, fill: string) {
  c.fillStyle = fill
  c.beginPath()
  c.ellipse(x, y, w, h, 0, 0, tau)
  c.fill()
}

function line(c: Context, x: number, y: number, endX: number, endY: number) {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(endX, endY)
  c.stroke()
}

// Cached at display resolution. Coordinates run from the home goal to the away goal.
function pitch(c: Context, lights: boolean, weather: MatchState['weather'] = 'sunny') {
  c.fillStyle = weather === 'night' ? '#0a3533' : weather === 'rainy' ? '#104349' : '#114b42'
  c.fillRect(-70, -60, 1140, 680)
  for (let i = 0; i < 16; i++) {
    c.fillStyle = weather === 'night'
      ? (i % 2 ? '#1c7c5c' : '#208662')
      : weather === 'rainy'
        ? (i % 2 ? '#208265' : '#248b69')
        : (i % 2 ? '#26976a' : '#299f6a')
    c.fillRect(i * 62.5, -15, 63, 590)
  }
  for (let y = -10; y < 575; y += 4) {
    c.fillStyle = '#092f3510'
    c.fillRect(0, y, 1000, 1)
  }
  const shade = c.createRadialGradient(490, 260, 95, 500, 280, 600)
  shade.addColorStop(0, weather === 'night' ? '#86ffe626' : weather === 'rainy' ? '#9be8ff1c' : '#b4ff7229')
  shade.addColorStop(1, weather === 'night' ? '#00152470' : '#002c394d')
  c.fillStyle = shade
  c.fillRect(-55, -20, 1110, 600)
  c.lineWidth = 2.6
  c.strokeStyle = '#f5ffeddf'
  c.strokeRect(0, 0, 1000, 560)
  line(c, 500, 0, 500, 560)
  c.beginPath()
  c.arc(500, 280, 82, 0, tau)
  c.stroke()
  oval(c, 500, 280, 4, 4, '#fff')
  for (const edge of [0, 1000]) {
    c.save()
    c.translate(edge, 0)
    c.scale(edge ? -1 : 1, 1)
    c.strokeRect(0, 111, 157, 338)
    c.strokeRect(0, 194, 53, 172)
    oval(c, 105, 280, 3.5, 3.5, '#fff')
    c.beginPath()
    c.arc(105, 280, 82, -.88, .88)
    c.stroke()
    for (const y of [0, 560]) {
      c.beginPath()
      c.arc(0, y, 13, y ? -Math.PI/2 : 0, y ? 0 : Math.PI/2)
      c.stroke()
      c.fillStyle = '#ffda64'
      c.fillRect(-4, y - 9, 4, 11)
      if (!lights) continue
      const glow = c.createRadialGradient(48, y, 5, 48, y, 280)
      glow.addColorStop(0, '#ecffffbb')
      glow.addColorStop(.2, '#aeedff55')
      glow.addColorStop(1, '#c3ffff00')
      c.fillStyle = glow
      c.fillRect(-60, y - 300, 400, 600)
    }
    c.restore()
  }
}

function net(c: Context, edge: number, age: number) {
  c.save()
  c.translate(edge, 280)
  c.scale(edge ? 1 : -1, 1)
  const wave = Math.sin(age * 26) * Math.exp(-age * 4)
  c.strokeStyle = '#ffffffa8'
  c.lineWidth = 1.2
  c.fillStyle = '#d0ffff30'
  c.fillRect(0, -50, 32, 100)
  for (let i = 0; i <= 4; i++) {
    c.beginPath()
    c.moveTo(i * 8, -50)
    c.quadraticCurveTo(i * (8 + 6 * wave), 0, i * 8, 50)
    c.stroke()
  }
  for (let y = -50; y <= 50; y += 10) line(c, 0, y, 32 + 12 * wave * (1 - (y/50)**2), y)
  c.lineWidth = 5
  c.strokeStyle = 'white'
  line(c, 0, -51, 0, 51)
  if (age < 1.3) {
    c.globalAlpha = clamp(1.3 - age)
    for (let i = 0; i < 64; i++) {
      const angle = (i * 2.4) % Math.PI - Math.PI / 2
      const d = (90 + (i * 47) % 190) * age
      c.fillStyle = ['#fff8aa', '#ffb92e', '#5effec', '#fff'][i % 4]
      c.fillRect(-Math.cos(angle)*d, Math.sin(angle)*d - age*80 + 100*age**2, 5, 8)
    }
  }
  c.restore()
}

function markers(c: Context, stamina: number, possession: boolean, aura: number) {
  oval(c, 2, 2, 19, 7, '#00342e66')
  if (aura) {
    oval(c, 0, -13, 23 + aura*4, 29 + aura*4, 'rgba(255,212,42,' + (.13 + aura*.2) + ')')
  }
  c.lineWidth = 3
  c.strokeStyle = '#103349aa'
  c.beginPath()
  c.ellipse(0, 1, 18, 7, 0, 0, tau)
  c.stroke()
  c.strokeStyle = stamina < .35 ? '#ff8549' : '#a4ff8b'
  c.beginPath()
  c.ellipse(0, 1, 18, 7, 0, 0, tau * stamina)
  c.stroke()
  if (possession) {
    c.strokeStyle = '#ffed62'
    c.beginPath()
    c.ellipse(0, 0, 24, 11, 0, 0, tau)
    c.stroke()
    c.fillStyle = '#ffed62'
    c.beginPath()
    c.moveTo(-7, -74)
    c.lineTo(7, -74)
    c.lineTo(0, -65)
    c.fill()
  }

}

function football(c: Context, height: number, time: number) {
  oval(c, 2, 1, 9, 4, '#00292388')
  c.translate(0, -6 - height)
  c.rotate(time * 8)
  oval(c, 0, 0, 9.5, 9.5, '#102d3d')
  oval(c, 0, 0, 8.5, 8.5, 'white')
  oval(c, 0, 0, 3.4, 3.4, '#142740')
  for (let i = 0; i < 5; i++) {
    c.rotate(tau/5)
    oval(c, 7, 0, 1.6, 2.6, '#142740')
  }
}

// Keeper decisions use team-average shooting. The engine names a specific
// attacker only on a goal, so use one consistent forward for the preview.
export function opposingForward(m:MatchState) {
  return m.away.slice(0,11).filter(p=>p.position==='FW').reduce((a,b)=>a.stats.shooting>=b.stats.shooting?a:b)
}

export function matchCanvas(canvas: HTMLCanvasElement, initial: MatchState, homeKit?: ClubKit) {
  const colors = matchColors(homeKit)
  const ctx = canvas.getContext('2d')!
  const turf = document.createElement('canvas')
  const grass = turf.getContext('2d')!
  const cup = initial.tier.endsWith('_cup')
  const lights = cup || initial.weather === 'night'
  let slots = [...formations[initial.formation].slots, ...formations['4-4-2'].slots]
  let swapped = initial.minute > 45 || initial.halftimeDone
  const baseRunner = (slot: {x: number; y: number}, i: number, flip: boolean) => ({
    x: (i < 11) !== flip ? (1 - slot.y) * 560 : 440 + slot.y * 560,
    y: slot.x * 560,
  })
  const runners = slots.map((slot, i) => baseRunner(slot, i, swapped))
  const directions = runners.map((_, i): number => (i < 11 ? 1 : -1) * (swapped ? -1 : 1))
  let ball = {...center}, from = {...center}
  let currentPlay: PitchPlay | undefined
  let passer = -1, passDirection = 1, formation = initial.formation
  let recipient = -1, elapsed = 0, time = 0, pressure = 0
  let leader = initial.leaderId
  let vertical = false, factor = 1
  let transform = new DOMMatrix()
  let lastFrame: MatchState | undefined

  function resize() {
    lastFrame = undefined
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = canvas.width = turf.width = Math.max(1, Math.round(canvas.clientWidth*dpr))
    const h = canvas.height = turf.height = Math.max(1, Math.round(canvas.clientHeight*dpr))
    vertical = h > w
    const length = vertical ? h : w, width = vertical ? w : h
    const sx = Math.min(length/1110, width/510)
    const sy = Math.min(width/640, sx*1.12)
    factor = Math.min(sx, sy*1.14)
    grass.translate(w/2, h/2)
    if (vertical) grass.rotate(-Math.PI/2)
    grass.scale(sx, sy)
    grass.translate(-500, -280)
    transform = grass.getTransform()
    pitch(grass, lights, initial.weather)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  window.addEventListener('resize', resize)
  resize()

  // Keep faces, numbers and ball height upright even on a portrait pitch.
  function sprite(p: Point) {
    const screen = transform.transformPoint(p)
    const size = factor * (.91 + .18 * screen.y / canvas.height)
    ctx.setTransform(size, 0, 0, size, screen.x, screen.y)
  }

  function start(m: MatchState, next: PitchPlay) {
    lastFrame = undefined
    passer = currentPlay?.side === next.side && (currentPlay.type === 'pass' || currentPlay.type === 'tackle') ? recipient : -1
    currentPlay = next
    elapsed = 0
    from = {...ball}
    const home = next.side === 'home'
    const ids = home ? m.lineupIds : m.away.slice(0,11).map(p => p.id)
    const slot = ids.indexOf(next.playerId ?? '')
    const offset = home ? 0 : 11
    // Engine possession has no named receiver. Prefer nearby passing lanes, rotating runs.
    if (slot >= 0) recipient = offset + slot
    else {
      const previous = recipient
      let best = Infinity
      for (let i = offset+1; i < offset+11; i++) {
        if (i === previous) continue
        const p = runners[i]
        const distance = Math.hypot(p.x-ball.x, p.y-ball.y)
        const cost = distance + 115*Math.sin(i*13.4 + m.minute*4.7)
        if (cost < best) {recipient = i; best = cost}
      }
    }
    if(passer>=0 && recipient>=0){
      const dx=transform.transformPoint(runners[recipient]).x-transform.transformPoint(runners[passer]).x
      passDirection=Math.sign(dx)||directions[passer]
    }
    const at = (i:number) => home ? m.home.find(p=>p.id===ids[i]) : m.away[i-11]
    return {receiver:at(recipient), passer:passer<0 ? undefined : at(passer)}
  }

  function restart(at:'center'|'spot'|'keeper'='center') {
    lastFrame = undefined
    passer = -1
    const homeDir = swapped ? -1 : 1
    directions.forEach((_,i)=>{directions[i]=(i<11?1:-1)*homeDir})
    if (at==='keeper' && currentPlay) {
      const home=currentPlay.side==='away'
      recipient=home?0:11
      currentPlay={type:'pass',side:home?'home':'away'}
      elapsed=1
      ball={...runners[recipient]}
    } else {
      currentPlay=undefined
      recipient=-1
      if (at==='center') ball={...center}
    }
  }

  function draw(m: MatchState, dt: number, replaying=false) {
    if (!dt && m === lastFrame) return
    lastFrame = m
    if (formation !== m.formation) {
      formation = m.formation
      slots = [...formations[formation].slots, ...formations['4-4-2'].slots]
    }
    const secondHalf = m.minute > 45 || m.halftimeDone
    const homeAttackDir = secondHalf ? -1 : 1
    if (secondHalf !== swapped) {
      swapped = secondHalf
      slots.forEach((slot, i) => Object.assign(runners[i], baseRunner(slot, i, swapped)))
      directions.forEach((_, i) => { directions[i] = (i < 11 ? 1 : -1) * homeAttackDir })
      ball = { ...center }
      from = { ...center }
    }
    elapsed += dt
    time += dt
    if (m.leaderId !== leader) {leader = m.leaderId; pressure = time}
    // A scheduled decision can coincide with an earlier goal in the replay queue.
    const waiting = replaying ? null : m.keyMoment
    const play = waiting ? undefined : currentPlay
    const scene = waiting?.kind ?? play?.scene
    const home = waiting ? scene !== 'keeper_save' : play?.side === 'home'
    const target = waiting ? home ? m.lineupIds.indexOf(waiting.playerId) :
      11+m.away.indexOf(opposingForward(m)) : recipient
    const kicker = scene==='corner' ? (target===6 ? 7 : 6) : -1
    const sign = (home ? 1 : -1) * homeAttackDir
    const shot = play?.type === 'pass' || play?.type === 'tackle' ? undefined : play
    const release = scene==='corner' ? .32 : .16
    const flight = shot ? clamp((elapsed - release)/.34) : 0
    const impact = shot?.type === 'goal' && flight === 1 ? Math.max(0, elapsed - release - .34) : 10
    const side = m.minute % 2 ? 1 : -1
    const keeper = home ? 11 : 0
    const dive = shot ? Math.sin(Math.PI * clamp((elapsed-.22)/.52)) * side : 0
    const intent = {attack: 51, balanced: 0, defend: -40}[m.mentality]
    const ids = [...m.lineupIds, ...m.away.slice(0,11).map(p => p.id)]
    const follow = 1 - Math.exp(-dt*4)
    // Stage dead balls directly, mirroring ends in the second half.
    function staged(kind:Scene,i:number):Point {
      const slot=slots[i], attacking=(i<11)===home
      const run=waiting?0:clamp(elapsed/release)
      let pt:Point
      if (i===keeper) {
        const advance=kind==='one_on_one'?64+run*18:kind==='keeper_save'?37:12
        pt={x:home?1000-advance:advance,y:280+dive*(shot?.type==='goal'?-25:31)}
      } else if (i===target) {
        switch(kind) {
          case 'penalty': pt={x:877,y:277}; break
          case 'one_on_one': pt={x:788+run*66,y:224+run*30}; break
          case 'keeper_save': pt={x:182-run*38,y:332-run*17}; break
          case 'free_kick': pt={x:761,y:268}; break
          case 'corner': pt={x:858+run*37,y:276}; break
        }
      } else if (i===kicker) {
        pt={x:979,y:21}
      } else if (kind==='free_kick' && i>=12 && i<=15) {
        pt={x:865,y:209+(i-12)*43}
      } else if (kind==='corner' && slot.position!=='GK' && !attacking && i<=15) {
        pt={x:927,y:166+62*(i-12)}
      } else if (kind==='corner' && slot.position!=='GK' && attacking && i>=5) {
        pt={x:807+run*36,y:135+(i-5)*56}
      } else if (slot.position==='GK') {
        pt={x:home?38:962,y:280}
      } else {
        const depth=attacking ? 180+(1-slot.y)*500 : 744-(1-slot.y)*292
        pt={x:home?depth:1000-depth,y:slot.x*560+(attacking?-15:15)}
      }
      return secondHalf ? {x:1000-pt.x,y:pt.y} : pt
    }
    runners.forEach((p,i) => {
      if (scene) { Object.assign(p,staged(scene,i)); return }
      const slot = slots[i], dir = (i < 11 ? 1 : -1) * homeAttackDir
      const run = time*2.6 + i*2.3
      const possession = play ? dir * sign : 0
      const depth = play ? 185 + (1-slot.y)*594 + 76*possession : (1-slot.y)*535
      let x = 500 + dir*(depth-500) + (ball.x-500)*.27 + Math.sin(run)*23 + (i<11 ? intent*homeAttackDir : 0)
      let y = slot.x*560 + (ball.y-280)*.24 + Math.cos(run)*22
      if (i === target) {
        x += dir * (shot ? 65 : 23)
        y = mix(y, ball.y, .25)
      }
      if (slot.position === 'GK') {
        x = dir === 1 ? 34 : 966
        y = 280 + clamp((ball.y-280)*.17,-29,29)
        if (i === keeper && shot) y = 280 + dive * (shot.type === 'goal' ? -25 : 31)
      }
      // The pitch can rotate 90 degrees. Resolve left/right in screen coordinates.
      const dx=vertical ? y-p.y : x-p.x
      if(Math.abs(dx)>5 && dt>0)directions[i]=Math.sign(dx)
      p.x = mix(p.x, clamp(x, 25, 975), follow)
      p.y = mix(p.y, clamp(y, 47, 536), follow)
    })
    // Separate opponents crossing the same lane.
    if (!scene && dt > 0) for (let i=1; i<11; i++) for (let j=12; j<22; j++) {
      const a = runners[i], b = runners[j]
      const dx = a.x-b.x, dy = a.y-b.y, dist = Math.hypot(dx,dy)
      if (dist >= 53) continue
      const push = (53-dist)*.5 / Math.max(1,dist)
      a.x += dx*push; b.x -= dx*push
      a.y += dy*push; b.y -= dy*push
    }

    let height = 0
    const receiver = runners[target]
    let passEnd:Point|undefined
    if (receiver) {
      const pass = clamp(elapsed / (shot ? release : .43))
      const touch = shot || waiting ? 0 : 4*Math.sin(time*13+target-.55)
      const foot = {x:receiver.x+sign*(18+touch), y:receiver.y+3}
      const start = kicker>=0 ? {x:secondHalf?8:992,y:9} : scene ? foot : from
      const t = waiting ? 0 : pass
      ball = {x:mix(start.x,foot.x,t), y:mix(start.y,foot.y,t)}
      height = Math.sin(t*Math.PI)*(kicker>=0?64:scene?0:7)
      if (play?.type==='pass') {
        passEnd=foot
        ball.y-=4*t*(1-t)*18
      }
      if (shot && flight > 0) {
        const miss = shot.type === 'miss'
        const finish = shot.type === 'goal' || miss
          ? {x:500 + sign*520, y:280 + side*(miss ? 76 : 32)} : runners[keeper]
        const arc = Math.sin(flight*Math.PI)
        ball = {x:mix(foot.x,finish.x,flight), y:mix(foot.y,finish.y,flight)-side*arc*48}
        height = arc*51 + (shot.type==='save' ? flight*16 : 0)
      }
    }

    ctx.resetTransform()
    ctx.clearRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(turf,0,0)
    ctx.setTransform(transform)
    net(ctx, 0, sign < 0 ? impact : 10)
    net(ctx, 1000, sign > 0 ? impact : 10)
    if (leader && time-pressure < 2.5) {
      const origin = runners[m.lineupIds.indexOf(leader)]
      if (origin) for (let i=0; i<3; i++) {
        const age = time-pressure-i*.28
        if (age <= 0 || age >= 1.9) continue
        ctx.strokeStyle = 'rgba(255,224,95,' + (1-age/1.9) + ')'
        ctx.lineWidth = 6
        ctx.beginPath()
        ctx.arc(origin.x,origin.y,age*525,0,tau)
        ctx.stroke()
      }
    }
    if (passEnd && elapsed<.66) {
      ctx.save()
      ctx.lineWidth=3
      ctx.strokeStyle='#ccfffbce'
      ctx.beginPath()
      if (elapsed<.43) {
        ctx.setLineDash([9,7])
        ctx.moveTo(from.x,from.y)
        ctx.quadraticCurveTo((from.x+passEnd.x)/2,(from.y+passEnd.y)/2-36,passEnd.x,passEnd.y)
      } else {
        const age=clamp((elapsed-.43)/.23)
        ctx.globalAlpha=1-age
        ctx.ellipse(receiver.x,receiver.y,19+age*35,7+age*13,0,0,tau)
      }
      ctx.stroke()
      ctx.restore()
    }
    const labels:Array<{index:number;text:string;core:boolean}>=[]
    const burst = m.burstUntil > 0 && m.burstUntil >= m.minute
    const order = runners.map((_,i)=>i).sort((a,b)=>vertical
      ? runners[b].x-runners[a].x : runners[a].y-runners[b].y)
    for (const i of order) {
      const id = ids[i]
      const away = i >= 11
      const p = away ? m.away[i-11] : m.home.find(player => player.id === id)
      if (!p) continue
      const number = away ? i-10 : p.jerseyNumber ?? m.home.indexOf(p)+1
      const fatigue = p.fatigue + (i<11 ? m.fatigue[id] ?? 0 : 0)
      sprite(runners[i])
      const held = shot && flight === 1 && (shot.type === 'save' || shot.type === 'shot')
      const holder = kicker>=0 && (waiting||elapsed<.18) ? kicker :
        play?.type==='pass' && passer>=0 && elapsed<.12 ? passer : target
      const owns = held ? i === keeper : i === holder && (!shot || flight === 0)
      const phase = time * 13 + i
      const passing = !waiting && i === (kicker>=0?kicker:scene?-1:passer) && elapsed < .26 && i !== target
      const shooting = !!shot && i === target && elapsed < .38
      const saving = i === keeper && !!shot && elapsed > .22 && elapsed < .74
      const tackling = play?.type === 'tackle' && i === target && elapsed < .46
      const cheering = impact < 2.6 && (i === target || (i<11) === home && slots[i].position==='FW')
      const motion = cheering ? 'cheer' : saving ? 'dive' : shooting ? 'shoot' :
        tackling ? 'tackle' : passing ? 'pass' : owns && !held ? 'dribble' :
        slots[i].position === 'GK' || !play ? 'idle' : 'run'
      const progress = saving ? (elapsed-.22)/.52 : elapsed/(shooting ? .38 : tackling ? .46 : .26)
      const attackDirection = (i<11 ? 1 : -1) * homeAttackDir
      const cornerFacing = kicker >= 0 && i === kicker && target >= 0
        ? Math.sign(transform.transformPoint(runners[target]).x - transform.transformPoint(runners[kicker]).x) || -homeAttackDir
        : 0
      const facing = cornerFacing ? cornerFacing :
        passing ? passDirection :
        saving && vertical ? (shot?.type === 'goal' ? -Math.sign(dive) : Math.sign(dive)) :
        shooting || owns || slots[i].position==='GK' || !play ? attackDirection : directions[i]
      markers(ctx,clamp(1-fatigue/100),owns,burst && i<11 ? .55 + .45*Math.sin(time*7) : 0)
      const isKeeper = slots[i].position === 'GK'
      const contrastColor = isKeeper ? (away ? colors.awayKeeper : colors.homeKeeper) : away ? colors.away : undefined
      drawAthlete(ctx,{player:p,number,motion,phase,progress,facing,away,keeper:isKeeper,
        kit: !away && !isKeeper ? homeKit : undefined, contrastColor})
      const core=!!p.isProtagonist || p.traits.includes('true_leader')
      if (owns || core || i===target && (shot || waiting) || i===keeper && scene==='keeper_save') {
        labels.push({index:i,core,text:number+' '+publicPlayerName(p)})
      }
    }
    if (play && (scene ? flight>0 && flight<1 || kicker>=0 && elapsed<release : elapsed<.5)) {
      const start = shot && flight > 0 ? receiver : kicker>=0 ? runners[kicker] : from
      const head = transform.transformPoint(ball)
      const tail = transform.transformPoint({x:mix(start.x,ball.x,.68), y:mix(start.y,ball.y,.68)})
      head.y -= (height+6)*factor
      ctx.resetTransform()
      const trail = ctx.createLinearGradient(tail.x,tail.y,head.x,head.y)
      trail.addColorStop(0,'#ffffff00')
      trail.addColorStop(1,shot?'#ffdf59':'#ffffffba')
      ctx.lineWidth = (shot?10:5)*factor
      ctx.strokeStyle = trail
      line(ctx,tail.x,tail.y,head.x,head.y)
    }
    sprite(ball)
    football(ctx,height,time)

    // Real-time weather atmosphere layer (screen-space, crisp on any orientation)
    if (m.weather === 'rainy' || m.weather === 'windy' || m.weather === 'night') {
      ctx.save()
      ctx.resetTransform()
      const cw = canvas.width, ch = canvas.height
      if (m.weather === 'rainy') {
        ctx.strokeStyle = 'rgba(214,243,255,0.38)'
        ctx.lineWidth = Math.max(1.2, factor * 1.1)
        ctx.beginPath()
        for (let i = 0; i < 46; i++) {
          const rx = ((i * 97.3 + time * 140) % (cw + 120)) - 60
          const ry = ((i * 67.1 + time * 560) % (ch + 120)) - 60
          ctx.moveTo(rx, ry)
          ctx.lineTo(rx - 14 * factor, ry + 34 * factor)
        }
        ctx.stroke()
      } else if (m.weather === 'windy') {
        ctx.strokeStyle = 'rgba(255,255,255,0.26)'
        ctx.lineWidth = Math.max(1.5, factor * 1.4)
        for (let i = 0; i < 12; i++) {
          const wx = ((i * 173 + time * (260 + (i % 3) * 70)) % (cw + 220)) - 110
          const wy = ((i * 89) % ch)
          ctx.beginPath()
          ctx.moveTo(wx, wy)
          ctx.quadraticCurveTo(wx + 42 * factor, wy - 7 * factor, wx + 86 * factor, wy + 2 * factor)
          ctx.stroke()
        }
      } else if (m.weather === 'night') {
        const vig = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.25, cw / 2, ch / 2, Math.max(cw, ch) * 0.72)
        vig.addColorStop(0, 'rgba(0,0,0,0)')
        vig.addColorStop(1, 'rgba(4,16,32,0.24)')
        ctx.fillStyle = vig
        ctx.fillRect(0, 0, cw, ch)
      }
      ctx.restore()
    }

    // Keep names upright and legible even on a short landscape pitch.
    const scale=Math.max(factor,canvas.width/Math.max(1,canvas.clientWidth)*.68)
    const placed:Point[]=[]
    for (const {index,text,core} of labels) {
      const point=transform.transformPoint(runners[index])
      ctx.setTransform(scale,0,0,scale,0,0)
      ctx.font='bold 17px system-ui'
      ctx.textAlign='center'
      const w=Math.min(150,ctx.measureText(text).width+16)
      const x=clamp(point.x/scale,w/2+2,canvas.width/scale-w/2-2)
      const above=(point.y-80*factor)/scale
      let y=above<20 ? point.y/scale+24 : above
      if (placed.some(p=>Math.abs(p.x-x)<w && Math.abs(p.y-y)<26)) y=above>=48?above-27:y+27
      y=clamp(y,19,canvas.height/scale-8)
      placed.push({x,y})
      ctx.fillStyle=index<11?'#062a36dd':'#681631e0'
      ctx.beginPath()
      ctx.roundRect(x-w/2,y-18,w,25,6)
      ctx.fill()
      ctx.fillStyle=core?'#ffe073':'#fff'
      ctx.fillText(text,x,y,w-10)
    }
    const flash=play?.type==='tackle'?'抢断!':shot?.type==='save'?'神扑!':shot?.type==='miss'?'偏出':''
    const age=elapsed-(play?.type==='tackle' ? .28 : release+.28)
    if (flash && age>=0 && age<.52) {
      const point=transform.transformPoint(shot?.type==='save'?runners[keeper]:ball)
      ctx.save()
      ctx.setTransform(scale,0,0,scale,0,0)
      ctx.textAlign='center'
      ctx.font='italic 900 24px system-ui'
      ctx.globalAlpha=clamp((.52-age)*5)
      const x=clamp(point.x/scale,45,canvas.width/scale-45)
      const y=clamp(point.y/scale-27-age*65,26,canvas.height/scale-6)
      ctx.lineWidth=5
      ctx.strokeStyle='#092a42'
      ctx.strokeText(flash,x,y)
      ctx.fillStyle='#fff58a'
      ctx.fillText(flash,x,y)
      ctx.restore()
    }
  }
  return {draw, start, restart, destroy() {
    observer.disconnect()
    window.removeEventListener('resize',resize)
  }}
}
