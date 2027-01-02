import type { Player } from '../data/players'
import { defaultClubIdentity, kitInk, type ClubKit } from '../data/clubIdentity'

export type Motion = 'idle' | 'walk' | 'run' | 'dribble' | 'pass' | 'shoot' | 'dive' | 'cheer' | 'tackle'
export type Athlete = {
  player: Player
  number: number
  kit?: ClubKit
  contrastColor?: string
  away?: boolean
  keeper?: boolean
  facing: number
  phase: number
  motion: Motion
  progress?: number
}

export function faceIndex(player: Player) {
  if (player.isProtagonist) return player.isHiddenHuaTangtang ? 25 : 24
  const id = Number(player.portraitId)
  return Number.isInteger(id) && id >= 1 && id <= 24 ? id - 1 : 0
}

export function campusTeam(roster: Player[], lineup: string[]) {
  const byId = new Map(roster.map(p => [p.id, p]))
  const starters = lineup.map(id => byId.get(id)).filter((p): p is Player => !!p)
  return [...new Set([...roster.filter(p => p.isProtagonist), ...starters, ...roster])].slice(0, 9)
}

export const headAtlas = {src:'./assets/portraits/heads.png', columns:7, rows:8, size:160} as const

let heads: HTMLImageElement | undefined
function headSheet() {
  if (!heads) {
    heads = new Image()
    heads.src = headAtlas.src
  }
  return heads
}

type Context = CanvasRenderingContext2D
const ink = '#102239'
const white = '#f6fdff'

// Keep the familiar red and keeper colours unless the school wears a similar shirt.
export function matchColors(home = defaultClubIdentity.homeKit) {
  const used = [home.primary]
  if (home.pattern !== 'solid') used.push(home.secondary)
  function choose(...choices: string[]) {
    const distance = (hex: string) => Math.min(...used.map(other => {
      const a = parseInt(hex.slice(1), 16), b = parseInt(other.slice(1), 16)
      return Math.hypot((a >> 16) - (b >> 16), (a >> 8 & 255) - (b >> 8 & 255), (a & 255) - (b & 255))
    }))
    const color = choices.find(c => distance(c) >= 120) ??
      choices.reduce((a, b) => distance(a) > distance(b) ? a : b)
    used.push(color)
    return color
  }
  return {
    away: choose('#e4334d', '#1254ce', '#111c35'),
    homeKeeper: choose('#ffb724', '#00e6f5', '#fc4eb3'),
    awayKeeper: choose('#9b64ed', '#c7fa33', '#262535'),
  }
}
const baseColors = matchColors()
const skinTones = ['#f7c596','#edb780','#f4c498','#ffcd9d','#f9cca0','#d99a65',
  '#f4bf8e','#ffca91','#f3c196','#d48a50','#f7bc89','#f5c697','#edb17e','#f7c89a',
  '#d78c58','#f9bb81','#f2bc8c','#edb981','#f6c18e','#f7c18c','#e29f6e','#c98150',
  '#f1b780','#db9462','#ffcc9d','#ffd1a6']

// Local coordinates are in pitch units. The ground contact is (0, 0).
export function drawAthlete(c: Context, a: Athlete) {
  const {motion,phase,keeper,away,player} = a
  const progress = Math.max(0, Math.min(1, a.progress ?? 0))
  const index = faceIndex(player)
  const skin = skinTones[index]
  const kit = away || keeper ? undefined : a.kit ?? defaultClubIdentity.homeKit
  const main = kit?.primary ?? a.contrastColor ??
    (keeper ? away ? baseColors.awayKeeper : baseColors.homeKeeper : baseColors.away)
  const shade = '#061a3666'
  const shorts = kit?.shorts ?? (away ? '#202942' : '#fcffff')
  const trim = kit?.secondary ?? (away ? '#fbd357' : white)
  const running = motion === 'run' || motion === 'dribble'
  const walk = motion === 'walk'
  const kick = motion === 'shoot' || motion === 'pass'
  const jump = motion === 'cheer' ? Math.abs(Math.sin(phase*.56)) : 0
  const dive = motion === 'dive' ? Math.sin(Math.PI*progress) : 0
  const slide = motion === 'tackle' ? Math.sin(Math.PI*progress) : 0
  const stride = motion === 'dribble' ? .55 : running ? .78 : walk ? .42 : 0
  const swing = Math.sin(phase)*stride
  const extension = kick ? Math.sin(Math.PI*progress) : 0
  const facing = a.facing < 0 ? -1 : 1
  const bob = -Math.abs(swing)*2.3 + jump*7 + dive*8
  c.save()
  c.scale(facing,1)
  c.lineCap='round'
  c.lineJoin='round'
  function line(x:number,y:number,u:number,v:number,width:number,color:string) {
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(u,v)
    c.strokeStyle=color
    c.lineWidth=width
    c.stroke()
  }
  function shape(points:number[],fill:string,edge=ink,thickness=1.25) {
    c.beginPath()
    c.moveTo(points[0],points[1])
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
    c.closePath()
    c.fillStyle=fill
    c.fill()
    if(thickness){c.strokeStyle=edge;c.lineWidth=thickness;c.stroke()}
  }
  // Rotate around the pelvis for a save. Arms extend before the glove contact.
  c.translate(-dive*13,-17-bob+slide*9)
  c.rotate(dive*1.32-slide*.8)
  function leg(side:number) {
    const near=side===1
    const step=swing*side
    const hip=side*4.2
    let thigh=step+.18*stride+side*.12
    let shin=thigh-Math.max(0,-Math.cos(phase)*side)*stride*1.45-.14*stride
    if(motion==='dribble' && near){
      const push=Math.max(0,Math.sin(phase))
      shin+=.42*push
      thigh+=.12*push
    }
    if(kick && near) {
      thigh=(motion==='shoot'?1.44:.99)*extension-.44*Math.cos(progress*Math.PI)*extension
      shin=thigh-1.08*Math.max(0,Math.cos(progress*Math.PI))*extension
    }
    if(jump || dive)shin-=(near ? .95:.48)*(jump+dive)
    if(slide){thigh+=slide*(near?1:1.85);shin+=slide*(near?1:.3)}
    const kx=hip+Math.sin(thigh)*7,ky=Math.cos(thigh)*7
    const x=kx+Math.sin(shin)*7.1,y=ky+Math.cos(shin)*7.1
    line(hip,0,kx,ky,7.6,ink)
    line(kx,ky,x,y,7.5,ink)
    line(hip,0,kx,ky,5.2,skin)
    line(kx,ky,x,y,5.2,near?white:'#bfd4d9')
    line(kx,ky,kx*.72+x*.28,ky*.72+y*.28,4.6,main)
    line(hip,0,hip*.35+kx*.65,ky*.65,9,ink)
    line(hip,0,hip*.35+kx*.65,ky*.65,6.8,shorts)
    line(hip+side*2,0,hip*.35+kx*.65+side*2,ky*.65,1.3,main)
    c.save()
    c.translate(x,y)
    c.rotate(-shin*.55)
    line(-1,0,4,.8,5.2,ink)
    line(-2,1.9,4.4,1.9,1.15,near?'#ffb849':white)

    c.restore()
  }
  leg(-1)
  leg(1)
  c.rotate((running ? .18 : walk ? .05 : 0)-extension*.23+.015*Math.sin(phase))
  const top=-12
  function arm(side:number) {
    const up=motion==='cheer'?1:dive
    const spread=1.6*up+extension*.8
    const shoulder=side*7.3
    const elbow=shoulder+side*(3.4+spread*3)-side*swing*6
    const ey=top+6-9*up-7*dive-2.4*extension
    const hand=elbow-side*swing*5+stride*3+side*(3*spread-10*dive)
    const hy=ey+5-9*stride-12*up-18*dive-5*extension
    line(elbow,ey,hand,hy,6.7,ink)
    line(elbow,ey,hand,hy,4.6,skin)
    line(shoulder,top,elbow,ey,7.6,ink)
    line(shoulder,top,elbow,ey,5.4,main)
    line(shoulder,top,shoulder*.45+elbow*.55,top*.45+ey*.55,5.5,trim)
    if(player.isProtagonist && side===1)line(elbow,ey,elbow*.78+shoulder*.22,ey*.78+top*.22,5.6,'#ffcd32')
    const glove=keeper?4:3
    line(hand,hy,hand+.4,hy+.5,2*glove+1.8,ink)
    line(hand,hy,hand+.4,hy+.5,2*glove,keeper?white:skin)
    if(keeper)line(hand-1.6,hy,hand+1.5,hy,1.5,shade)
  }
  // One mirror for the full silhouette. Counter-mirror only the shirt number.
  arm(1)
  shape([-9,-11,-7,-15,6,-15,9,-11,9,0,6,2,-7,2,-9,0],main,ink,1.6)
  if (kit?.pattern === 'stripes') {
    for (const x of [-6,0,6]) line(x,-11,x,-1,3,trim)
  } else if (kit?.pattern === 'sash') {
    shape([-8*facing,-12,-5*facing,-14,8*facing,-3,8*facing,0,6*facing,1,-8*facing,-10],trim,ink,0)
  } else if (kit?.pattern === 'hoops') {
    for (const y of [-9,-3]) line(-7,y,7,y,2.6,trim)
  }
  shape([-8,-10,-5,-6,-4,-1,5,1,-6,1,-8,0],shade,ink,0)
  shape([-8,-12,-6,-15,3,-12,7,-15,8,-12,3,-9],trim,ink,0)
  c.save()
  c.translate(.7,0)
  c.scale(facing,1)
  c.fillStyle=kitInk(main)
  c.strokeStyle=c.fillStyle === '#ffffff' ? ink : white
  c.lineWidth=2
  c.textAlign='center'
  c.textBaseline='alphabetic'
  c.font='900 10px Arial'
  c.strokeText?.(String(a.number),0,0)
  c.fillText(String(a.number),0,0)
  c.restore()
  arm(-1)
  const sheet=headSheet()
  const {columns,rows,size}=headAtlas
  if(sheet.naturalWidth && sheet.naturalHeight>=rows*size){
    c.translate(.8,-28)
    const row = Math.floor(index/columns) + (motion==='cheer' ? rows/2 : 0)
    c.drawImage(sheet,index%columns*size,row*size,size,size,-17,-17,34,34)
  }else{
    // The shirt and number remain usable on slow or offline first loads.
    c.beginPath()
    c.ellipse(1,-26,14,13,0,0,Math.PI*2)
    c.fillStyle=skin
    c.fill()
    c.strokeStyle=ink
    c.lineWidth=1.5
    c.stroke()
    shape([-12,-25,-13,-32,-6,-38,3,-40,13,-34,14,-28,8,-32,4,-28,-2,-31],ink)
    for(const x of [-1,6])line(x,-26,x,-24,1.7,ink)
  }
  c.restore()
}
