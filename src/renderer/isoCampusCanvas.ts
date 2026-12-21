import {campusTeam,drawAthlete} from './playerSprite'
import type {Player} from '../data/players'
import {assetManifest,v2Assets} from '../data/assetManifest'
import {campusSize as N} from '../data/facilities'
import {canPlaceFacility,detectActiveCombos,facilityDefinition,occupiedCells} from '../engine/campusEngine'
import {findPath,type Point} from '../engine/campusPathfinding'
import type {PlacedFacility} from '../engine/types'

type Anchor={anchorX:number;anchorY:number;footprintW:number;footprintH:number;scale:number}
export type Preview=Point & {facilityId:string; moving?:string}
type Recommendation=Rect & {isCombo:boolean; label:string}
type Model={roster:Player[];lineup:string[];placed:PlacedFacility[];selected?:string;preview?:Preview}
type Rect=Point & {w:number;h:number}
type Layer=Rect & {draw:()=>void}
type Walker={facing:number;pos:Point;path:Point[];wait:number;step:number;gain:string;exercise?:string}
const half=52
const project=({x,y}:Point)=>({x:(x-y)*half,y:(x+y-N)*half/2})
const key=({x,y}:Point)=>y*N+x
const cells=Array.from({length:N*N},(_,i)=>({x:i%N,y:Math.floor(i/N)}))
const clamp=(n:number)=>Math.min(1.8,Math.max(.18,n))
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)
const center=(r:Rect)=>project({x:r.x+r.w/2,y:r.y+r.h/2})
function bounds(p:Point & {facilityId:string}):Rect {
  const f=facilityDefinition(p.facilityId)
  return {x:p.x,y:p.y,w:f.width,h:f.height}
}

// Resolve actual trios, including campuses with several copies of a facility.
export function placement(placed:PlacedFacility[],plot:Preview) {
  const others=placed.filter(f=>f.id!==plot.moving)
  const valid=canPlaceFacility(others,plot)
  const active=detectActiveCombos(placed)
  const combos=valid ? detectActiveCombos([...others,plot]).filter(c=>!active.includes(c)) : []
  const links=new Set<PlacedFacility>()
  for(const combo of combos) {
    const [a,b]=combo.requires.filter(id=>id!==plot.facilityId)
    for(const first of others.filter(f=>f.facilityId===a)){
      const second=others.find(f=>f.facilityId===b && detectActiveCombos([plot,first,f]).includes(combo))
      if(second){links.add(first);links.add(second);break}
    }
  }
  return {valid,combos,links}
}

// Compute recommended placement zones on the ground for the active preview facility.
function recommendZones(placed:PlacedFacility[],plot:Preview):Recommendation[] {
  const others=placed.filter(f=>f.id!==plot.moving)
  const def=facilityDefinition(plot.facilityId)
  const active=detectActiveCombos(others)
  const overlaps=(a:Rect,b:Rect)=>a.x<b.x+b.w && b.x<a.x+a.w && a.y<b.y+b.h && b.y<a.y+a.h
  const comboSpots:Array<Recommendation & {score:number}>=[]
  const generalSpots:Array<Recommendation & {score:number}>=[]
  for(let y=0;y<=N-def.height;y++){
    for(let x=0;x<=N-def.width;x++){
      const cand={x,y,facilityId:plot.facilityId}
      if(!canPlaceFacility(others,cand))continue
      const gained=detectActiveCombos([...others,cand]).filter(c=>!active.includes(c))
      if(gained.length){
        comboSpots.push({x,y,w:def.width,h:def.height,isCombo:true,label:'★ '+gained[0].name,score:gained.length*100-(x+y)})
      }else{
        const nearSame=others.filter(f=>facilityDefinition(f.facilityId).category===def.category)
          .some(f=>dist({x:f.x,y:f.y},{x,y})<=3.6)
        const nearAny=others.some(f=>dist({x:f.x,y:f.y},{x,y})<=3.2)
        const edgeBonus=(x===0||y===0||x+def.width===N||y+def.height===N)?4:0
        const score=(nearSame?30:nearAny?16:0)+edgeBonus-Math.hypot(x-5,y-5)*.5
        generalSpots.push({x,y,w:def.width,h:def.height,isCombo:false,label:'推荐区域',score})
      }
    }
  }
  const pickNonOverlapping=(list:Array<Recommendation & {score:number}>,limit:number)=>{
    list.sort((a,b)=>b.score-a.score)
    const out:Recommendation[]=[]
    for(const item of list){
      if(out.length>=limit)break
      if(!out.some(prev=>overlaps(prev,item)))out.push(item)
    }
    return out
  }
  const bestCombos=pickNonOverlapping(comboSpots,4)
  return bestCombos.length ? bestCombos : pickNonOverlapping(generalSpots,3)
}

// Kahn's algorithm. Disjoint screen columns need no ordering constraint.
// Use center depth for ties and break any cycle caused by fractional walking positions.
function paintLayers(layers:Layer[]){
  const edges=layers.map(()=>[] as number[]), incoming=layers.map(()=>0)
  const depth=layers.map(r=>r.x+r.y+(r.w+r.h)/2)
  layers.forEach((a,i)=>layers.forEach((b,j)=>{
    if(i===j||a.x-a.y-a.h>=b.x-b.y+b.w||b.x-b.y-b.h>=a.x-a.y+a.w)return
    if(a.x+a.w<=b.x||a.y+a.h<=b.y){edges[i].push(j);incoming[j]++}
  }))
  const remaining=new Set(layers.keys())
  while(remaining.size){
    let next=-1
    for(const i of remaining) {
      if(next<0 || (!incoming[i]&&incoming[next]) ||
        (!!incoming[next]===!!incoming[i]&&depth[i]<depth[next]))next=i
    }
    remaining.delete(next)
    layers[next].draw()
    for(const j of edges[next]) incoming[j]--
  }
}

function walkersFor(placed:PlacedFacility[],count:number){
  const walls=placed.flatMap(occupiedCells), blocked=new Set(walls.map(key))
  const free=cells.filter(p=>!blocked.has(key(p)))
  const doors=placed.map(f=>{
    const tiles=occupiedCells(f)
    const near=free.filter(p=>tiles.some(t=>dist(t,p)===1))
    const {bonus:b,category}=facilityDefinition(f.facilityId)
    const gain=b.study||b.academics?'学业 +':b.recovery?'疲劳 −':b.injuryReduction?'伤病 −':
      b.tactics||f.facilityId==='board'?'战术 +':b.practiceDiscount?'约赛费 −':
      b.income?'收入 +':b.popularity?'人气 +':b.morale?'士气 +':b.satisfaction?'满意度 +':
      b.shooting?'射门 +':b.passing?'传控 +':b.gk?'守门 +':b.speed?'速度 +':b.stamina?'体能 +':'训练点 +'
    return {near,gain,exercise:category==='football'?'pass':category==='fitness'&&!b.recovery&&!b.injuryReduction?'run':'idle'}
  }).filter(d=>d.near.length)
  const pick=<T,>(list:T[])=>list[Math.floor(Math.random()*list.length)]
  const walkers:Walker[]=Array.from({length:Math.min(count,free.length)},(_,i)=>({
    facing:1,pos:free[Math.floor((i+.5)*free.length/Math.min(count,free.length))],path:[],step:i,wait:i*.15,gain:''
  }))
  return (dt:number)=>{
    for(const w of walkers){
      if(w.wait>0){w.wait-=dt;continue}
      if(!w.path.length){
        w.gain=''
        // Reserve different stopping points, including depth along an isometric column.
        const reserved=walkers.filter(other=>other!==w).map(other=>project(other.path.at(-1)??other.pos))
        const spaced=(tile:Point)=>{
          const p=project(tile)
          return reserved.every(q=>Math.abs(q.x-p.x)>44||Math.abs(q.y-p.y)>84)
        }
        const options=doors.filter(d=>!d.near.some(p=>key(w.pos)===key(p)))
          .map(d=>({...d,near:d.near.filter(spaced)})).filter(d=>d.near.length)
        const door=pick(options)
        const candidates=door?.near??free.filter(spaced)
        w.path=findPath(w.pos,pick(candidates.length?candidates:free),walls).slice(1)
        if(!w.path.length){w.wait=.6;continue}
        w.gain=door?.gain??'';w.exercise=door?.exercise
      }
      const target=w.path[0], d=dist(w.pos,target), travel=dt*1.35
      w.facing=target.x-w.pos.x>target.y-w.pos.y?1:-1
      w.step+=dt*8
      if(d<=travel){
        w.pos=w.path.shift()!
        if(!w.path.length)w.wait=1.6
      }else{
        w.pos={x:w.pos.x+(target.x-w.pos.x)*travel/d,y:w.pos.y+(target.y-w.pos.y)*travel/d}
      }
    }
    return walkers
  }
}

export function createCampus(canvas:HTMLCanvasElement,onCell:(p:Point,click:boolean)=>void,onZoom:(z:number)=>void,
  onWalkerClick?:(id:string)=>void){
  const ctx=canvas.getContext('2d')!
  let width=0,height=0,dpr=1,zoom=1,pan={x:0,y:0},hover:Point|undefined
  let team:Player[]=[]
  let hits:{point:Point;id:string}[]=[]
  let effect:{origin:Point;ends:Point[];start:number}|undefined
  function celebrate(plot:PlacedFacility,links?:Set<PlacedFacility>){
    effect={origin:center(bounds(plot)),ends:Array.from(links??[],p=>center(bounds(p))),start:performance.now()}
  }
  let model:Model={placed:[],roster:[],lineup:[]}, tick=walkersFor([],0), signature=''
  let previewInfo:ReturnType<typeof placement>|undefined
  let recommendations:Recommendation[]=[]
  const images=new Map<string,HTMLImageElement>()
  let anchors:Record<string,Anchor>={}
  const controller=new AbortController(), signal=controller.signal
  fetch(assetManifest.anchors,{signal}).then(r=>r.json()).then(data=>{anchors=data??{}}).catch(()=>{})
  function update(next:Model){
    model=next
    team=campusTeam(next.roster,next.lineup)
    const layout=JSON.stringify([next.placed,team.map(p=>p.id)])
    if(layout!==signature){signature=layout;hits=[];tick=walkersFor(next.placed,team.length)}
    previewInfo=next.preview?placement(next.placed,next.preview):undefined
    recommendations=next.preview?recommendZones(next.placed,next.preview):[]
    for(const f of [...next.placed,next.preview]){
      if(!f||images.has(f.facilityId))continue
      const path=assetManifest.facilities[f.facilityId]??v2Assets.starterFacilities[f.facilityId]
      if(!path)continue
      const img=new Image()
      images.set(f.facilityId,img)
      img.src=path
    }
  }
  // Source-pixel coordinates of the four lawn tips. The two artworks have
  // different perspective, but share the same projected 12 x 12 game board.
  const wide={src:assetManifest.campusGround,w:1774,h:887,left:314,right:1460,top:164,mid:405,bottom:712}
  const tall={src:assetManifest.campusGroundTall,w:1024,h:1536,left:178,right:844,top:535,mid:676,bottom:854}
  const ground=new Image()
  const radius=N*half
  let art=wide
  let sceneWidth=0,above=0,below=0
  function setGround(){
    const next=width/height<1.38?tall:wide
    if(next!==art||!ground.src)ground.src=next.src
    art=next
    const scale=2*radius/(art.right-art.left)
    sceneWidth=art.w*scale
    above=radius/2+art.top*scale
    below=radius/2+(art.h-art.bottom)*scale
  }
  function keepOnCampus(){
    const limitX=Math.max(0,sceneWidth*zoom/2-width/2)
    const up=Math.max(0,above*zoom-height/2)
    const down=Math.max(0,below*zoom-height/2)
    pan.x=Math.min(limitX,Math.max(-limitX,pan.x))
    pan.y=Math.min(up,Math.max(-down,pan.y))
  }
  function drawCampus(){
    const base={x:0,y:0,w:N,h:N}
    if(ground.naturalWidth===art.w){
      // Fit the far and near halves separately. Only the scenery beyond
      // the four tips expands when the viewport is wider or taller.
      const {w,h,left,right,top,mid,bottom}=art
      const screenWidth=width/zoom,halfHeight=height/(2*zoom)
      const edge=screenWidth/2-radius
      function band(y:number,sy:number,dy:number,dh:number){
        if(screenWidth>sceneWidth){
          ctx.drawImage(ground,0,y,left,sy,-screenWidth/2,dy,edge+.5,dh)
          ctx.drawImage(ground,right,y,w-right,sy,radius-.5,dy,edge+.5,dh)
          ctx.drawImage(ground,left,y,right-left,sy,-radius,dy,radius*2,dh)
        }else ctx.drawImage(ground,0,y,w,sy,-sceneWidth/2,dy,sceneWidth,dh)
      }
      const upper=Math.max(above,halfHeight)
      const lower=Math.max(below,halfHeight)
      band(0,top,-upper,upper-radius/2+.5)
      band(top,mid-top,-radius/2,radius/2+.5)
      band(mid,bottom-mid,0,radius/2+.5)
      band(bottom,h-bottom,radius/2,lower-radius/2)
      diamond(base,'#30935733',model.preview?'#fff8c8':'#fffadb99',2)
    }else{
      drawSchoolGrounds(last)
      diamond(base,'#9bdb80','#efffc7',5)
    }
    if(model.preview){
      for(const p of cells)diamond({...p,w:1,h:1},(p.x+p.y)%2?'#f9ffe125':'#197b4d15','#346a44a6',1.2)
    }
    if(hover)diamond({...hover,w:1,h:1},'#ffffff55','#fffde7',2)
  }
  let overview=1
  function reset(){
    zoom=clamp(Math.min((width-22)/(2*N*half),height*.605/(N*half),1.6))
    overview=zoom
    pan={x:0,y:0}
    onZoom(zoom)
  }
  function resize(){
    width=canvas.clientWidth;height=canvas.clientHeight
    setGround()
    dpr=Math.min(2,window.devicePixelRatio||1)
    canvas.width=width*dpr;canvas.height=height*dpr
    reset()
  }
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  function focusFacility(plot:PlacedFacility){
    const p=center(bounds(plot))
    zoom=Math.max(overview,Math.min(1,height/500))
    pan={x:-p.x*zoom,y:-p.y*zoom}
    keepOnCampus()
    hover=undefined
    onZoom(zoom)
  }
  function zoomBy(factor:number,at={x:width/2,y:height/2}){
    const next=clamp(Math.max(zoom*factor,overview*.8))
    pan.x+=(at.x-width/2-pan.x)*(1-next/zoom)
    pan.y+=(at.y-height/2-pan.y)*(1-next/zoom)
    zoom=next;keepOnCampus();onZoom(zoom)
  }
  function point(e:MouseEvent){
    const rect=canvas.getBoundingClientRect()
    return {x:e.clientX-rect.left,y:e.clientY-rect.top}
  }
  function hit(p:Point,click:boolean){
    const x=(p.x-width/2-pan.x)/(zoom*half), y=(p.y-height/2-pan.y)/(zoom*half)
    if(click&&!model.preview&&onWalkerClick){
      const hit=hits.find(({point:q})=>Math.abs(x*half-q.x)<=19&&y*half>=q.y-81&&y*half<=q.y+4)
      if(hit){onWalkerClick(hit.id);return}
    }
    const tile={x:Math.floor(N/2+y+x/2),y:Math.floor(N/2+y-x/2)}
    if(tile.x<0||tile.y<0||tile.x>=N||tile.y>=N){hover=undefined;return}
    if(click&&model.preview&&recommendations.length){
      const rec=recommendations.find(r=>tile.x>=r.x&&tile.x<r.x+r.w&&tile.y>=r.y&&tile.y<r.y+r.h)
      if(rec){onCell({x:rec.x,y:rec.y},true);hover={x:rec.x,y:rec.y};return}
    }
    if(click||!hover||key(hover)!==key(tile))onCell(tile,click)
    hover=tile
  }
  const touches=new Map<number,Point>()
  let down:Point|undefined, dragged=false
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();zoomBy(Math.exp(-e.deltaY*.0014),point(e))
  },{passive:false,signal})
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0)return
    canvas.setPointerCapture(e.pointerId)
    down=point(e);touches.set(e.pointerId,down);dragged=touches.size>1
  },{signal})
  canvas.addEventListener('pointermove',e=>{
    const p=point(e),old=touches.get(e.pointerId)
    if(!old){if(!touches.size&&e.pointerType==='mouse')hit(p,false);return}
    if(!dragged&&down&&dist(p,down)<5)return
    dragged=true
    touches.set(e.pointerId,p)
    const other=[...touches].find(([id])=>id!==e.pointerId)?.[1]
    if(other)zoomBy(dist(p,other)/Math.max(1,dist(old,other)),other)
    else {pan.x+=p.x-old.x;pan.y+=p.y-old.y;keepOnCampus()}
  },{signal})
  canvas.addEventListener('pointerup',e=>{
    if(touches.delete(e.pointerId)&&!dragged)hit(point(e),true)
  },{signal})
  canvas.addEventListener('lostpointercapture',e=>touches.delete(e.pointerId),{signal})
  canvas.addEventListener('pointerleave',()=>{hover=undefined},{signal})

  function diamond(r:Rect,fill:string,stroke:string,line=1){
    ctx.beginPath()
    for(const [dx,dy] of [[0,0],[r.w,0],[r.w,r.h],[0,r.h]]){
      const p=project({x:r.x+dx,y:r.y+dy});ctx.lineTo(p.x,p.y)
    }
    ctx.closePath();ctx.fillStyle=fill;ctx.fill()
    ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke()
  }
  function label(text:string,p:Point,color:string){
    ctx.font='bold 15px system-ui';ctx.textAlign='center'
    const w=ctx.measureText(text).width+17
    ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(p.x-w/2,p.y-18,w,24,10);ctx.fill()
    ctx.fillStyle='white';ctx.fillText(text,p.x,p.y)
  }
  function building(f:PlacedFacility|Preview,ghost=false){
    const r=bounds(f), c=center(r), id=f.facilityId
    const img=images.get(id),a=anchors[id]
    ctx.save()
    if(ghost)ctx.globalAlpha=.72
    if(img?.complete&&img.naturalWidth){
      const scale=half*((a?.footprintW??r.w)+(a?.footprintH??r.h))/228*(a?.scale??1)
      const bottom=project({x:r.x+r.w,y:r.y+r.h})
      ctx.drawImage(img,c.x-(a?.anchorX??128)*scale,bottom.y-(a?.anchorY??232)*scale,256*scale,256*scale)
    }else{
      diamond(r,id==='dirt'?'#d9a875':'#63b7d7','#fff',3)
      ctx.translate(0,-12)
      diamond(r,id==='dirt'?'#e8c293':'#dff5ff','#4f8596',2)
      label(facilityDefinition(id).name,c,'#235977')
    }
    ctx.restore()
    if('level' in f && f.level>1)label('Lv.'+f.level,{x:c.x,y:c.y+10},'#125972')
  }
  function chibi(p:Point,w:Walker,i:number,now:number,showName:boolean){
    const player=team[i]
    const number=model.roster.indexOf(player)+1
    const practicing=w.wait>0 && w.exercise==='pass'
    const exercise=w.wait>0 && w.exercise==='run'
    ctx.save()
    ctx.translate(p.x,p.y)
    ctx.fillStyle='#12384055'
    ctx.beginPath()
    ctx.ellipse(0,0,15,4.6,0,0,Math.PI*2)
    ctx.fill()
    const phase=now*.008+i
    const motion=practicing?'pass':exercise?'run':w.path.length?'walk':'idle'
    drawAthlete(ctx,{player,number,keeper:player.position==='GK',motion,
      facing:w.facing,phase:w.path.length?w.step:phase,progress:(1.6-w.wait)/1.6})
    if(practicing){
      ctx.fillStyle='white'
      ctx.strokeStyle='#16334a'
      ctx.lineWidth=1.2
      ctx.beginPath()
      ctx.arc(w.facing*(15+9*Math.sin((1.6-w.wait)*Math.PI/1.6)),-5,5,0,Math.PI*2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle='#16334a'
      ctx.fillRect(w.facing* (15+9*Math.sin((1.6-w.wait)*Math.PI/1.6))-1.8,-7,3.6,3.6)
    }
    if(showName && !model.preview){
      const name=player.name
      const caption=(player.isProtagonist?'★':'')+'#'+number+' '+Array.from(name).slice(-2).join('')
      ctx.font='bold 12px system-ui'
      ctx.textAlign='center'
      const width=Math.min(76,ctx.measureText(caption).width+10)
      ctx.fillStyle=player.isProtagonist?'#864907ed':'#123d49e0'
      ctx.beginPath()
      ctx.roundRect(-width/2,-80,width,17,6)
      ctx.fill()
      ctx.fillStyle=player.isProtagonist?'#ffef99':'white'
      ctx.fillText(caption,0,-67,width-8)
    }
    hits.unshift({point:p,id:player.id})
    ctx.restore()
  }
  function drawCelebration(now:number){
    if(!effect)return
    const {origin:o,ends,start}=effect
    const elapsed=Math.max(0,now-start)
    if(elapsed>=(ends.length?2500:600)){effect=undefined;return}
    ctx.save()
    ctx.shadowColor='#ff9e07';ctx.shadowBlur=10
    ctx.strokeStyle='#ffdc52';ctx.fillStyle='#fffde1'
    if(elapsed<600){
      const t=elapsed/600
      ctx.globalAlpha=1-t
      ctx.lineWidth=7
      ctx.beginPath();ctx.ellipse(o.x,o.y,30+84*t,14+42*t,0,0,2*Math.PI);ctx.stroke()
      for(let i=0;i<22;i++){
        const a=i*Math.PI/11,r=24+t*(45+i%4*10)
        ctx.beginPath()
        ctx.arc(o.x+Math.cos(a)*r,o.y+Math.sin(a)*r/2-(55+i%5*12)*Math.sin(t*Math.PI),5-3*t,0,2*Math.PI)
        ctx.fill()
      }
    }
    ctx.globalAlpha=Math.min(1,(2500-elapsed)/400)
    const pulse=elapsed/650%1
    for(const q of ends){
      ctx.lineWidth=4+2*Math.sin(pulse*Math.PI*2)
      ctx.beginPath();ctx.moveTo(o.x,o.y);ctx.lineTo(q.x,q.y);ctx.stroke()
      for(const t of [0,pulse,1]){
        ctx.beginPath();ctx.arc(o.x+(q.x-o.x)*t,o.y+(q.y-o.y)*t,6,0,Math.PI*2);ctx.fill()
      }
    }
    ctx.restore()
  }
  function drawTree(tx:number,ty:number,sakura=false){
    const p=project({x:tx,y:ty})
    ctx.save()
    ctx.translate(p.x,p.y)
    ctx.fillStyle='#1f523d40'
    ctx.beginPath();ctx.ellipse(2,2,20,9,0,0,Math.PI*2);ctx.fill()
    ctx.fillStyle='#785038'
    ctx.fillRect(-4,-18,8,20)
    const c1=sakura?'#f8b8cd':'#59a95b', c2=sakura?'#ffdbe8':'#81ca72', c3=sakura?'#e38ca9':'#3e864c'
    for(const [ox,oy,r,col] of [[-11,-24,14,c3],[11,-22,13,c3],[0,-31,17,c1],[-5,-36,11,c2],[6,-34,10,c2]] as const){
      ctx.fillStyle=col;ctx.beginPath();ctx.arc(ox,oy,r,0,Math.PI*2);ctx.fill()
    }
    ctx.restore()
  }
  function drawSchoolGrounds(now:number){
    // Outer Chinese high school campus apron & stone walkways
    diamond({x:-2.6,y:-2.6,w:N+5.2,h:N+5.2},'#dce7d4','#b7ccb1',3)
    diamond({x:-1.7,y:-1.7,w:N+3.4,h:N+3.4},'#e9e6d8','#cfc8b4',2)
    // Red athletics track border framing the southwest & southeast sides
    diamond({x:-1.25,y:-1.25,w:N+2.5,h:N+2.5},'#d56d5c','#f7f4eb',3)
    diamond({x:-.65,y:-.65,w:N+1.3,h:N+1.3},'#c45f4e','#ffffff99',1.5)
    // Top-left Chinese high school teaching building (教学楼)
    const bTop=project({x:-.6,y:-2.2}), bRight=project({x:4.6,y:-2.2})
    const bBottom=project({x:4.6,y:-.85}), bLeft=project({x:-.6,y:-.85})
    const roofH=66
    ctx.save()
    // Front sunlit wall
    ctx.fillStyle='#f3f6ef';ctx.strokeStyle='#637d8c';ctx.lineWidth=2
    ctx.beginPath()
    ctx.moveTo(bLeft.x,bLeft.y);ctx.lineTo(bBottom.x,bBottom.y)
    ctx.lineTo(bBottom.x,bBottom.y-roofH);ctx.lineTo(bLeft.x,bLeft.y-roofH);ctx.closePath()
    ctx.fill();ctx.stroke()
    // Side shaded wall
    ctx.fillStyle='#dce4dc'
    ctx.beginPath()
    ctx.moveTo(bBottom.x,bBottom.y);ctx.lineTo(bRight.x,bRight.y)
    ctx.lineTo(bRight.x,bRight.y-roofH);ctx.lineTo(bBottom.x,bBottom.y-roofH);ctx.closePath()
    ctx.fill();ctx.stroke()
    // Slate-blue roof
    ctx.fillStyle='#4f7c99'
    ctx.beginPath()
    ctx.moveTo(bTop.x,bTop.y-roofH);ctx.lineTo(bRight.x,bRight.y-roofH)
    ctx.lineTo(bBottom.x,bBottom.y-roofH);ctx.lineTo(bLeft.x,bLeft.y-roofH);ctx.closePath()
    ctx.fill();ctx.stroke()
    // Classroom windows on two floors
    for(let floor=0;floor<2;floor++){
      for(let w=0;w<6;w++){
        const t=(w+.6)/6.4
        const wx=bLeft.x+(bBottom.x-bLeft.x)*t
        const wy=bLeft.y+(bBottom.y-bLeft.y)*t-15-floor*24
        ctx.fillStyle='#9dd8f2';ctx.strokeStyle='#4e738a';ctx.lineWidth=1.2
        ctx.beginPath();ctx.roundRect(wx-9,wy-12,18,13,2);ctx.fill();ctx.stroke()
      }
    }
    // Red gable clock emblem
    const midX=(bLeft.x+bBottom.x)/2, midY=(bLeft.y+bBottom.y)/2-roofH-2
    ctx.fillStyle='#d9534f';ctx.beginPath();ctx.arc(midX,midY,10,0,Math.PI*2);ctx.fill()
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(midX,midY,6,0,Math.PI*2);ctx.fill()
    ctx.restore()
    // Flagpole plaza & waving crimson flag at top-right
    diamond({x:6.2,y:-2.1,w:2.8,h:1.2},'#eceae0','#b9b4a2',2)
    const fp=project({x:7.6,y:-1.5})
    ctx.save()
    ctx.fillStyle='#cfd4cc';ctx.beginPath();ctx.ellipse(fp.x,fp.y,18,8,0,0,Math.PI*2);ctx.fill()
    ctx.strokeStyle='#8c9aa4';ctx.lineWidth=3
    ctx.beginPath();ctx.moveTo(fp.x,fp.y);ctx.lineTo(fp.x,fp.y-64);ctx.stroke()
    const wave=Math.sin(now*.004)*4
    ctx.fillStyle='#e03c3c'
    ctx.beginPath()
    ctx.moveTo(fp.x,fp.y-63);ctx.quadraticCurveTo(fp.x+16,fp.y-66+wave,fp.x+30,fp.y-61-wave)
    ctx.lineTo(fp.x+30,fp.y-46-wave);ctx.quadraticCurveTo(fp.x+16,fp.y-50+wave,fp.x,fp.y-47)
    ctx.closePath();ctx.fill()
    ctx.restore()
    // Campus trees (sakura & plane trees) along outer perimeter
    drawTree(-1.55,1.4,true);drawTree(-1.55,5.6,false);drawTree(-1.55,9.8,true)
    drawTree(10.6,-1.4,true);drawTree(13.1,2.2,false);drawTree(13.1,6.6,true)
  }
  let last=performance.now(),frame=0
  function render(now:number){
    frame=requestAnimationFrame(render)
    if(now-last<1000/45)return
    const walkers=tick(Math.min(.08,(now-last)/1000));last=now
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height)
    ctx.translate(width/2+pan.x,height/2+pan.y);ctx.scale(zoom,zoom)
    drawCampus()
    // Highlight recommended build zones on the ground ahead of placement
    if(model.preview && recommendations.length){
      const pulse=.5+.5*Math.sin(now*.006)
      for(const rec of recommendations){
        const same=model.preview.x===rec.x && model.preview.y===rec.y
        ctx.save()
        ctx.setLineDash([8,5]);ctx.lineDashOffset=-now/80
        diamond(rec,
          rec.isCombo?`rgba(255,214,64,${(.22+.16*pulse).toFixed(2)})`:`rgba(52,226,174,${(.18+.14*pulse).toFixed(2)})`,
          rec.isCombo?'#ffcf24':'#18b888',3.2)
        ctx.restore()
        if(!same)label(rec.label,center(rec),rec.isCombo?'#b86e00e6':'#0f766ee0')
      }
    }
    const layers:Layer[]=[]
    for(const f of model.placed){
      if(f.id===model.preview?.moving)continue
      layers.push({...bounds(f),draw:()=>building(f)})
    }
    const bubbles:(()=>void)[]=[]
    const positions=walkers.map(w=>project({x:w.pos.x+.5,y:w.pos.y+.5}))
    const shown:Point[]=[]
    walkers.forEach((w,i)=>{
      const p=positions[i]
      const visible=!positions.some((q,j)=>i!==j&&Math.abs(p.x-q.x)<50&&p.y-q.y>3&&p.y-q.y<95)
        && !shown.some(q=>Math.abs(p.x-q.x)<72&&Math.abs(p.y-q.y)<33)
      if(visible)shown.push(p)
      layers.push({x:w.pos.x+.38,y:w.pos.y+.38,w:.24,h:.24,draw:()=>chibi(p,w,i,now,visible)})
      if(visible&&w.wait>0&&w.gain)bubbles.push(()=>label(w.gain,{x:p.x,y:p.y-112+w.wait*9},'#126846'))
    })
    hits=[]
    paintLayers(layers)
    drawCelebration(now)
    const selected=model.placed.find(f=>f.id===model.selected)
    if(selected&&!model.preview)diamond(bounds(selected),'#ffffff15','#fff49a',5)
    const ghost=model.preview
    if(ghost&&previewInfo){
      const r=bounds(ghost),c=center(r)
      building(ghost,true)
      diamond(r,previewInfo.valid?'#38ffbf33':'#fb405477',previewInfo.valid?'#fffaba':'#df2048',4)
      ctx.save();ctx.setLineDash([10,6]);ctx.lineDashOffset=-now/60
      ctx.lineWidth=5;ctx.shadowBlur=4;ctx.shadowColor='#994400';ctx.strokeStyle='#ffe039'
      for(const f of previewInfo.links){
        const end=center(bounds(f))
        ctx.beginPath();ctx.moveTo(c.x,c.y);ctx.lineTo(end.x,end.y);ctx.stroke()
      }
      ctx.restore()
    }else bubbles.forEach(draw=>draw())
  }
  frame=requestAnimationFrame(render)
  return {update,celebrate,zoomBy,reset,focusFacility,destroy(){controller.abort();observer.disconnect();cancelAnimationFrame(frame)}}
}
