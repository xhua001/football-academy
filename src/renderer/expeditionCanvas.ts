import type {Player} from '../data/players'
import type {ExpeditionFrame} from '../engine/expedition'
import {drawAthlete, type Motion} from './playerSprite'
import {camp,chest,football,monster,oval,scenery,shape,spark} from './expeditionArt'

type Brush=CanvasRenderingContext2D
const clamp=(v:number)=>Math.max(0,Math.min(v,1))
const mix=(x:number,y:number,p:number)=>x+(y-x)*p
const shadow='#10233655'

function burst(c:Brush,x:number,y:number,p:number,healing=false) {
  if(p<=0||p>=1)return
  c.save()
  c.globalAlpha=1-p*p
  for(let i=0;i<9;i++){
    const a=i*2.4,d=(24+38*p)*(1-i*.04)
    spark(c,x+Math.cos(a)*d,y+Math.sin(a)*d-12*p,i%2?7:12,i%2?'#fff':healing?'#52ffbe':'#ffdf55')
  }
  c.restore()
}

function projectile(c:Brush,startX:number,startY:number,endX:number,endY:number,progress:number,counter:boolean){
  if(progress<0||progress>=1)return
  const x=mix(startX,endX,progress)
  const y=mix(startY,endY,progress)-Math.sin(progress*Math.PI)*33
  for(let i=4;i>0;i--){
    const fraction=Math.max(0,progress-i*.046)
    const tailX=mix(startX,endX,fraction)
    const tailY=mix(startY,endY,fraction)-Math.sin(fraction*Math.PI)*33
    oval(c,tailX,tailY,13-i*2,13-i*2,counter?'#ff56366b':'#fffba59c')
  }
  if(counter){
    oval(c,x,y,13,13,'#fb633f','#7d2d3b',2)
    spark(c,x,y,11,'#fff58c')
  }else football(c,x,y,11,progress*11)
}

function encounter(c:Brush,x:number,stage:number,frame:ExpeditionFrame,p:number,t:number){
  const {kind,action}=frame
  c.save()
  c.translate(x,157)
  if(kind==='end'){
    oval(c,0,0,32,6,shadow)
    shape(c,[-4,0,-4,-108,4,-108,4,0],'#fff5cd','#173050')
    oval(c,0,-110,7,7,'#ffc838','#173050')
    const wave=Math.sin(t*6)*4
    shape(c,[4,-103,65,-96+wave,49,-77+wave,65,-55+wave,4,-65],'#ec4146','#173050')
    football(c,26,-81+wave*.5,13,0)
  }else if(action==='loot'||kind==='chest'){
    const open=action==='loot'
    oval(c,0,0,48,9,shadow)
    c.translate(0,-20)
    c.scale(1.14,1.14)
    chest(c,open)
    if(open)for(let i=0;i<7;i++){
      const f=(i/7+t*1.35)%1
      const dx=Math.sin(i*2.41)*47,dy=-22-f*64
      oval(c,dx,dy,4+3*Math.sin(f*11),8,'#ffcb31','#b96223')
      spark(c,dx-1,dy-2,5,'#fffee3')
    }
  }else if(kind==='camp'){
    oval(c,1,0,60,10,shadow)
    c.translate(0,-27)
    camp(c,t)
  }else if(kind==='boss'||kind==='elite'||kind==='mob'){
    const size=kind==='boss'?1.23:kind==='elite'?1.03:.86
    const hit=action==='kick'?Math.sin(Math.PI*clamp((p-.69)/.31)):0
    const attack=action==='counter'?Math.sin(Math.PI*clamp(p/.6)):0
    const pop=action==='enter'?Math.sin(p*Math.PI):0
    const hovering=kind==='boss'&&[1,2,3,8,9,10,11].includes(stage)
    const offset=hit*13-attack*27
    const bounce=hovering?10+Math.sin(t*4)*5:Math.abs(Math.sin(t*4))*4
    oval(c,offset,0,41*size,7*size,shadow)
    c.translate(offset,-44*size-bounce-pop*13-hit*8)
    c.rotate(.13*hit-.09*attack)
    c.scale(size*(1+.07*hit),size*(1-.09*hit+.08*pop))
    monster(c,stage,t,kind)
  }
  c.restore()
}

/** The caller owns DPR and playback. The scene derives solely from the current
 * frame and elapsed playback time, so pause, speed changes and skip need no reset. */
export function drawExpedition(
  c:Brush,width:number,height:number,stage:number,players:Player[],
  frame:ExpeditionFrame,progress:number,time:number
){
  if(width<=0||height<=0)return
  const p=clamp(progress),t=time/1000
  const {action,from,distance,actor}=frame
  const walking=action==='walk',retreat=action==='retreat'
  const kicking=action==='kick',counter=action==='counter'
  const cheering=action==='finish'||action==='loot'||(action==='heal'&&frame.kind==='camp')
  const travelled=walking?mix(from,distance,p):distance
  const w=Math.max(385,width*200/height)
  const enemyX=w*.797
  const strike=clamp((p-.69)/.31)
  const recoil=Math.sin(strike*Math.PI)
  c.save()
  c.lineCap='round'
  c.lineJoin='round'
  c.scale(width/w,height/200)
  scenery(c,w,stage,travelled*17,t)
  encounter(c,enemyX+(distance-travelled)*17,stage,frame,p,t)

  // A staggered formation keeps the five faces clear while leaving space for shots.
  const size=Math.min(1.48,w*.00284)
  const positions=players.slice(0,5).map((player,i)=>{
    const x=w*(.515-i*.109)
    const y=i%2?144:169
    const active=i===actor
    const dash=active&&kicking?Math.sin(Math.PI*p)*13:0
    const impact=counter?recoil*(active?9:3):0
    const motion:Motion=walking?'walk':retreat?'run':cheering||(action==='heal'&&active)?'cheer':
      active&&kicking?'shoot':active&&counter?'tackle':'idle'
    return {player,i,x:x+dash-impact-(retreat?p*22:0),y,active,motion}
  })
  const shooter=positions[actor]??positions[0]
  for(const {player,i,x,y,active,motion} of positions.sort((a,b)=>a.y-b.y)){
    const key=active&&(kicking||counter)
    oval(c,x,y,16*size,4.5*size,shadow)
    if(key)oval(c,x,y,21*size,5*size,'#ffdf6e69','#fffee0',2)
    if(walking){
      const phase=(t*2.4+i*.4)%1
      oval(c,x-8-phase*24,y-5*phase,6-5*phase,4-3*phase,'#fff6ca96')
    }
    c.save()
    c.translate(x,y)
    c.scale(size,size)
    drawAthlete(c,{player,number:i+1,keeper:i===3,facing:retreat?-1:1,motion,
      phase:t*(walking||retreat?11:5)+i*1.7,progress:kicking?clamp(p*1.5):p})
    c.restore()
    if(action==='heal'){
      const top=y-70*size-18*p
      shape(c,[x-3,top-9,x+3,top-9,x+3,top-3,x+9,top-3,x+9,top+3,x+3,top+3,x+3,top+9,x-3,top+9,x-3,top+3,x-9,top+3,x-9,top-3,x-3,top-3],'#46ec99','#146c59')
    }
  }
  if(shooter&&(kicking||counter)){
    const enemyY=frame.kind==='boss'?94:113
    const contactX=shooter.x+15*size
    const flight=(p-.24)/.48
    if(kicking){
      projectile(c,contactX,shooter.y-13*size,enemyX,enemyY,flight,false)
      burst(c,enemyX-16,enemyY,strike)
    }else{
      projectile(c,enemyX-33,enemyY,contactX,shooter.y-26*size,flight,true)
      burst(c,contactX,shooter.y-26*size,strike)
    }
  }
  if(cheering)burst(c,enemyX,86,p,action==='heal')
  c.restore()
}
